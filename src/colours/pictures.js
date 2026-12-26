// Pictures of a model with its areas tinted and numbered, for Claude to look at.
import {
  Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  OrthographicCamera, Scene, Sphere, SRGBColorSpace, LinearSRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { paintedGeometry } from "./paint.js";

const SIZE = 768;
// Front right, back left, and one from above and below, so every side shows.
const VIEWS = [[1, 0.7, 1], [-1, 0.5, -1], [-0.6, 1.6, 0.8], [0.7, -1.4, 0.6]];

// Area numbers as flat colours, to read back which area each pixel shows.
function numbered(geometry, ids, numberOf) {
  const g = new BufferGeometry();
  g.setAttribute("position", geometry.attributes.position);
  const c = new Uint8Array(ids.length * 9);
  for (let t = 0; t < ids.length; t++) c.fill(numberOf.get(ids[t]) ?? 0, t * 9, t * 9 + 9);
  g.setAttribute("color", new BufferAttribute(c, 3, true));
  return g;
}

export function numberedPictures(geometries, ids, groups) {
  const numberOf = new Map(groups.flatMap((g, i) => g.map((id) => [id, i + 1])));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  const gl = renderer.getContext();
  // Neighbouring numbers get hues far apart.
  const tint = (id) => (numberOf.has(id) ? new Color().setHSL((numberOf.get(id) * 0.381966) % 1, 0.55, 0.68) : 0xbbbbbb);

  const build = (shapes, material) => {
    const group = new Group();
    shapes.forEach((g) => group.add(new Mesh(g, material)));
    group.rotation.x = -Math.PI / 2;
    group.updateMatrixWorld(true);
    return group;
  };
  const flat = build(geometries.map((g, i) => numbered(g, ids[i], numberOf)), new MeshBasicMaterial({ vertexColors: true }));
  const lit = build(geometries.map((g, i) => paintedGeometry(g, ids[i], tint)), new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const box = new Box3().setFromObject(lit);
  const { center, radius } = box.getBoundingSphere(new Sphere());
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x888888, 2.2));
  const sun = new DirectionalLight(0xffffff, 1.6);
  scene.add(sun);
  const camera = new OrthographicCamera(-radius, radius, radius, -radius, radius * 0.1, radius * 10);

  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = SIZE;
  const ctx = sheet.getContext("2d");
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  try {
    return VIEWS.map((dir) => {
      camera.position.copy(center).add(new Vector3(...dir).setLength(radius * 4));
      camera.lookAt(center);
      camera.updateMatrixWorld();
      // As big as it goes in the picture.
      let half = 0;
      for (let k = 0; k < 8; k++) {
        const c = new Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
        half = Math.max(half, Math.abs(c.x), Math.abs(c.y));
      }
      half *= 1.03;
      Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
      camera.updateProjectionMatrix();
      sun.position.copy(camera.position).add(new Vector3(radius, radius * 2, 0));

      renderer.outputColorSpace = LinearSRGBColorSpace; // the numbers, untouched
      renderer.setClearColor(0x000000, 1);
      scene.add(flat);
      renderer.render(scene, camera);
      scene.remove(flat);
      gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

      renderer.outputColorSpace = SRGBColorSpace;
      renderer.setClearColor(0xffffff, 1);
      scene.add(lit);
      renderer.render(scene, camera);
      scene.remove(lit);
      ctx.drawImage(canvas, 0, 0);
      for (const { n, x, y } of labels(pixels, groups.length)) {
        ctx.font = "bold 20px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(n, x, y);
        ctx.fillStyle = "#000";
        ctx.fillText(n, x, y);
      }
      return sheet.toDataURL("image/jpeg", 0.85);
    });
  } finally {
    for (const g of [flat, lit]) {
      g.children.forEach((m) => m.geometry.dispose());
      g.children[0]?.material.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

// Where to write each number: as deep inside its area as it goes, so it's
// clear which one it belongs to. Areas that hardly show go without in this view.
function labels(pixels, count) {
  const W = SIZE / 2;
  const at = new Uint8Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) at[y * W + x] = pixels[((SIZE - 1 - y * 2) * SIZE + x * 2) * 4];
  // Steps to the nearest edge of the area, by two passes over the picture.
  const deep = new Uint16Array(W * W);
  const step = (i, j) => (at[i] === at[j] ? deep[j] + 1 : 1);
  for (let y = 1; y < W - 1; y++) {
    for (let x = 1; x < W - 1; x++) deep[y * W + x] = Math.min(...[-1, -W, -W - 1, -W + 1].map((d) => step(y * W + x, y * W + x + d)));
  }
  const best = new Uint32Array(count + 1);
  for (let y = W - 2; y > 0; y--) {
    for (let x = W - 2; x > 0; x--) {
      const i = y * W + x;
      deep[i] = Math.min(deep[i], ...[1, W, W + 1, W - 1].map((d) => step(i, i + d)));
      if (at[i] && at[i] <= count && deep[i] > deep[best[at[i]]]) best[at[i]] = i;
    }
  }
  return [...best].flatMap((i, n) => (n && deep[i] > 1 ? [{ n: String(n), x: (i % W) * 2, y: Math.floor(i / W) * 2 }] : []));
}
