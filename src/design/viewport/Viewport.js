// The 3D view: the bed and its 270 mm build box, the bodies in their
// filament colours with their edges, sketches and the curve being drawn,
// the extrude arrow and the move gizmo, and what a click or a drag does with
// whichever tool is out. It reads the editor's store and calls the editor;
// it keeps nothing of the design itself.
//
// Z is up, millimetres, the bed's middle at the origin (as the kernel). The
// view draws only when something changes, so a phone isn't kept busy.

import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Group,
  HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Raycaster, RingGeometry, Scene, Vector2, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { BASE_PLANES, frameFrom, frameMatrix, rayToFrame, toWorld } from "../kernel/frame.js";
import { entityPolyline, moveEntity, pickRegions, regionAt, snapShapes } from "../kernel/sketch.js";
import { SNAP_NAMES, SNAP_PX, SNAP_PX_TOUCH, candidatesFor, footOf, inferAxis, nearestSnap } from "../kernel/snaps.js";
import { BED, findFeature } from "../model/doc.js";
import { SKETCH_TOOLS, liveBodies } from "../state/editor.js";
import { clickDraft, constrained, draftEntity, draftLabel, newDraft, typedFields } from "./drawing.js";
import { createViewCube } from "./viewCube.js";
import { CONSTRAINT_NAMES, analyse, constraintSpot, dimensionText, geometryOf, isDimension, parseRef } from "../kernel/constraints.js";

// Colour by layer: a body's material paints each fragment by its height,
// in the body's own frame (so a body being dragged keeps its bands). Painted
// faces keep their paint: the `bandMask` attribute is 0 on them.
const MAX_BANDS = 3;
function bandedMaterial() {
  const uniforms = {
    uBandCount: { value: 0 },
    uBandAt: { value: new Array(MAX_BANDS).fill(0) },
    uBandColour: { value: Array.from({ length: MAX_BANDS }, () => new Color()) },
  };
  const m = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.userData.bands = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float bandMask;\nvarying float vBandZ;\nvarying float vBandMask;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBandZ = position.z;\nvBandMask = bandMask;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vBandZ;\nvarying float vBandMask;\nuniform int uBandCount;\nuniform float uBandAt[${MAX_BANDS}];\nuniform vec3 uBandColour[${MAX_BANDS}];`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfor (int i = 0; i < ${MAX_BANDS}; i++) { if (i < uBandCount && vBandMask > 0.5 && vBandZ >= uBandAt[i]) diffuseColor.rgb = uBandColour[i]; }`);
  };
  return m;
}

const C = {
  ink: 0x0c1a2e,
  ink700: 0x1d3a5c,
  flame: 0xff5b1f,
  sky: 0x5aa9e6,
  plate: 0xddd6c9,
  grid: 0xcdc5b6,
  gridMajor: 0xb8af9f,
  box: 0xa69d8c,
  // A sketch's curves: blue while they can still move, ink once constraints hold them.
  free: 0x2f6fb0,
};

// The marks constraints get on the sketch.
const GLYPHS = {
  coincident: "•", on: "⊸", horizontal: "H", vertical: "V", parallel: "∥", perpendicular: "⊥", tangent: "T",
  equal: "=", concentric: "◎", midpoint: "M", symmetric: "⇆", fix: "🔒",
};
// The points of a curve one can grab and pick.
const GRAB_POINTS = { line: ["a", "b"], arc: ["a", "b", "c"], circle: ["c"], rect: ["k0", "k1", "k2", "k3"], polygon: ["c"] };
const HOME_DIR = new Vector3(0.62, -0.86, 0.62).normalize();
const CLICK_SLOP = 6;

const frameOfAt = (at) => {
  if (at?.base && BASE_PLANES[at.base]) return { ...BASE_PLANES[at.base], o: at.o ?? BASE_PLANES[at.base].o };
  return frameFrom(at?.o ?? [0, 0, 0], at?.n ?? [0, 0, 1], at?.x ?? null);
};
const v3 = (a) => new Vector3(a[0], a[1], a[2]);
// Picking where to sketch: a flat face of a part under the pointer wins over
// the bed's planes, even where a plane passes in front of it (they cross the
// middle of the bed, so through a part standing there). A plane is picked
// where no flat face is.
const facePicked = (body) => Boolean(body?.face?.planar);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function lineMaterial(color, width = 2, extra = {}) {
  return new LineMaterial({ color, linewidth: width, worldUnits: false, ...extra });
}

function segmentsOf(polylines) {
  const out = [];
  for (const pl of polylines) {
    const n = pl.points.length;
    for (let i = 0; i < (pl.closed ? n : n - 1); i++) {
      const a = pl.points[i], b = pl.points[(i + 1) % n];
      out.push(a[0], a[1], pl.z ?? 0.05, b[0], b[1], pl.z ?? 0.05);
    }
  }
  return out;
}

