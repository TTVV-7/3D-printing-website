// The full-screen colouring stage: turn the model, tap an area to paint it.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, NeutralToneMapping, SRGBColorSpace, Box3, Group,
  DirectionalLight, Mesh, MeshStandardMaterial, Sphere, Vector3, Raycaster, Vector2,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { paintedShapes } from "./paint.js";

export function mountStudio(canvas, { geometries, areas, onTap }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 3);
  scene.add(key);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true });
  const model = new Group();
  model.rotation.x = -Math.PI / 2;
  const meshes = geometries.map((g) => new Mesh(g, material));
  meshes.forEach((m) => model.add(m));
  scene.add(model);
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  model.position.sub(box.getCenter(new Vector3()));
  const radius = box.getBoundingSphere(new Sphere()).radius;

  const camera = new PerspectiveCamera(30, 1, radius / 50, radius * 40);
  camera.position.set(0.95, 0.62, 1).normalize();
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  const render = () => renderer.render(scene, camera);
  controls.addEventListener("change", render);
  let placed = false;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (!placed) {
      const t = Math.tan((15 * Math.PI) / 180);
      camera.position.setLength((radius / Math.min(t, t * camera.aspect)) * 0.92);
      placed = true;
    }
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const ray = new Raycaster();
  let down = null;
  const onDown = (e) => (down = [e.clientX, e.clientY]);
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObjects(meshes)[0];
    if (!hit) return;
    const i = meshes.indexOf(hit.object);
    onTap(areas.ids[i][shown?.cut ? shown.cut[i].of[hit.faceIndex] : hit.faceIndex]);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  let owned = [], shown = null;
  return {
    paint(paint) {
      shown = paint;
      const old = owned;
      owned = paintedShapes(geometries, paint);
      owned.forEach((g, i) => (meshes[i].geometry = g));
      old.forEach((g) => g.dispose());
      render();
    },
    dispose() {
      ro.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      owned.forEach((g) => g.dispose());
      material.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
