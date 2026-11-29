// three.js stage for the personalise editor: the customer's part, with each
// text or image item projected onto its surface like a sticker
// (DecalGeometry), so it curves with the part and can slide across faces.
// The camera orbits; the part stays put, so decals can live in world space.
// Item points and normals are kept in the model file's own coordinates (Z up).
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Group, Box3, Sphere, Vector3,
  Object3D, Raycaster, Vector2, CanvasTexture, Color, DirectionalLight, Matrix4,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { decalSize, facingTriangles } from "./units.js";

// Above this many triangles, decals are cut from just the nearby ones.
const NEARBY_FROM = 50000;

// All of the part's geometries as one non-indexed geometry with face normals.
function mergeParts(geometries) {
  let count = 0;
  const parts = geometries.map((g) => {
    const p = g.index ? g.toNonIndexed() : g;
    count += p.getAttribute("position").count;
    return p;
  });
  const pos = new Float32Array(count * 3);
  let at = 0;
  for (const p of parts) {
    const a = p.getAttribute("position");
    for (let i = 0; i < a.count; i++, at++) pos.set([a.getX(i), a.getY(i), a.getZ(i)], at * 3);
    if (p !== geometries[parts.indexOf(p)]) p.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new Float32BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  return merged;
}

// Triangles of `geometry` within `radius` of `centre` (all in mesh-local units).
function nearby(geometry, centre, radius) {
  const pos = geometry.getAttribute("position");
  const nor = geometry.getAttribute("normal");
  const r2 = radius * radius;
  const keepP = [], keepN = [];
  const v = new Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    let near = false;
    for (let k = 0; k < 3 && !near; k++) if (v.fromBufferAttribute(pos, t + k).distanceToSquared(centre) < r2) near = true;
    if (!near) continue;
    for (let k = 0; k < 3; k++) {
      keepP.push(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k));
      keepN.push(nor.getX(t + k), nor.getY(t + k), nor.getZ(t + k));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(keepP, 3));
  g.setAttribute("normal", new Float32BufferAttribute(keepN, 3));
  return g;
}

// Emboss artwork: the shape in white over a soft dark rim offset down and
// right, so a raised item reads as raised even in the part's own colour.
// Cached per artwork canvas.
const embossCache = new WeakMap();
function embossed(art) {
  if (embossCache.has(art)) return embossCache.get(art);
  const o = Math.max(2, Math.round(Math.max(art.width, art.height) * 0.025));
  const c = document.createElement("canvas");
  c.width = art.width + o;
  c.height = art.height + o;
  const ctx = c.getContext("2d");
  ctx.drawImage(art, o, o);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "rgba(40, 40, 40, 0.85)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(art, 0, 0);
  embossCache.set(art, c);
  return c;
}

const SNAP_VIEWS = [
  new Vector3(-1, 0.6, 1), // front left
  new Vector3(1, 0.6, 1), // front right
  new Vector3(0.001, 1, 0.15), // from above
];

