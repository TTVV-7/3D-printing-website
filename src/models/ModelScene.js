// three.js stage for the 3D models page: loads one GLB, 3MF or STL, fits it
// to the view and lets people turn and zoom it. Its own module so three.js
// only loads once someone opens a model.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, NeutralToneMapping, SRGBColorSpace,
  Box3, DirectionalLight, Mesh, MeshStandardMaterial, Sphere, Vector3,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ThreeMFLoader } from "three/examples/jsm/loaders/3MFLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

// Plain STLs have no colour of their own: the site's orange plastic.
const PLASTIC = new MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.55, metalness: 0.05 });

async function load(url, ext) {
  if (ext === "glb") {
    // Web copies are Meshopt-compressed (see catalog.js).
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    return (await loader.loadAsync(url)).scene;
  }
  if (ext === "3mf") {
    const group = await new ThreeMFLoader().loadAsync(url);
    // 3MF is Z-up; the viewer is Y-up.
    group.rotation.x = -Math.PI / 2;
    return group;
  }
  const geometry = await new STLLoader().loadAsync(url);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, PLASTIC);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export async function mountModel(canvas, { url, ext, reducedMotion, plastic }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  // Neutral keeps saturated paint (construction yellow, safety orange) true;
  // ACES washed it out to pastel.
  renderer.toneMapping = NeutralToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(2, 4, 3);
  scene.add(key);

  // Matte plastic in picked colours: softer light keeps them close to the swatches.
  if (plastic) {
    scene.environmentIntensity = 0.5;
    key.intensity = 1.8;
  }

  const camera = new PerspectiveCamera(35, 1, 0.1, 10000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 1.2;

  const object = await load(url, ext);
  scene.add(object);
  // Centre it and back the camera off until it fills the view.
  const box = new Box3().setFromObject(object);
  const centre = box.getCenter(new Vector3());
  object.position.sub(centre);
  const radius = box.getBoundingSphere(new Sphere()).radius || 1;
  const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * (plastic ? 0.95 : 1.15);
  camera.position.set(dist * 0.6, dist * 0.45, dist * 0.75);
  camera.near = dist / 100;
  camera.far = dist * 10;
  controls.target.set(0, 0, 0);
  controls.minDistance = radius * 0.5;
  controls.maxDistance = dist * 4;

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  size();

  let raf = 0;
  const tick = () => {
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  tick();
  // Stop turning on its own once someone grabs it.
  controls.addEventListener("start", () => (controls.autoRotate = false));

  // Ready-to-print models have one material per colour, named after its slot
  // (catalog.js `colours`), so the picker can repaint them.
  const setColours = (colours) =>
    object.traverse((o) => {
      if (o.isMesh && colours[o.material?.name]) o.material.color.set(colours[o.material.name]);
    });

  // Its size in mm, for the card (models are in mm; Y-up after the turn).
  // Display copies scaled to fit a unit box have no real size to show.
  const dims = box.getSize(new Vector3());
  return {
    setColours,
    sizeMm: Math.max(dims.x, dims.y, dims.z) < 5 ? null : [dims.x, dims.z, dims.y].map((d) => Math.round(d)),
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      pmrem.dispose();
    },
  };
}
