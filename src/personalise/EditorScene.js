// three.js stage for the personalise editor: the customer's part, with each
// text or image item projected onto its surface like a sticker
// (DecalGeometry), so it curves with the part and can slide across faces.
// The camera orbits; the part stays put, so decals can live in world space.
// Item points and normals are kept in the model file's own coordinates (Z up).
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  Mesh, MeshStandardMaterial, Box3, Sphere, Vector3, Raycaster, Vector2, DirectionalLight, Matrix4,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeParts, decalGeometry, decalImage, decalTexture, decalMaterial } from "./decals.js";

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

  function buildDecal(entry) {
    const { item, art } = entry;
    if (entry.mesh) {
      part.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      entry.mesh.material.dispose();
      entry.mesh = null;
    }
    if (!art || art.empty) return render();
    const geometry = decalGeometry(merged, item, scale);
    if (!geometry) return render();
    const image = decalImage(item, art);
    if (!entry.texture || entry.texture.image !== image) {
      entry.texture?.dispose();
      entry.texture = decalTexture(image);
    }
    entry.mesh = new Mesh(geometry, decalMaterial(item, entry.texture, entry.hex, partHex));
    entry.mesh.renderOrder = 1;
    part.add(entry.mesh); // file coordinates, so it rides on the part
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