// `size`: [w, h] for an offscreen stage (snapshots); otherwise it follows the
// canvas. `onPlace(id, {point, normal})` reports an item placed or dragged.
export function mountEditor(canvas, { geometries, scale = 1, size = null, onPlace = () => {} }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(size ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0xffffff, 1);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envMap;
  const camera = new PerspectiveCamera(30, 1, 0.1, 10000);
  const light = new DirectionalLight(0xffffff, 1.4);
  camera.add(light);
  light.position.set(1, 2, 1);
  scene.add(camera);

  const merged = mergeParts(geometries);
  const partMaterial = new MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.6, metalness: 0, flatShading: true });
  const part = new Mesh(merged, partMaterial);
  // Print files are Z-up; three.js is Y-up. Centre it on the origin.
  part.rotation.x = -Math.PI / 2;
  part.updateMatrixWorld(true);
  const box = new Box3().setFromObject(part);
  part.position.sub(box.getCenter(new Vector3()));
  part.updateMatrixWorld(true);
  const radius = box.getBoundingSphere(new Sphere()).radius || 50;
  scene.add(part);
  const toFile = new Matrix4().copy(part.matrixWorld).invert();

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !size;
  controls.minDistance = radius * 1.2;
  controls.maxDistance = radius * 8;
  const VIEW = new Vector3(-0.55, 0.6, 1).normalize();
  // Far enough back that the whole part fits whichever side of the view is shorter.
  const fitDistance = () => {
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    return (radius / Math.min(tanV, tanV * (camera.aspect || 1))) * 1.1;
  };
  camera.position.copy(VIEW).multiplyScalar(fitDistance());
  camera.near = radius / 50;
  camera.far = radius * 40;
  controls.update();

  let partHex = "#f5f5f4";
  const decals = new Map(); // id -> {item, art, hex, mesh, texture}
  let selected = null;

  function render() {
    renderer.render(scene, camera);
  }

  function setSize(w, h) {
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const fresh = camera.aspect === 1 && !setSize.done;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Frame the part for the real canvas shape the first time it's known.
    if (fresh) {
      setSize.done = true;
      camera.position.copy(VIEW).multiplyScalar(fitDistance());
      controls.update();
    }
    render();
  }

  // File coordinates <-> world.
  const worldPoint = (p) => new Vector3(...p).applyMatrix4(part.matrixWorld);
  const worldNormal = (n) => new Vector3(...n).transformDirection(part.matrixWorld);

  const helper = new Object3D();
  function buildDecal(entry) {
    const { item, art } = entry;
    if (entry.mesh) {
      scene.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      entry.mesh.material.dispose();
      entry.mesh = null;
    }
    if (!item.point || !item.normal || !art || art.empty) return render();
    const p = worldPoint(item.point);
    const n = worldNormal(item.normal);
    helper.position.copy(p);
    helper.up.set(0, 1, 0);
    if (Math.abs(n.y) > 0.99) helper.up.set(0, 0, -1); // top or bottom face: text reads from the front
    helper.lookAt(p.clone().add(n));
    helper.rotateZ((-item.rotationDeg * Math.PI) / 180);
    const [w, h, d] = decalSize(item, scale);
    // Project only onto faces turned toward the item (and, on big parts,
    // only nearby ones), so it never shows through on the far side.
    const source = merged.getAttribute("position").count / 3 > NEARBY_FROM
      ? nearby(merged, p.clone().applyMatrix4(toFile), Math.hypot(w, h, d))
      : merged;
    const facing = facingTriangles(source.getAttribute("position").array, source.getAttribute("normal").array, item.normal, 0.2);
    if (source !== merged) source.dispose();
    const near = new BufferGeometry();
    near.setAttribute("position", new Float32BufferAttribute(facing.positions, 3));
    near.setAttribute("normal", new Float32BufferAttribute(facing.normals, 3));
    const target = new Mesh(near, partMaterial);
    target.matrixWorld.copy(part.matrixWorld);
    target.matrixAutoUpdate = false;
    const geometry = new DecalGeometry(target, p, helper.rotation, new Vector3(w, h, d));
    near.dispose();
    const emboss = item.finish === "emboss";
    const image = emboss ? embossed(art.canvas) : art.canvas;
    if (!entry.texture || entry.texture.image !== image) {
      entry.texture?.dispose();
      entry.texture = new CanvasTexture(image);
      entry.texture.colorSpace = SRGBColorSpace;
      entry.texture.anisotropy = 4;
    }
    // Emboss: the part's own colour, a touch lighter, with bump shading at
    // the edges so it reads as raised. Colour: flat in its filament colour.
    const dark = new Color(partHex).getHSL({}).l < 0.25;
    const colour = emboss ? new Color(partHex).offsetHSL(0, 0, dark ? 0.1 : -0.04) : new Color(entry.hex);
    const material = new MeshStandardMaterial({
      map: entry.texture, color: colour, transparent: true, alphaTest: 0.4, depthWrite: false,
      roughness: emboss ? 0.45 : 0.7, metalness: 0,
      bumpMap: emboss ? entry.texture : null, bumpScale: emboss ? 12 : 0,
      // Filament colours shown as picked, not washed out by tone mapping.
      toneMapped: emboss,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    entry.mesh = new Mesh(geometry, material);
    entry.mesh.renderOrder = 1;
    scene.add(entry.mesh);
    render();
  }

  // Throttle rebuilds to one per frame while dragging.
  let pending = new Set();
  let raf = 0;
  function queue(entry) {
    pending.add(entry);
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        const list = [...pending];
        pending = new Set();
        list.forEach(buildDecal);
      });
    }
  }

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(part, false)[0];
    if (!hit || !hit.face) return null;
    const point = hit.point.clone().applyMatrix4(toFile);
    const normal = hit.face.normal.clone(); // already in the part's (file) space
    return { point: point.toArray(), normal: normal.normalize().toArray() };
  }

  function hitsDecal(clientX, clientY, entry) {
    if (!entry?.mesh) return false;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(entry.mesh, false).length > 0;
  }

  // One finger / button on the selected item (or on the part while the
  // selected item isn't placed yet) moves it; anywhere else orbits.
  let dragging = false;
  const onDown = (e) => {
    const entry = decals.get(selected);
    if (!entry) return;
    const placing = !entry.item.point;
    if (!placing && !hitsDecal(e.clientX, e.clientY, entry)) return;
    const at = pick(e.clientX, e.clientY);
    if (!at) return;
    dragging = true;
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    onPlace(selected, at);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const at = pick(e.clientX, e.clientY);
    if (at) onPlace(selected, at); // off the edge: it stays where it was
  };
  const onUp = () => {
    dragging = false;
    controls.enabled = true;
  };
  if (!size) {
    canvas.addEventListener("pointerdown", onDown, { capture: true });
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
  }

  let loop = 0;
  function tick() {
    if (controls.update()) render();
    loop = requestAnimationFrame(tick);
  }
  controls.addEventListener("change", render);
  let ro = null;
  if (size) setSize(size[0], size[1]);
  else {
    ro = new ResizeObserver(() => setSize(canvas.clientWidth, canvas.clientHeight));
    ro.observe(canvas);
    setSize(canvas.clientWidth, canvas.clientHeight);
    loop = requestAnimationFrame(tick);
  }

  return {
    setPartColour(hex) {
      partHex = hex;
      partMaterial.color.set(hex);
      decals.forEach((entry) => entry.item.finish === "emboss" && buildDecal(entry));
      render();
    },
    // (Re)draws an item. `art` is {canvas, empty}; `hex` its Colour finish.
    setItem(item, art, hex) {
      const entry = decals.get(item.id) || { mesh: null, texture: null };
      Object.assign(entry, { item, art, hex });
      decals.set(item.id, entry);
      size ? buildDecal(entry) : queue(entry);
    },
    removeItem(id) {
      const entry = decals.get(id);
      if (!entry) return;
      entry.item = { ...entry.item, point: null };
      buildDecal(entry);
      entry.texture?.dispose();
      decals.delete(id);
    },
    select(id) {
      selected = id;
    },
    pick,
    // PNG data URLs from front-left, front-right and above.
    snapshots(n = 3, { width = 800, height = 600 } = {}) {
      const keep = { pos: camera.position.clone(), w: canvas.width, h: canvas.height, aspect: camera.aspect };
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const urls = SNAP_VIEWS.slice(0, n).map((dir) => {
        camera.position.copy(dir.clone().normalize().multiplyScalar(radius * 3.4));
        camera.lookAt(0, 0, 0);
        render();
        return canvas.toDataURL("image/png");
      });
      camera.position.copy(keep.pos);
      camera.aspect = keep.aspect;
      camera.updateProjectionMatrix();
      if (size) renderer.setSize(size[0], size[1], false);
      else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        setSize(canvas.clientWidth, canvas.clientHeight);
      }
      controls.update();
      render();
      return urls;
    },
    dispose() {
      cancelAnimationFrame(loop);
      cancelAnimationFrame(raf);
      ro?.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown, { capture: true });
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      decals.forEach((entry) => {
        entry.mesh?.geometry.dispose();
        entry.mesh?.material.dispose();
        entry.texture?.dispose();
      });
      merged.dispose();
      partMaterial.dispose();
      envMap.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

// Snapshots of a personalised part without showing anything on screen, for
// the quote request. `entries`: [{item, art, hex}]. Null without WebGL.
export function renderSnapshots(geometries, scale, partHex, entries, n = 3) {
  let stage;
  try {
    const canvas = document.createElement("canvas");
    stage = mountEditor(canvas, { geometries, scale, size: [800, 600] });
  } catch {
    return null;
  }
  try {
    stage.setPartColour(partHex);
    for (const e of entries) stage.setItem(e.item, e.art, e.hex);
    return stage.snapshots(n);
  } finally {
    stage.dispose();
  }
}