export class Viewport {
  constructor(container, editor) {
    this.container = container;
    this.editor = editor;
    this.size = new Vector2(1, 1);
    // Pixels along the bottom covered by a panel (the inspector's sheet on a phone).
    this.inset = 0;
    this.lineMats = [];

    const renderer = (this.renderer = new WebGLRenderer({ antialias: true, alpha: true }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.className = "dz-canvas";
    container.append(canvas);

    this.scene = new Scene();
    const camera = (this.camera = new PerspectiveCamera(35, 1, 0.5, 8000));
    camera.up.set(0, 0, 1);
    camera.position.copy(HOME_DIR).multiplyScalar(520).add(new Vector3(0, 0, 30));
    const controls = (this.controls = new OrbitControls(camera, canvas));
    controls.target.set(0, 0, 30);
    controls.zoomToCursor = true;
    controls.minDistance = 4;
    controls.maxDistance = 3000;
    controls.addEventListener("change", () => this.requestRender());
    controls.addEventListener("start", () => {
      this.tween = null;
      this.square = null;
    });

    this.scene.add(new HemisphereLight(0xffffff, 0x8f8778, 1.25));
    this.key = new DirectionalLight(0xffffff, 1.5);
    this.scene.add(this.key, this.key.target);
    const fill = new DirectionalLight(0xffffff, 0.35);
    fill.position.set(-200, 300, -150);
    this.scene.add(fill);

    this.bed = new Group();
    this.bodiesGroup = new Group();
    this.sketchGroup = new Group();
    this.planesGroup = new Group();
    this.draftGroup = new Group();
    this.scene.add(this.bed, this.bodiesGroup, this.sketchGroup, this.planesGroup, this.draftGroup);
    this.buildBed();

    this.bodies = new Map();
    this.edgeMat = new LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.55 });
    this.edgeSelMat = new LineBasicMaterial({ color: C.flame });
    this.hoverMat = new MeshBasicMaterial({ color: C.sky, transparent: true, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
    this.faceSelMat = new MeshBasicMaterial({ color: C.flame, transparent: true, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
    this.hoverMesh = new Mesh(new BufferGeometry(), this.hoverMat);
    this.hoverMesh.visible = false;
    this.hoverMesh.renderOrder = 2;
    this.scene.add(this.hoverMesh);
    // The edge under the pointer with the fillet tool, drawn thick.
    this.edgeHoverMat = lineMaterial(C.flame, 4, { depthTest: false, transparent: true });
    this.lineMats.push(this.edgeHoverMat);
    this.edgeHover = new LineSegments2(new LineSegmentsGeometry(), this.edgeHoverMat);
    this.edgeHover.visible = false;
    this.edgeHover.renderOrder = 6;
    this.scene.add(this.edgeHover);
    this.occluder = new Raycaster();

    // The extrude arrow.
    this.arrow = new Group();
    const arrowMat = new MeshBasicMaterial({ color: C.flame, depthTest: false, transparent: true });
    const shaft = new Mesh(new CylinderGeometry(0.09, 0.09, 1, 12), arrowMat);
    shaft.position.y = 0.5;
    const head = new Mesh(new ConeGeometry(0.28, 0.55, 20), arrowMat);
    head.position.y = 1.2;
    const grip = new Mesh(new CylinderGeometry(0.42, 0.42, 1.9, 8), new MeshBasicMaterial({ visible: false }));
    grip.position.y = 0.8;
    this.arrow.add(shaft, head, grip);
    this.arrow.renderOrder = 5;
    this.arrow.visible = false;
    this.arrowGrip = grip;
    this.scene.add(this.arrow);

    // Where a preset or shape will go.
    this.marker = new Mesh(new RingGeometry(2.2, 3.2, 32), new MeshBasicMaterial({ color: C.flame, side: DoubleSide, depthTest: false, transparent: true, opacity: 0.9 }));
    this.marker.visible = false;
    this.marker.renderOrder = 6;
    this.scene.add(this.marker);

    // The move gizmo, on a stand-in at the body's middle.
    this.proxy = new Object3D();
    this.scene.add(this.proxy);
    this.gizmo = new TransformControls(camera, canvas);
    this.gizmo.setSize(0.85);
    this.gizmo.setTranslationSnap(0.5);
    this.gizmo.setRotationSnap(Math.PI / 12);
    this.scene.add(this.gizmo.getHelper());
    this.gizmo.addEventListener("change", () => this.requestRender());
    this.gizmo.addEventListener("dragging-changed", (e) => {
      controls.enabled = !e.value;
      if (e.value) this.startGizmo();
      else this.endGizmo();
    });
    this.gizmo.addEventListener("objectChange", () => this.gizmoPreview());

    // Labels over the canvas.
    const overlay = (this.overlay = document.createElement("div"));
    overlay.className = "dz-overlay";
    this.snapEl = document.createElement("div");
    this.snapEl.className = "dz-snap";
    this.labelEl = document.createElement("div");
    this.labelEl.className = "dz-label";
    this.arrowEl = document.createElement("div");
    this.arrowEl.className = "dz-label dz-label-arrow";
    this.planeEls = Object.keys(BASE_PLANES).map((k) => {
      const el = document.createElement("div");
      el.className = "dz-plane-label";
      el.textContent = BASE_PLANES[k].name;
      overlay.append(el);
      return el;
    });
    overlay.append(this.snapEl, this.labelEl, this.arrowEl);
    container.append(overlay);
    // The open sketch's constraints and dimensions, one mark each.
    this.marks = new Map();

    this.cube = createViewCube(container, {
      onView: (dir, face) => this.viewFrom(v3(dir).normalize(), face),
      onHome: () => this.home(),
    });

    this.raycaster = new Raycaster();
    this.pointer = null;
    this.down = null;
    this.hoverFace = null;
    this.hoverRegion = null;
    this.snap = null;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onDblClick = this.onDblClick.bind(this);
    this.onLeave = this.onLeave.bind(this);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onLeave);
    canvas.addEventListener("pointerleave", this.onLeave);
    canvas.addEventListener("dblclick", this.onDblClick);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    // A tap is handled on pointerup; without this the browser's click after
    // it lands on whatever the tap opened there (a field in the sheet).
    canvas.addEventListener("touchend", (e) => e.cancelable && e.preventDefault(), { passive: false });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.unsubscribe = editor.store.subscribe((s, prev) => this.onState(s, prev));
    this.onState(editor.get(), {});
    this.home(false);
    // A design kept from last time: frame it once it's built.
    if (editor.get().doc.features.length) this.homeWhenBuilt = true;
  }

  dispose() {
    this.unsubscribe?.();
    this.resizeObserver.disconnect();
    cancelAnimationFrame(this.raf);
    this.gizmo.dispose();
    this.controls.dispose();
    this.cube.dispose();
    this.overlay.remove();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // --- drawing ------------------------------------------------------------------

  requestRender() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.render();
    });
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.size.set(w, h);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    for (const m of this.lineMats) m.resolution.set(w, h);
    this.requestRender();
  }

  track(material) {
    material.resolution.set(this.size.x, this.size.y);
    this.lineMats.push(material);
    return material;
  }

  render() {
    const now = performance.now();
    if (this.tween) {
      const t = Math.min(1, (now - this.tween.start) / this.tween.ms);
      const k = ease(t);
      this.camera.position.lerpVectors(this.tween.from, this.tween.to, k);
      this.controls.target.lerpVectors(this.tween.fromTarget, this.tween.toTarget, k);
      this.camera.lookAt(this.controls.target);
      this.controls.update();
      if (t < 1) this.requestRender();
      else this.tween = null;
    }
    const cam = this.camera;
    const forward = new Vector3();
    cam.getWorldDirection(forward);
    const up = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const right = new Vector3().crossVectors(forward, up);
    this.key.position.copy(cam.position).addScaledVector(up, 120).addScaledVector(right, -80);
    this.key.target.position.copy(this.controls.target);
    this.cube.update(forward.toArray(), up.toArray(), right.toArray(), this.square);
    this.placeArrow();
    this.renderer.render(this.scene, cam);
    this.placeLabels();
  }

  // The screen point of a bed point, or null behind the camera.
  toScreen(p) {
    const v = v3(p).project(this.camera);
    if (v.z > 1) return null;
    return [((v.x + 1) / 2) * this.size.x, ((1 - v.y) / 2) * this.size.y];
  }

  // Millimetres a pixel covers at a bed point.
  mmPerPx(p) {
    const forward = new Vector3();
    this.camera.getWorldDirection(forward);
    const d = Math.max(1, v3(p).sub(this.camera.position).dot(forward));
    return (2 * d * Math.tan((this.camera.fov * Math.PI) / 360)) / this.size.y;
  }

  placeLabels() {
    const s = this.editor.get();
    const put = (el, p, text) => {
      const at = p && this.toScreen(p);
      if (!at || !text) {
        el.style.display = "none";
        return;
      }
      el.style.display = "block";
      el.style.transform = `translate(${Math.round(at[0])}px, ${Math.round(at[1])}px)`;
      if (el.textContent !== text) el.textContent = text;
    };
    // The snap and the rubber band's size.
    const frame = this.sketchFrame(s);
    if (frame && s.draft?.cursor && this.snap) {
      put(this.snapEl, toWorld(frame, this.snap.at), " ");
      this.snapEl.dataset.kind = this.snap.kind;
      this.snapEl.title = `${SNAP_NAMES[this.snap.kind]}: ${this.snap.of}`;
      this.snapEl.dataset.tip = this.snap.kind === "grid" ? "" : `${SNAP_NAMES[this.snap.kind]}${this.snap.of ? ` · ${this.snap.of}` : ""}`;
    } else put(this.snapEl, null);
    // The sizes box (ui/DimensionInput.jsx) shows the rubber band's sizes where it has fields.
    const label = frame && s.draft?.points.length && !typedFields(s.draft.kind).length ? draftLabel(s.draft, { sides: s.polygonSides }) : null;
    put(this.labelEl, label && s.draft.cursor ? toWorld(frame, constrained(s.draft)) : null, label);
    // The extrude's distance by its arrow.
    put(this.arrowEl, this.arrow.visible ? this.arrowTip : null, this.arrowText);
    // The open sketch's constraints: dimensions over what they measure,
    // other marks beside it, side by side where several share a spot.
    if (this.marks.size) {
      const f = this.marksFor;
      const taken = new Map();
      for (const c of f?.constraints ?? []) {
        const el = this.marks.get(c.id);
        if (!el) continue;
        const spot = frame && f ? constraintSpot(c, f.entities ?? []) : null;
        const at = spot && this.toScreen(toWorld(frame, spot.at));
        if (!at) {
          el.style.display = "none";
          continue;
        }
        let x = at[0], y = at[1];
        if (isDimension(c)) {
          x -= 4;
          y -= 22;
        } else {
          const key = `${Math.round(at[0] / 6)},${Math.round(at[1] / 6)}`;
          const n = taken.get(key) ?? 0;
          taken.set(key, n + 1);
          x += 8 + n * 19;
          y += 6;
        }
        el.style.display = "block";
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }
    }
    // The planes' names while picking one.
    const keys = Object.keys(BASE_PLANES);
    keys.forEach((k, i) => put(this.planeEls[i], this.planesGroup.visible ? this.planeCorner?.[k] : null, BASE_PLANES[k].name));
  }

  // --- the bed --------------------------------------------------------------------

  buildBed() {
    const hx = BED.x / 2, hy = BED.y / 2;
    const plate = new Mesh(new PlaneGeometry(BED.x, BED.y), new MeshBasicMaterial({ color: C.plate, transparent: true, opacity: 0.8, depthWrite: false }));
    plate.position.z = -0.05;
    plate.renderOrder = -1;
    this.plate = plate;
    const minor = [], major = [];
    // Every 10 mm out from the middle, so the lines meet at 0 whatever the
    // bed size; the edges are the build box's own lines.
    const ticks = (h) => { const t = []; for (let v = -Math.floor(h / 10) * 10; v <= h + 1e-6; v += 10) t.push(v); return t; };
    for (const x of ticks(hx)) (Math.round(x) % 50 === 0 ? major : minor).push(x, -hy, 0, x, hy, 0);
    for (const y of ticks(hy)) (Math.round(y) % 50 === 0 ? major : minor).push(-hx, y, 0, hx, y, 0);
    const lines = (pts, color, opacity) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
      return new LineSegments(g, new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    };
    const box = [];
    const z = BED.z;
    for (const [a, b] of [[[-hx, -hy], [hx, -hy]], [[hx, -hy], [hx, hy]], [[hx, hy], [-hx, hy]], [[-hx, hy], [-hx, -hy]]]) {
      box.push(a[0], a[1], 0, b[0], b[1], 0, a[0], a[1], z, b[0], b[1], z, a[0], a[1], 0, a[0], a[1], z);
    }
    this.boxLines = lines(box, C.box, 0.55);
    // X and Y from the middle of the bed. No Z: up is plain, and a stub
    // poking out of a part looks like a fault in it.
    const axes = new LineSegments(
      new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0.02, 24, 0, 0.02, 0, 0, 0.02, 0, 24, 0.02]), 3))
        .setAttribute("color", new BufferAttribute(new Float32Array([0.88, 0.3, 0.25, 0.88, 0.3, 0.25, 0.25, 0.6, 0.35, 0.25, 0.6, 0.35]), 3)),
      new LineBasicMaterial({ vertexColors: true }),
    );
    this.bed.add(plate, lines(minor, C.grid, 0.9), lines(major, C.gridMajor, 0.9), this.boxLines, axes);
  }

  // --- reacting to the editor -------------------------------------------------------

  onState(s, prev) {
    if (s.built !== prev.built || s.doc?.bodies !== prev.doc?.bodies || s.hidden !== prev.hidden || s.selection !== prev.selection) this.syncBodies(s);
    if (s.built !== prev.built || s.doc !== prev.doc || s.sketch !== prev.sketch || s.extrude !== prev.extrude || s.selection !== prev.selection || s.upTo !== prev.upTo) this.syncSketches(s);
    if (s.draft !== prev.draft || s.sketch !== prev.sketch) this.syncDraft(s);
    if (s.tool !== prev.tool || s.built !== prev.built) this.syncPlanes(s);
    if (s.tool !== prev.tool || s.selection !== prev.selection || s.built !== prev.built || s.gizmo !== prev.gizmo) this.syncGizmo(s);
    if (s.tool !== prev.tool || s.placing !== prev.placing) {
      this.marker.visible = false;
      this.setHover(null);
      this.setEdgeHover(null);
    }
    if (s.built !== prev.built) this.setEdgeHover(null);
    if (s.view !== prev.view && prev.view !== undefined) this.focus(s);
    if (prev.sketch && !s.sketch) this.leaveSketchView();
    if (s.built !== prev.built) this.checkBox(s);
    if (this.homeWhenBuilt && s.built !== prev.built && s.builtDoc === s.doc) {
      this.homeWhenBuilt = false;
      this.home();
    }
    // A part of its own just placed (not one being pulled up): keep it in view.
    else if (s.built !== prev.built && prev.built !== undefined && !s.sketch && !s.extrude) {
      const before = new Set(liveBodies(prev.built).map((b) => b.id));
      const added = liveBodies(s.built).map((b) => b.id).filter((id) => !before.has(id));
      if (added.length) this.ensureVisible(added);
    }
    this.requestRender();
  }

  syncBodies(s) {
    const live = new Map(liveBodies(s.built).map((b) => [b.id, b]));
    for (const [id, entry] of this.bodies) {
      if (live.get(id) === entry.data) continue;
      this.bodiesGroup.remove(entry.holder);
      entry.mesh.geometry.dispose();
      entry.mesh.material.dispose();
      entry.edges.geometry.dispose();
      this.bodies.delete(id);
      if (this.hoverFace?.body === id) this.setHover(null);
    }
    const sel = s.selection;
    const selected = new Set(sel?.kind === "body" ? [sel.id] : sel?.kind === "bodies" ? sel.ids : []);
    for (const [id, b] of live) {
      let entry = this.bodies.get(id);
      if (!entry) {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(b.positions, 3));
        g.setAttribute("normal", new BufferAttribute(b.normals, 3));
        g.setAttribute("bandMask", new BufferAttribute(new Float32Array(b.positions.length / 3).fill(1), 1));
        g.computeBoundingSphere();
        g.computeBoundingBox();
        const mesh = new Mesh(g, bandedMaterial());
        mesh.userData.body = id;
        const eg = new BufferGeometry();
        eg.setAttribute("position", new BufferAttribute(b.edges, 3));
        const edges = new LineSegments(eg, this.edgeMat);
        const holder = new Group();
        holder.add(mesh, edges);
        this.bodiesGroup.add(holder);
        entry = { id, data: b, holder, mesh, edges, faces: new Map(b.faces.map((f) => [f.id, f])), faceTris: new Map() };
        this.bodies.set(id, entry);
      }
      const colour = this.editor.filament(s.doc.bodies[id]?.colour);
      this.paintBody(entry, colour?.hex ?? "#f5f5f4", s.doc.bodies[id]?.paint);
      const bands = (s.doc.bodies[id]?.bands ?? []).slice(0, MAX_BANDS);
      const u = entry.mesh.material.userData.bands;
      u.uBandCount.value = bands.length;
      bands.forEach((band, i) => {
        u.uBandAt.value[i] = b.bbox.min[2] + band.at;
        u.uBandColour.value[i].set(this.editor.filament(band.colour)?.hex ?? "#f5f5f4");
      });
      const isSel = selected.has(id);
      entry.mesh.material.emissive.set(isSel ? 0x3a1405 : 0x000000);
      entry.edges.material = isSel ? this.edgeSelMat : this.edgeMat;
      entry.holder.visible = !s.hidden[id];
      if (!this.gizmoDrag) {
        entry.holder.position.set(0, 0, 0);
        entry.holder.quaternion.identity();
      }
    }
    // The face picked on the selected body, shown.
    this.syncSelectedFace(s);
  }

  // A body's colour, and its painted flat faces' colours, as vertex colours.
  paintBody(entry, hex, paint) {
    const list = Array.isArray(paint) ? paint : [];
    const key = `${hex}|${list.map((p) => `${p.feature}/${p.key}/${p.colour}`).join(",")}`;
    if (entry.paintKey === key) return;
    entry.paintKey = key;
    const mat = entry.mesh.material;
    const g = entry.mesh.geometry;
    if (!list.length) {
      g.setAttribute("bandMask", new BufferAttribute(new Float32Array(entry.data.triFace.length * 3).fill(1), 1));
      if (g.getAttribute("color")) g.deleteAttribute("color");
      mat.vertexColors = false;
      mat.color.set(hex);
      mat.needsUpdate = true;
      return;
    }
    const byFace = new Map();
    for (const f of entry.faces.values()) {
      const p = f.planar && list.find((q) => q.feature === f.feature && q.key === f.key);
      if (p) byFace.set(f.id, new Color(this.editor.filament(p.colour)?.hex ?? hex));
    }
    const base = new Color(hex);
    const tri = entry.data.triFace;
    const out = new Float32Array(tri.length * 9);
    const mask = new Float32Array(tri.length * 3);
    for (let t = 0; t < tri.length; t++) {
      const c = byFace.get(tri[t]) ?? base;
      for (let k = 0; k < 3; k++) out.set([c.r, c.g, c.b], 9 * t + 3 * k);
      mask.fill(byFace.has(tri[t]) ? 0 : 1, 3 * t, 3 * t + 3);
    }
    g.setAttribute("bandMask", new BufferAttribute(mask, 1));
    g.setAttribute("color", new BufferAttribute(out, 3));
    mat.vertexColors = true;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  }

  syncSelectedFace(s) {
    const sel = s.selection;
    if (this.selFaceMesh) {
      this.scene.remove(this.selFaceMesh);
      this.selFaceMesh.geometry.dispose();
      this.selFaceMesh = null;
    }
    if (sel?.kind !== "body" || !sel.face) return;
    const entry = this.bodies.get(sel.id);
    if (!entry || !entry.faces.has(sel.face.id)) return;
    this.selFaceMesh = new Mesh(this.faceGeometry(entry, sel.face.id), this.faceSelMat);
    this.selFaceMesh.renderOrder = 1;
    this.scene.add(this.selFaceMesh);
  }

  // The triangles of one face of a body, as their own geometry.
  faceGeometry(entry, faceId) {
    let pos = entry.faceTris.get(faceId);
    if (!pos) {
      const { positions, triFace } = entry.data;
      let n = 0;
      for (let t = 0; t < triFace.length; t++) if (triFace[t] === faceId) n++;
      pos = new Float32Array(n * 9);
      let o = 0;
      for (let t = 0; t < triFace.length; t++) {
        if (triFace[t] !== faceId) continue;
        pos.set(positions.subarray(9 * t, 9 * t + 9), o);
        o += 9;
      }
      entry.faceTris.set(faceId, pos);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    return g;
  }

  setHover(hit) {
    const key = hit ? `${hit.body}:${hit.faceId}` : null;
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.hoverFace = hit;
    this.hoverMesh.geometry.dispose();
    if (!hit) {
      this.hoverMesh.visible = false;
    } else {
      const entry = this.bodies.get(hit.body);
      this.hoverMesh.geometry = this.faceGeometry(entry, hit.faceId);
      this.hoverMesh.position.copy(entry.holder.position);
      this.hoverMesh.visible = true;
    }
    this.requestRender();
  }

  // The edge under the pointer: the nearest body edge on screen that isn't
  // hidden behind a part. { entry, i, point } or null.
  pickEdge() {
    if (!this.pointer) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = this.pointer.x - rect.left, py = this.pointer.y - rect.top;
    const reach = this.pointer.touch ? 22 : 10;
    const found = [];
    const v = new Vector3();
    const screen = (x, y, z) => {
      v.set(x, y, z).project(this.camera);
      return v.z > 1 ? null : [((v.x + 1) / 2) * this.size.x, ((1 - v.y) / 2) * this.size.y];
    };
    for (const entry of this.bodies.values()) {
      if (!entry.holder.visible || !entry.data.edgeFaces) continue;
      const E = entry.data.edges;
      for (let i = 0; i < E.length / 6; i++) {
        const a = screen(E[6 * i], E[6 * i + 1], E[6 * i + 2]);
        const b = a && screen(E[6 * i + 3], E[6 * i + 4], E[6 * i + 5]);
        if (!b) continue;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const len2 = dx * dx + dy * dy;
        const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2)) : 0;
        const d = Math.hypot(a[0] + t * dx - px, a[1] + t * dy - py);
        if (d < reach) found.push({ entry, i, t, d });
      }
    }
    found.sort((p, q) => p.d - q.d);
    const meshes = [...this.bodies.values()].filter((e) => e.holder.visible).map((e) => e.mesh);
    for (const f of found.slice(0, 6)) {
      const E = f.entry.data.edges, i = f.i;
      const point = [0, 1, 2].map((k) => E[6 * i + k] + f.t * (E[6 * i + 3 + k] - E[6 * i + k]));
      const to = v3(point).sub(this.camera.position);
      const far = to.length();
      this.occluder.set(this.camera.position, to.normalize());
      const hit = this.occluder.intersectObjects(meshes, false)[0];
      if (hit && hit.distance < far - Math.max(0.3, this.mmPerPx(point) * 3)) continue;
      return { entry: f.entry, i, point };
    }
    return null;
  }

  // An edge with the fillet tool: the whole run between the same two faces, lit.
  setEdgeHover(hit) {
    const key = hit ? `${hit.entry.id}:${hit.entry.data.edgeFaces[2 * hit.i]}:${hit.entry.data.edgeFaces[2 * hit.i + 1]}` : null;
    this.edgeHit = hit;
    if (key === this.edgeHoverKey) return;
    this.edgeHoverKey = key;
    if (!hit) {
      this.edgeHover.visible = false;
      this.requestRender();
      return;
    }
    const { edges: E, edgeFaces: F } = hit.entry.data;
    const fa = F[2 * hit.i], fb = F[2 * hit.i + 1];
    const out = [];
    for (let j = 0; j < F.length / 2; j++) {
      if ((F[2 * j] === fa && F[2 * j + 1] === fb) || (F[2 * j] === fb && F[2 * j + 1] === fa)) for (let k = 0; k < 6; k++) out.push(E[6 * j + k]);
    }
    this.edgeHover.geometry.dispose();
    const g = new LineSegmentsGeometry();
    g.setPositions(out);
    this.edgeHover.geometry = g;
    this.edgeHover.visible = true;
    this.requestRender();
  }

  // Is anything outside the build box? Its edges turn orange.
  checkBox(s) {
    const live = liveBodies(s.built).filter((b) => !s.hidden[b.id]);
    const eps = 0.01;
    const out = live.some((b) => b.bbox.min[0] < -BED.x / 2 - eps || b.bbox.max[0] > BED.x / 2 + eps || b.bbox.min[1] < -BED.y / 2 - eps || b.bbox.max[1] > BED.y / 2 + eps || b.bbox.max[2] > BED.z + eps || b.bbox.min[2] < -eps);
    this.boxLines.material.color.set(out ? C.flame : C.box);
    this.boxLines.material.opacity = out ? 0.95 : 0.55;
  }

  // --- sketches ----------------------------------------------------------------------

  sketchFrame(s) {
    if (!s.sketch) return null;
    const built = s.built?.sketches?.find((k) => k.id === s.sketch.id);
    if (built) return built.frame;
    const f = findFeature(s.doc, s.sketch.id);
    return f ? frameOfAt(f.at) : null;
  }

  // The sketches on show: the one open, the one being pulled, and any not
  // used by an extrude yet.
  shownSketches(s) {
    const features = s.doc.features;
    const used = new Set(features.filter((f) => f.type === "extrude" || f.type === "revolve").map((f) => f.sketch));
    const extruding = s.extrude ? findFeature(s.doc, s.extrude.id)?.sketch : null;
    const picked = s.selection?.kind === "regions" ? s.selection.sketch : null;
    const shown = [];
    features.forEach((f, i) => {
      if (f.type !== "sketch") return;
      if (s.upTo !== null && i >= s.upTo && f.id !== s.sketch?.id) return;
      if (f.id === s.sketch?.id || f.id === extruding || f.id === picked || !used.has(f.id)) shown.push(f);
    });
    return shown;
  }

  // Frees a group's geometry and its own materials (not the shared ones).
  release(group) {
    const shared = new Set(Object.values(this.regionMats ?? {}));
    group.traverse((o) => {
      o.geometry?.dispose();
      const m = o.material;
      if (!m || shared.has(m)) return;
      const i = this.lineMats.indexOf(m);
      if (i >= 0) this.lineMats.splice(i, 1);
      m.dispose();
    });
  }

  syncSketches(s) {
    for (const child of [...this.sketchGroup.children]) {
      this.sketchGroup.remove(child);
      this.release(child);
    }
    this.regionMeshes = [];
    if (!this.regionMats) {
      const mat = (color, opacity, extra = {}) => new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...extra });
      this.regionMats = {
        fill: mat(C.sky, 0.18),
        hover: mat(C.sky, 0.38),
        picked: mat(C.flame, 0.3),
        onTop: mat(C.flame, 0.22, { depthTest: false }),
        onTopHover: mat(C.flame, 0.4, { depthTest: false }),
        onTopOff: mat(C.sky, 0.14, { depthTest: false }),
      };
    }
    const extrudeF = s.extrude ? findFeature(s.doc, s.extrude.id) : null;
    const selEntities = new Set(s.selection?.kind === "entities" ? s.selection.ids : []);
    const pickedKeys = new Set(s.selection?.kind === "regions" ? s.selection.keys : []);
    for (const f of this.shownSketches(s)) {
      const built = s.built?.sketches?.find((k) => k.id === f.id);
      const frame = built?.frame ?? frameOfAt(f.at);
      const group = new Group();
      group.matrixAutoUpdate = false;
      group.matrix.fromArray(frameMatrix(frame));
      group.userData.sketch = f.id;
      const active = f.id === s.sketch?.id;
      const extruding = extrudeF?.sketch === f.id;
      // Regions.
      let inExtrude = null;
      if (extruding && built) inExtrude = new Set(pickRegions(built, extrudeF.regions).regions.map((r) => r.key));
      for (const r of built?.regions ?? []) {
        const loops = [r.outer, ...r.holes];
        const pos = new Float32Array(loops.reduce((n, l) => n + l.length, 0) * 3);
        let o = 0;
        for (const l of loops) for (const p of l) {
          pos[o++] = p[0];
          pos[o++] = p[1];
          pos[o++] = 0.03;
        }
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(pos, 3));
        g.setIndex(r.tris.flat());
        let mat = this.regionMats.fill;
        if (extruding) mat = inExtrude.has(r.key) ? this.regionMats.onTop : this.regionMats.onTopOff;
        else if (s.selection?.kind === "regions" && s.selection.sketch === f.id && pickedKeys.has(r.key)) mat = this.regionMats.picked;
        const mesh = new Mesh(g, mat);
        mesh.renderOrder = extruding ? 4 : 1;
        mesh.userData = { sketch: f.id, key: r.key, base: mat };
        group.add(mesh);
        this.regionMeshes.push(mesh);
      }
      // Curves: in the open sketch, blue until its constraints hold them.
      const normal = [], picked = [], held = [];
      const fixed = active ? this.sketchFreedom(f).fixed : null;
      for (const e of f.entities ?? []) {
        const pl = entityPolyline(e);
        if (!pl) continue;
        (selEntities.has(e.id) ? picked : fixed?.has(e.id) ? held : normal).push(pl);
      }
      const addLines = (pls, color, width, depthTest = true) => {
        const pts = segmentsOf(pls);
        if (!pts.length) return;
        const g = new LineSegmentsGeometry();
        g.setPositions(pts);
        const line = new LineSegments2(g, this.track(lineMaterial(color, width, { depthTest, transparent: !depthTest })));
        line.renderOrder = 3;
        group.add(line);
      };
      addLines(normal, active ? C.free : 0x5d6f86, active ? 2 : 1.5, !active);
      addLines(held, C.ink, 2.2, false);
      addLines(picked, C.flame, 3, false);
      if (active) this.addSketchPoints(group, s, f);
      // The plane's grid and axes while sketching.
      if (active) group.add(this.sketchGrid(s, f));
      group.updateMatrixWorld(true);
      this.sketchGroup.add(group);
    }
    this.hoverRegion = null;
    this.syncMarks(s);
  }

  // How free the open sketch still is (kernel/constraints.js analyse), kept
  // until its curves or constraints change.
  sketchFreedom(f) {
    if (this.freedom?.entities !== f.entities || this.freedom?.constraints !== f.constraints) {
      this.freedom = { entities: f.entities, constraints: f.constraints, ...analyse(f.entities ?? [], f.constraints ?? []) };
    }
    return this.freedom;
  }

  // The ends and centres one can grab, and those picked; the lines between
  // the points a distance measures.
  addSketchPoints(group, s, f) {
    const picked = new Set(s.selection?.kind === "entities" ? s.selection.refs ?? [] : []);
    const plain = [], on = [];
    for (const e of f.entities ?? []) {
      const g = geometryOf(e);
      for (const part of GRAB_POINTS[e.kind] ?? []) {
        const p = g.points[part];
        if (p) (picked.has(`${e.id}:${part}`) ? on : plain).push(p[0], p[1], 0.09);
      }
    }
    on.push(...(picked.has("o") ? [0, 0, 0.09] : []));
    const dots = (pts, color, size) => {
      if (!pts.length) return;
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
      const m = new Points(g, new PointsMaterial({ color, size, sizeAttenuation: false, depthTest: false, transparent: true }));
      m.renderOrder = 8;
      group.add(m);
    };
    dots(plain, C.ink700, 5);
    dots(on, C.flame, 9);
    const leaders = [];
    for (const c of f.constraints ?? []) {
      if (!isDimension(c) || c.refs.length < 2) continue;
      const spot = constraintSpot(c, f.entities ?? []);
      if (spot?.line) leaders.push(spot.line[0][0], spot.line[0][1], 0.07, spot.line[1][0], spot.line[1][1], 0.07);
    }
    if (leaders.length) {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(leaders), 3));
      const l = new LineSegments(g, new LineBasicMaterial({ color: C.ink700, transparent: true, opacity: 0.45, depthTest: false }));
      l.renderOrder = 6;
      group.add(l);
    }
  }

  // The constraint marks over the canvas: made and dropped as the open
  // sketch's constraints come and go; placeLabels() puts them in place.
  syncMarks(s) {
    const f = s.sketch ? findFeature(s.doc, s.sketch.id) : null;
    const list = f?.constraints ?? [];
    const keep = new Set(list.map((c) => c.id));
    for (const [id, el] of this.marks) if (!keep.has(id)) {
      el.remove();
      this.marks.delete(id);
    }
    const sel = s.selection?.kind === "constraint" ? s.selection.id : null;
    for (const c of list) {
      let el = this.marks.get(c.id);
      if (!el) {
        el = document.createElement("button");
        el.type = "button";
        el.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const now = this.editor.get();
          if (now.sketch) this.editor.select({ kind: "constraint", sketch: now.sketch.id, id: c.id });
        });
        this.overlay.append(el);
        this.marks.set(c.id, el);
      }
      const dim = isDimension(c);
      el.className = dim ? "dz-dim" : "dz-con";
      el.dataset.on = sel === c.id ? "1" : "";
      const text = dim ? dimensionText(c) : GLYPHS[c.type] ?? "?";
      if (el.textContent !== text) el.textContent = text;
      el.title = dim ? `${CONSTRAINT_NAMES[c.type]}: click to change` : `${CONSTRAINT_NAMES[c.type]}: click, then Delete to remove`;
      el.setAttribute("aria-label", `${CONSTRAINT_NAMES[c.type]}${dim ? ` ${text}` : ""}`);
      el.dataset.c = JSON.stringify(c.refs);
    }
    this.marksFor = f;
  }

  sketchGrid(s, f) {
    const extent = 120;
    const step = 10;
    const minor = [], major = [];
    for (let v = -extent; v <= extent + 1e-6; v += step) {
      (Math.round(v) % 50 === 0 ? major : minor).push(v, -extent, 0, v, extent, 0, -extent, v, 0, extent, v, 0);
    }
    const mk = (pts, color, opacity) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
      return new LineSegments(g, new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    };
    const group = new Group();
    group.add(mk(minor, C.ink700, 0.1), mk(major, C.ink700, 0.2));
    const axes = new BufferGeometry();
    axes.setAttribute("position", new BufferAttribute(new Float32Array([-extent, 0, 0.01, extent, 0, 0.01, 0, -extent, 0.01, 0, extent, 0.01]), 3));
    axes.setAttribute("color", new BufferAttribute(new Float32Array([0.88, 0.35, 0.3, 0.88, 0.35, 0.3, 0.3, 0.62, 0.38, 0.3, 0.62, 0.38]), 3));
    group.add(new LineSegments(axes, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7 })));
    group.userData.grid = true;
    return group;
  }

  syncDraft(s) {
    for (const child of [...this.draftGroup.children]) {
      this.draftGroup.remove(child);
      this.release(child);
    }
    const frame = this.sketchFrame(s);
    const d = s.draft;
    if (!frame || !d) return;
    this.draftGroup.matrixAutoUpdate = false;
    this.draftGroup.matrix.fromArray(frameMatrix(frame));
    const e = d.points.length && d.cursor ? draftEntity(d, constrained(d), { sides: s.polygonSides }) : null;
    const pl = e && entityPolyline({ ...e, id: "draft" });
    if (pl) {
      const g = new LineSegmentsGeometry();
      g.setPositions(segmentsOf([{ ...pl, z: 0.08 }]));
      const line = new LineSegments2(g, this.track(lineMaterial(C.flame, 2.5, { depthTest: false, transparent: true })));
      line.renderOrder = 7;
      this.draftGroup.add(line);
    }
    if (d.points.length) {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(d.points.flatMap((p) => [p[0], p[1], 0.08])), 3));
      const pts = new Points(g, new PointsMaterial({ color: C.flame, size: 7, sizeAttenuation: false, depthTest: false }));
      pts.renderOrder = 8;
      this.draftGroup.add(pts);
    }
    this.draftGroup.updateMatrixWorld(true);
  }

  // --- base planes, for picking one to sketch on ---------------------------------------

  syncPlanes(s) {
    const show = s.tool === "plane";
    this.planesGroup.visible = show;
    if (!show) return;
    if (this.planesGroup.children.length) return;
    const size = 110;
    const mat = new MeshBasicMaterial({ color: C.sky, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
    this.planeCorner = {};
    for (const [key, f] of Object.entries(BASE_PLANES)) {
      const mesh = new Mesh(new PlaneGeometry(size, size), mat.clone());
      mesh.matrixAutoUpdate = false;
      const fr = { ...f, o: key === "XY" ? [0, 0, 0.1] : f.o };
      const centre = key === "XY" ? [0, 0, 0] : [0, size / 2];
      const o = toWorld(fr, [centre[0], centre[1]]);
      mesh.matrix.fromArray(frameMatrix({ ...fr, o }));
      mesh.userData.base = key;
      const edge = new LineSegments(
        new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, -1, 0, 1, 1, 0, 1, 1, 0, -1, 1, 0, -1, 1, 0, -1, -1, 0].map((v, i) => (i % 3 === 2 ? 0 : (v * size) / 2))), 3)),
        new LineBasicMaterial({ color: C.sky, transparent: true, opacity: 0.8 }),
      );
      mesh.add(edge);
      this.planesGroup.add(mesh);
      this.planeCorner[key] = toWorld({ ...fr, o }, [-size / 2 + 4, size / 2 - 4]);
    }
    this.planesGroup.updateMatrixWorld(true);
  }

  // --- the move gizmo --------------------------------------------------------------------

  syncGizmo(s) {
    const sel = s.selection;
    const b = s.tool === "move" && sel?.kind === "body" ? liveBodies(s.built).find((x) => x.id === sel.id) : null;
    if (!b || s.hidden[b.id]) {
      if (this.gizmo.object) this.gizmo.detach();
      this.gizmoBody = null;
      return;
    }
    if (this.gizmoDrag) return;
    this.proxy.position.set(...[0, 1, 2].map((i) => (b.bbox.min[i] + b.bbox.max[i]) / 2));
    this.proxy.quaternion.identity();
    this.proxy.updateMatrixWorld();
    this.gizmo.setMode(s.gizmo === "rotate" ? "rotate" : "translate");
    this.gizmo.attach(this.proxy);
    this.gizmoBody = b.id;
  }

  startGizmo() {
    this.gizmoDrag = { body: this.gizmoBody, start: this.proxy.position.clone(), q: this.proxy.quaternion.clone() };
  }

  gizmoPreview() {
    const drag = this.gizmoDrag;
    if (!drag || !this.bodies.has(drag.body)) return;
    // The part dragged and the parts that go along with it (its letters, inlays).
    drag.along ??= this.editor.companions?.(drag.body) ?? [];
    for (const id of [drag.body, ...drag.along]) {
      const entry = this.bodies.get(id);
      if (!entry) continue;
      if (this.gizmo.mode === "rotate") {
        const q = this.proxy.quaternion.clone();
        entry.holder.quaternion.copy(q);
        entry.holder.position.copy(drag.start).sub(drag.start.clone().applyQuaternion(q));
      } else {
        entry.holder.position.copy(this.proxy.position).sub(drag.start);
      }
      entry.holder.updateMatrixWorld();
    }
    this.requestRender();
  }

  endGizmo() {
    const drag = this.gizmoDrag;
    this.gizmoDrag = null;
    if (!drag) return;
    if (this.gizmo.mode === "rotate") {
      const e = new Euler().setFromQuaternion(this.proxy.quaternion, "ZYX");
      const deg = [e.x, e.y, e.z].map((r) => Math.round((r * 180) / Math.PI * 10) / 10);
      if (deg.some((v) => v)) this.editor.rotateBody(drag.body, deg);
      else this.syncGizmo(this.editor.get());
    } else {
      const d = this.proxy.position.clone().sub(drag.start);
      if (d.lengthSq() > 1e-8) this.editor.moveBody(drag.body, d.toArray());
      else this.syncGizmo(this.editor.get());
    }
  }

  // --- the extrude arrow ---------------------------------------------------------------------

  // Where the arrow stands for the extrude being pulled: { origin, dir, distance, symmetric } or null.
  arrowState(s = this.editor.get()) {
    if (!s.extrude) return null;
    const f = findFeature(s.doc, s.extrude.id);
    const built = f && s.built?.sketches?.find((k) => k.id === f.sketch);
    if (!built || f.through) return null;
    const regions = pickRegions(built, f.regions).regions;
    if (!regions.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of regions) for (const p of r.outer) {
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    const c = regions.length === 1 && regions[0].holes.length === 0 ? regions[0].point : [(x0 + x1) / 2, (y0 + y1) / 2];
    return { origin: v3(toWorld(built.frame, c)), dir: v3(built.frame.n), distance: Number(f.distance) || 0, symmetric: Boolean(f.symmetric) };
  }

  placeArrow() {
    const a = this.arrowState();
    if (!a) {
      this.arrow.visible = false;
      return;
    }
    const reach = a.symmetric ? a.distance / 2 : a.distance;
    const base = a.origin.clone().addScaledVector(a.dir, reach);
    const pointing = a.dir.clone().multiplyScalar(a.distance < 0 && !a.symmetric ? -1 : 1);
    const scale = this.mmPerPx(base.toArray()) * 34;
    this.arrow.position.copy(base);
    this.arrow.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), pointing);
    this.arrow.scale.setScalar(scale);
    this.arrow.visible = true;
    this.arrow.updateMatrixWorld(true);
    this.arrowTip = base.clone().addScaledVector(pointing, scale * 1.9).toArray();
    this.arrowText = `${Math.round(a.distance * 100) / 100} mm`;
  }

  // --- pointer -------------------------------------------------------------------------------

  rayAt(x, y) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray;
  }

  // The body face under the pointer: { body, faceId, face, point, distance } or null.
  pickBody() {
    const meshes = [...this.bodies.values()].filter((e) => e.holder.visible).map((e) => e.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    const h = hits[0];
    if (!h) return null;
    const entry = this.bodies.get(h.object.userData.body);
    const faceId = entry.data.triFace[h.faceIndex];
    return { body: entry.id, faceId, face: entry.faces.get(faceId) ?? null, point: h.point.toArray(), distance: h.distance };
  }

  pickRegion({ onlySketch = null } = {}) {
    const meshes = (this.regionMeshes ?? []).filter((m) => !onlySketch || m.userData.sketch === onlySketch);
    const hit = this.raycaster.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    // Of nested regions the smallest: look them up on the sketch.
    const s = this.editor.get();
    const built = s.built?.sketches?.find((k) => k.id === hit.object.userData.sketch);
    const local = built && rayToFrame(built.frame, this.raycaster.ray.origin.toArray(), this.raycaster.ray.direction.toArray());
    const r = local && regionAt(built, local);
    return { sketch: hit.object.userData.sketch, key: r?.key ?? hit.object.userData.key, distance: hit.distance };
  }

  pickPlane() {
    const hit = this.raycaster.intersectObjects(this.planesGroup.children, false)[0];
    return hit ? { base: hit.object.userData.base, distance: hit.distance } : null;
  }

  // Where the pointer meets the bed's plane (z = 0), or null.
  pickBed() {
    const ray = this.raycaster.ray;
    if (Math.abs(ray.direction.z) < 1e-6) return null;
    const t = -ray.origin.z / ray.direction.z;
    if (t <= 0) return null;
    return ray.origin.clone().addScaledVector(ray.direction, t).toArray();
  }

  hitsArrow() {
    if (!this.arrow.visible) return false;
    return this.raycaster.intersectObject(this.arrow, true).length > 0;
  }

  onPointerDown(e) {
    this.renderer.domElement.focus?.();
    this.down = { x: e.clientX, y: e.clientY, button: e.button, moved: false, touch: e.pointerType === "touch", gizmo: Boolean(this.gizmo.axis) || this.gizmo.dragging };
    if (e.button !== 0 || this.down.gizmo) return;
    this.rayAt(e.clientX, e.clientY);
    const s = this.editor.get();
    if (s.sketch && s.tool === "pointer") {
      this.pointer = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", shift: e.shiftKey };
      const hit = this.sketchHit(s);
      const entity = hit?.id && findFeature(s.doc, s.sketch.id)?.entities.find((k) => k.id === hit.id);
      if (entity) {
        this.sketchDrag = { ref: hit.ref, point: hit.point, entity, start: hit.local, key: `${hit.ref}:${performance.now()}`, pointerId: e.pointerId };
        this.controls.enabled = false;
        this.renderer.domElement.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }
    if (this.hitsArrow()) {
      const a = this.arrowState();
      const t = this.axisParam(a);
      if (t === null) return;
      this.dragArrow = { a, t0: t, d0: a.distance, pointerId: e.pointerId };
      this.controls.enabled = false;
      this.renderer.domElement.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  }

  // How far along the arrow's line the pointer's ray passes closest.
  axisParam(a) {
    const ray = this.raycaster.ray;
    const w0 = a.origin.clone().sub(ray.origin);
    const b = a.dir.dot(ray.direction);
    const d = a.dir.dot(w0), e = ray.direction.dot(w0);
    const denom = 1 - b * b;
    if (Math.abs(denom) < 1e-6) return null;
    return (b * e - d) / denom;
  }

  onPointerMove(e) {
    if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > CLICK_SLOP) this.down.moved = true;
    if (this.sketchDrag) {
      if (!this.down?.moved) return;
      if (!this.dragQueued) {
        this.dragQueued = true;
        const at = { clientX: e.clientX, clientY: e.clientY };
        this.dragAt = at;
        requestAnimationFrame(() => {
          this.dragQueued = false;
          if (this.sketchDrag) this.sketchDragTo(this.dragAt);
        });
      } else this.dragAt = { clientX: e.clientX, clientY: e.clientY };
      return;
    }
    if (this.dragArrow) {
      this.rayAt(e.clientX, e.clientY);
      const { a, t0, d0 } = this.dragArrow;
      const t = this.axisParam(a);
      if (t === null) return;
      let d = d0 + (t - t0) * (a.symmetric ? 2 : 1);
      d = Math.round(d * 2) / 2;
      if (Math.abs(d) < 0.5) d = d < 0 ? -0.5 : 0.5;
      if (d !== this.dragArrow.last) {
        this.dragArrow.last = d;
        this.editor.setExtrude({ distance: d });
      }
      return;
    }
    this.pointer = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", shift: e.shiftKey };
    if (this.down?.moved && !this.inSketchTool()) return;
    if (!this.hoverQueued) {
      this.hoverQueued = true;
      requestAnimationFrame(() => {
        this.hoverQueued = false;
        this.hover();
      });
    }
  }

  onPointerUp(e) {
    if (this.sketchDrag) {
      const d = this.sketchDrag;
      this.sketchDrag = null;
      this.controls.enabled = true;
      this.renderer.domElement.releasePointerCapture?.(d.pointerId);
      if (this.down?.moved) {
        this.down = null;
        return;
      }
    }
    if (this.dragArrow) {
      this.renderer.domElement.releasePointerCapture?.(this.dragArrow.pointerId);
      this.dragArrow = null;
      this.controls.enabled = true;
      this.down = null;
      return;
    }
    const down = this.down;
    this.down = null;
    if (!down || down.moved || down.button !== 0 || down.gizmo || this.gizmo.dragging) return;
    this.pointer = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", shift: e.shiftKey };
    this.click(e);
    // Two taps in the same place: a double-click (no dblclick comes from a touch now).
    if (e.pointerType === "touch") {
      const now = performance.now();
      const last = this.lastTap;
      this.lastTap = { x: e.clientX, y: e.clientY, at: now };
      if (last && now - last.at < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24) {
        this.lastTap = null;
        this.onDblClick();
      }
    }
  }

  onDblClick() {
    const s = this.editor.get();
    if (s.tool === "line" && s.draft) this.editor.set({ draft: newDraft("line") });
  }

  onLeave() {
    if (this.sketchDrag) {
      this.sketchDrag = null;
      this.controls.enabled = true;
    }
    this.pointer = null;
    this.setHover(null);
    this.setEdgeHover(null);
    this.marker.visible = false;
    this.snap = null;
    const s = this.editor.get();
    if (s.draft && !s.draft.points.length) this.editor.set({ draft: null });
    this.requestRender();
  }

  inSketchTool(s = this.editor.get()) {
    return Boolean(s.sketch) && SKETCH_TOOLS.includes(s.tool);
  }

  // --- hover -----------------------------------------------------------------------------------

  hover() {
    if (!this.pointer) return;
    const s = this.editor.get();
    this.rayAt(this.pointer.x, this.pointer.y);
    if (this.inSketchTool(s)) {
      this.setHover(null);
      this.trackCursor(s);
      return;
    }
    this.snap = null;
    if (s.tool === "pointer") {
      this.setHover(null);
      if (s.sketch) this.renderer.domElement.style.cursor = this.sketchHit(s) ? "move" : "";
      this.requestRender();
      return;
    }
    if (s.tool === "plane") {
      const plane = this.pickPlane();
      const body = this.pickBody();
      const onFace = facePicked(body);
      for (const m of this.planesGroup.children) m.material.opacity = !onFace && m.userData.base === plane?.base ? 0.32 : 0.16;
      this.setHover(onFace ? body : null);
      this.requestRender();
      return;
    }
    if (s.tool === "fillet") {
      this.setHover(null);
      const edge = this.pickEdge();
      this.setEdgeHover(edge);
      this.renderer.domElement.style.cursor = edge ? "pointer" : "";
      return;
    }
    if (s.tool === "place") {
      const body = this.pickBody();
      const ok = body ? body.face?.planar : this.editor.placingNew();
      const point = body ? body.point : this.pickBed();
      this.setHover(body && body.face?.planar ? body : null);
      if (point && ok) {
        const n = body ? body.face.n : [0, 0, 1];
        this.marker.position.set(...point);
        this.marker.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), v3(n));
        this.marker.scale.setScalar(this.mmPerPx(point) * 4);
        this.marker.visible = true;
      } else this.marker.visible = false;
      this.renderer.domElement.style.cursor = point && ok ? "crosshair" : "not-allowed";
      this.requestRender();
      return;
    }
    this.renderer.domElement.style.cursor = "";
    // Select and move: regions of the extrude being pulled first, then faces.
    if (s.extrude) {
      const f = findFeature(s.doc, s.extrude.id);
      const r = this.pickRegion({ onlySketch: f?.sketch });
      this.highlightRegion(r);
      if (r) {
        this.setHover(null);
        return;
      }
    }
    if (this.hitsArrow()) {
      this.renderer.domElement.style.cursor = "grab";
      this.setHover(null);
      return;
    }
    const body = this.pickBody();
    const region = s.extrude ? null : this.pickRegion();
    if (region && (!body || region.distance <= body.distance + 0.5)) {
      this.highlightRegion(region);
      this.setHover(null);
    } else {
      this.highlightRegion(null);
      this.setHover(body && s.tool !== "move" ? body : null);
    }
    this.renderer.domElement.style.cursor = body || region ? "pointer" : "";
  }

  highlightRegion(r) {
    const key = r ? `${r.sketch}:${r.key}` : null;
    if (key === this.hoverRegionKey) return;
    this.hoverRegionKey = key;
    for (const m of this.regionMeshes ?? []) {
      const on = r && m.userData.sketch === r.sketch && m.userData.key === r.key;
      const base = m.userData.base;
      m.material = on ? (base === this.regionMats.onTop || base === this.regionMats.onTopOff ? this.regionMats.onTopHover : this.regionMats.hover) : base;
    }
    this.requestRender();
  }

  // In a drawing tool: the pointer on the sketch's plane, snapped, into the draft.
  trackCursor(s) {
    const frame = this.sketchFrame(s);
    if (!frame) return;
    const ray = this.raycaster.ray;
    const local = rayToFrame(frame, ray.origin.toArray(), ray.direction.toArray());
    if (!local) return;
    const f = findFeature(s.doc, s.sketch.id);
    const draft = s.draft?.kind === s.tool ? s.draft : newDraft(s.tool);
    const reachPx = this.pointer?.touch ? SNAP_PX_TOUCH : SNAP_PX;
    const reach = this.mmPerPx(toWorld(frame, local)) * reachPx;
    const shapes = snapShapes(f?.entities ?? []);
    // The sketch's origin is a point to snap to as well.
    shapes.spots.push({ name: "Origin", kind: "end", at: [0, 0] });
    if (draft.start && draft.points.length) shapes.spots.push({ name: "Start", kind: "end", at: draft.start });
    const last = draft.points[draft.points.length - 1] ?? null;
    let snap = nearestSnap(candidatesFor(shapes), local, reach, { from: last, grid: s.grid });
    let at = snap ? snap.at : local;
    if ((!snap || snap.kind === "grid") && last && (draft.kind === "line" || (draft.kind === "arc" && draft.points.length === 1))) {
      const axis = inferAxis(last, local);
      if (axis) {
        // Level or plumb, still on the grid along it.
        const g = s.grid || 0;
        const along = axis.kind === "horizontal" ? 0 : 1;
        const v = g ? Math.round(axis.at[along] / g) * g : axis.at[along];
        at = axis.kind === "horizontal" ? [v, last[1]] : [last[0], v];
        snap = { kind: "grid", at, of: axis.kind === "horizontal" ? "Level" : "Plumb", ref: null, distance: 0 };
        snap.axis = axis.kind;
      }
    }
    this.snap = snap;
    const screen = this.toScreen(toWorld(frame, at));
    this.editor.set({ draft: { ...draft, cursor: at, snap: snap ? { kind: snap.kind, of: snap.of, axis: snap.axis ?? null } : null, screen, sides: s.polygonSides } });
  }

  // --- clicks ----------------------------------------------------------------------------------

  click(e) {
    const s = this.editor.get();
    this.rayAt(e.clientX, e.clientY);
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (this.inSketchTool(s)) {
      this.trackCursor(s);
      const now = this.editor.get();
      if (!now.draft?.cursor) return;
      const { draft, entity } = clickDraft(now.draft, now.draft.cursor, { sides: s.polygonSides });
      if (entity) this.editor.addEntity(entity);
      this.editor.set({ draft: draft ?? { ...newDraft(s.tool), cursor: now.draft.cursor } });
      return;
    }
    // On a touch screen a tap adds to what's picked (there's no shift key); a tap on nothing clears it.
    if (s.sketch && s.tool === "pointer") return this.pickEntity(s, add || e.pointerType === "touch");
    if (s.tool === "plane") {
      const plane = this.pickPlane();
      const body = this.pickBody();
      if (facePicked(body)) {
        const face = body.face;
        const o = face.centroid;
        const frame = frameFrom(o, face.n);
        this.editor.startSketchOn({ o: frame.o, n: frame.n, x: frame.x, ...(face.feature ? { ref: { feature: face.feature, key: face.key } } : {}) }, { target: body.body });
      } else if (plane) {
        this.editor.startSketchOn({ base: plane.base });
      } else if (body) {
        this.editor.toast("That face is curved: pick a flat face or a plane.");
      }
      return;
    }
    if (s.tool === "fillet") {
      const edge = this.pickEdge();
      if (!edge) {
        if (this.pickBody()) return this.editor.toast("Click an edge: the line where two faces meet.");
        return this.editor.set({ edging: null, selection: null });
      }
      const F = edge.entry.data.edgeFaces;
      const face = (id) => {
        const f = edge.entry.faces.get(id);
        return f ? { feature: f.feature, key: f.key } : null;
      };
      this.editor.pickEdge({ body: edge.entry.id, a: face(F[2 * edge.i]), b: face(F[2 * edge.i + 1]), at: edge.point });
      return;
    }
    if (s.tool === "place") {
      const body = this.pickBody();
      if (body) {
        if (!body.face?.planar) return this.editor.toast("Pick a flat face: a round one can't take it.");
        return this.editor.placeAt({ point: this.snapOnFace(body), face: body.face, body: body.body });
      }
      const point = this.pickBed();
      if (point) this.editor.placeAt({ point: point.map((v, i) => (i < 2 ? Math.round(v * 2) / 2 : 0)), face: null, body: null });
      return;
    }
    if (s.extrude) {
      const f = findFeature(s.doc, s.extrude.id);
      const r = this.pickRegion({ onlySketch: f?.sketch });
      if (r) return this.editor.toggleRegion(r.key);
      this.editor.finishExtrude();
      return;
    }
    const body = this.pickBody();
    const region = this.pickRegion();
    if (region && (!body || region.distance <= body.distance + 0.5)) {
      const sel = s.selection;
      if (add && sel?.kind === "regions" && sel.sketch === region.sketch) {
        const keys = sel.keys.includes(region.key) ? sel.keys.filter((k) => k !== region.key) : [...sel.keys, region.key];
        this.editor.select(keys.length ? { kind: "regions", sketch: region.sketch, keys } : null);
      } else this.editor.select({ kind: "regions", sketch: region.sketch, keys: [region.key] });
      return;
    }
    if (body) {
      this.editor.pickBody(body.body, body.face, { add });
      return;
    }
    if (s.tool !== "move") this.editor.select(null);
  }

  // A point on a flat face, put on a half-millimetre grid along it where the
  // face lines up with the bed's axes, or on its middle when close.
  snapOnFace(hit) {
    const p = hit.point.slice();
    const n = hit.face.n;
    const c = hit.face.centroid;
    const reach = this.mmPerPx(p) * 14;
    if (Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < reach) return c.slice();
    for (let i = 0; i < 3; i++) if (Math.abs(n[i]) < 1e-6) p[i] = Math.round(p[i] * 2) / 2;
    // Back onto the plane.
    const d = hit.face.d;
    const off = n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d;
    return p.map((v, i) => v - n[i] * off);
  }

  // What's under the pointer in the open sketch: a point (an end, a
  // corner, a centre, the origin) before a curve. { ref, id, local } or null.
  sketchHit(s) {
    const frame = this.sketchFrame(s);
    if (!frame) return null;
    const ray = this.raycaster.ray;
    const local = rayToFrame(frame, ray.origin.toArray(), ray.direction.toArray());
    if (!local) return null;
    const f = findFeature(s.doc, s.sketch.id);
    const reach = this.mmPerPx(toWorld(frame, local)) * (this.pointer?.touch ? SNAP_PX_TOUCH : SNAP_PX);
    let best = null;
    const consider = (ref, id, d, point) => {
      // Points win over curves a little further off, so an end is easy to grab.
      const score = point ? d * 0.6 : d;
      if (d <= reach && (!best || score < best.score)) best = { ref, id, score, point };
    };
    consider("o", null, Math.hypot(local[0], local[1]), true);
    for (const e of f?.entities ?? []) {
      const g = geometryOf(e);
      for (const part of GRAB_POINTS[e.kind] ?? []) {
        const p = g.points[part];
        if (p) consider(`${e.id}:${part}`, e.id, Math.hypot(p[0] - local[0], p[1] - local[1]), true);
      }
      for (const [name, cv] of Object.entries(g.curves)) {
        const ref = name ? `${e.id}:${name}` : e.id;
        if (cv.r !== undefined && e.kind === "circle") consider(ref, e.id, Math.abs(Math.hypot(local[0] - cv.c[0], local[1] - cv.c[1]) - cv.r), false);
        else if (cv.r === undefined) {
          const foot = footOf(cv.p, cv.q, local);
          const t = Math.max(0, Math.min(1, foot.t));
          consider(ref, e.id, Math.hypot(cv.p[0] + (cv.q[0] - cv.p[0]) * t - local[0], cv.p[1] + (cv.q[1] - cv.p[1]) * t - local[1]), false);
        }
      }
      // An arc: along its drawn points.
      if (e.kind === "arc") {
        const pl = entityPolyline(e);
        for (let i = 0; pl && i < pl.points.length - 1; i++) {
          const a = pl.points[i], b = pl.points[i + 1];
          const foot = footOf(a, b, local);
          const t = Math.max(0, Math.min(1, foot.t));
          consider(e.id, e.id, Math.hypot(a[0] + (b[0] - a[0]) * t - local[0], a[1] + (b[1] - a[1]) * t - local[1]), false);
        }
      }
    }
    return best ? { ...best, local } : null;
  }

  // A click with the pointer in a sketch: pick a point or a curve (shift or
  // ctrl adds to the pick, for a constraint between them).
  pickEntity(s, add) {
    const hit = this.sketchHit(s);
    const sel = s.selection?.kind === "entities" && s.selection.sketch === s.sketch.id ? s.selection : null;
    if (!hit) return this.editor.select(null);
    const refs = sel?.refs ?? sel?.ids ?? [];
    const next = add ? (refs.includes(hit.ref) ? refs.filter((r) => r !== hit.ref) : [...refs, hit.ref]) : [hit.ref];
    const ids = [...new Set(next.map((r) => parseRef(r).id).filter((id) => !["o", "x", "y"].includes(id)))];
    this.editor.select(next.length ? { kind: "entities", sketch: s.sketch.id, ids, refs: next } : null);
  }

  // Dragging in a sketch: a point goes where the pointer goes, a line or a
  // shape moves along with it, a circle's rim sets its size, and the
  // constraints keep what they hold.
  sketchDragTo(e) {
    const s = this.editor.get();
    const d = this.sketchDrag;
    const frame = this.sketchFrame(s);
    if (!d || !frame) return;
    this.rayAt(e.clientX, e.clientY);
    const ray = this.raycaster.ray;
    const local = rayToFrame(frame, ray.origin.toArray(), ray.direction.toArray());
    if (!local) return;
    const g = s.grid || 0;
    const snap = (v) => (g ? Math.round(v / g) * g : v);
    let drag;
    if (d.point) drag = { ref: d.ref, to: [snap(local[0]), snap(local[1])] };
    else if (d.entity.kind === "circle" && d.ref === d.entity.id) drag = { ref: d.ref, to: local };
    else {
      const delta = [snap(local[0] - d.start[0]), snap(local[1] - d.start[1])];
      drag = { id: d.entity.id, to: moveEntity(d.entity, delta) };
    }
    if (this.editor.dragSketch(drag, d.key)) d.moved = true;
  }
  // --- the camera ---------------------------------------------------------------------------

  moveCamera(position, target, ms = 380) {
    this.tween = { from: this.camera.position.clone(), to: position, fromTarget: this.controls.target.clone(), toTarget: target, start: performance.now(), ms };
    this.requestRender();
  }

  // Looks along `dir` (from the target toward the camera); `face` marks the cube's face.
  viewFrom(dir, face = null) {
    const target = this.controls.target.clone();
    const dist = this.camera.position.distanceTo(target);
    const d = dir.clone();
    // Straight down or up: lean a hair toward the front so the screen's up is +Y.
    if (Math.abs(d.z) > 0.999) d.set(0, -0.0015, Math.sign(d.z)).normalize();
    this.square = face;
    this.moveCamera(target.clone().addScaledVector(d, dist), target);
    this.squareSince = performance.now();
  }

  // The panel along the bottom (px), so fits frame what's above it.
  setInset(px) {
    this.inset = Math.max(0, Math.min(this.size.y * 0.7, px || 0));
  }

  // Fits what's visible (or the bed) in the view, from `dir`, in the part of
  // the view no panel covers.
  fit(dir = null, animate = true) {
    const s = this.editor.get();
    const live = liveBodies(s.built).filter((b) => !s.hidden[b.id]);
    let min, max;
    if (live.length) {
      min = [0, 1, 2].map((i) => Math.min(...live.map((b) => b.bbox.min[i])));
      max = [0, 1, 2].map((i) => Math.max(...live.map((b) => b.bbox.max[i])));
    } else {
      min = [-60, -60, 0];
      max = [60, 60, 40];
    }
    const centre = v3(min).add(v3(max)).multiplyScalar(0.5);
    const radius = Math.max(15, v3(max).sub(v3(min)).length() / 2);
    const fov = (this.camera.fov * Math.PI) / 180;
    const h = this.size.y, usable = Math.max(80, h - this.inset);
    // The angles the free band of the view takes, up and down and across.
    const half = Math.atan((Math.tan(fov / 2) * usable) / h);
    const across = Math.atan((Math.tan(fov / 2) * this.size.x) / h);
    const dist = (radius / Math.sin(Math.min(half, across))) * 1.08;
    const d = (dir ?? this.camera.position.clone().sub(this.controls.target).normalize()).clone();
    // Lower the target by half the covered band, so the parts sit in the middle of what shows.
    const forward = d.clone().negate();
    let right = new Vector3().crossVectors(forward, new Vector3(0, 0, 1));
    if (right.lengthSq() < 1e-8) right = new Vector3(1, 0, 0);
    right.normalize();
    const up = new Vector3().crossVectors(right, forward).normalize();
    const shift = ((this.inset / 2) * 2 * dist * Math.tan(fov / 2)) / h;
    const target = centre.clone().addScaledVector(up, -shift);
    this.square = null;
    const pos = target.clone().addScaledVector(d, dist);
    if (animate) this.moveCamera(pos, target);
    else {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.camera.lookAt(target);
      this.controls.update();
      this.requestRender();
    }
  }

  // After a part of its own appears: if it's not all in view, fit them all.
  ensureVisible(ids) {
    const s = this.editor.get();
    const bodies = liveBodies(s.built).filter((b) => ids.includes(b.id) && !s.hidden[b.id]);
    if (!bodies.length) return;
    const margin = 12;
    const bottom = this.size.y - this.inset - margin;
    for (const b of bodies) {
      for (let k = 0; k < 8; k++) {
        const p = [k & 1 ? b.bbox.max[0] : b.bbox.min[0], k & 2 ? b.bbox.max[1] : b.bbox.min[1], k & 4 ? b.bbox.max[2] : b.bbox.min[2]];
        const at = this.toScreen(p);
        if (!at || at[0] < margin || at[0] > this.size.x - margin || at[1] < margin || at[1] > bottom) {
          this.fit();
          return;
        }
      }
    }
  }

  home(animate = true) {
    this.fit(HOME_DIR.clone(), animate);
  }

  // A small square picture of the parts from the home angle, without the
  // tools drawn over them: the design's card on the account page. A JPEG
  // data URL, or null when there's nothing to show or the GPU says no.
  thumbnail(px = 256) {
    const live = liveBodies(this.editor.get().built);
    if (!live.length || !this.size.x || !this.size.y) return null;
    const min = [0, 1, 2].map((i) => Math.min(...live.map((b) => b.bbox.min[i])));
    const max = [0, 1, 2].map((i) => Math.max(...live.map((b) => b.bbox.max[i])));
    const centre = v3(min).add(v3(max)).multiplyScalar(0.5);
    const radius = Math.max(10, v3(max).sub(v3(min)).length() / 2);
    const cam = this.camera.clone();
    const fov = (cam.fov * Math.PI) / 180;
    const across = Math.atan(Math.tan(fov / 2) * Math.min(1, this.size.x / this.size.y));
    cam.position.copy(centre).addScaledVector(HOME_DIR, (radius / Math.sin(across)) * 1.2);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    const over = [this.arrow, this.marker, this.hoverMesh, this.gizmo.getHelper(), this.sketchGroup, this.draftGroup, this.planesGroup, this.selFaceMesh].filter(Boolean);
    const shown = over.map((o) => o.visible);
    over.forEach((o) => (o.visible = false));
    try {
      this.renderer.render(this.scene, cam);
      const src = this.renderer.domElement;
      const side = Math.min(src.width, src.height);
      const out = document.createElement("canvas");
      out.width = out.height = px;
      const g = out.getContext("2d");
      g.fillStyle = "#f5f2ec";
      g.fillRect(0, 0, px, px);
      g.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, px, px);
      return out.toDataURL("image/jpeg", 0.82);
    } catch {
      return null;
    } finally {
      over.forEach((o, i) => (o.visible = shown[i]));
      this.render();
    }
  }

  // A new sketch or one opened again: look square at its plane. A design
  // opened or started: the home view, again once it's built.
  focus(s) {
    const frame = this.sketchFrame(s);
    if (!frame) {
      this.homeWhenBuilt = true;
      this.home();
      return;
    }
    const f = findFeature(s.doc, s.sketch.id);
    let target = v3(frame.o);
    const pts = (f?.entities ?? []).flatMap((e) => entityPolyline(e)?.points ?? []);
    if (pts.length) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      target = v3(toWorld(frame, [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]));
    }
    const dist = Math.min(700, Math.max(160, this.camera.position.distanceTo(this.controls.target)));
    const n = v3(frame.n);
    const d = Math.abs(n.z) > 0.999 ? new Vector3(0, -0.0015 * Math.sign(n.z), Math.sign(n.z)).normalize() : n;
    this.square = null;
    this.moveCamera(target.clone().addScaledVector(d, dist), target);
  }

  // Out of a sketch, looking flat at it: tip the view so the extrude shows.
  leaveSketchView() {
    const forward = new Vector3();
    this.camera.getWorldDirection(forward);
    const target = this.controls.target.clone();
    const dist = this.camera.position.distanceTo(target);
    const back = forward.clone().negate();
    if (Math.abs(back.z) > 0.96) {
      const d = new Vector3(0.45, -0.75, Math.sign(back.z) * 0.7).normalize();
      this.moveCamera(target.clone().addScaledVector(d, dist), target, 450);
    } else if (Math.abs(back.z) < 0.15) {
      const side = new Vector3(back.x, back.y, 0).normalize();
      const turned = side.clone().applyAxisAngle(new Vector3(0, 0, 1), Math.PI / 7);
      const d = turned.multiplyScalar(0.8).add(new Vector3(0, 0, 0.6)).normalize();
      this.moveCamera(target.clone().addScaledVector(d, dist), target, 450);
    }
  }

  // A picture of the view, for the quote's preview.
  snapshot() {
    this.render();
    return this.renderer.domElement.toDataURL("image/png");
  }
}
