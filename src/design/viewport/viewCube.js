// The view cube (top right of the view), from World Drive's editor
// (src/view-cube.js and view-cube-design.js), as AutoCAD's ViewCube: a cube
// that turns with the view, its faces named TOP, FRONT, RIGHT, BACK, LEFT and
// BOTTOM. A click on a face looks square at it; on an edge or a corner, a 3D
// view from that way; the house goes back to the 3D view. CSS 3D, so it's
// crisp and a click lands on the cell drawn there.
//
// The cube's terms are the bed's: x right, y to the back, z up. FRONT looks at
// the part from the front (from -Y), as Shapr3D and Fusion have it.

export const FACES = ["top", "front", "right", "back", "left", "bottom"];
export const FACE_NAMES = { top: "Top", bottom: "Bottom", front: "Front", right: "Right", back: "Back", left: "Left" };

// Each face's outward normal, and across and down its label as it reads.
export const CUBE_FACES = {
  top: { normal: [0, 0, 1], across: [1, 0, 0], down: [0, -1, 0] },
  bottom: { normal: [0, 0, -1], across: [-1, 0, 0], down: [0, -1, 0] },
  front: { normal: [0, -1, 0], across: [1, 0, 0], down: [0, 0, -1] },
  back: { normal: [0, 1, 0], across: [-1, 0, 0], down: [0, 0, -1] },
  right: { normal: [1, 0, 0], across: [0, 1, 0], down: [0, 0, -1] },
  left: { normal: [-1, 0, 0], across: [0, -1, 0], down: [0, 0, -1] },
};

// The direction from the middle to the camera for a cell of a face's 3 by 3
// (column and row -1, 0 or 1): the face's normal, or an edge's or corner's.
export function cellDirection(face, column, row) {
  const { normal, across, down } = CUBE_FACES[face];
  return [0, 1, 2].map((i) => normal[i] + column * across[i] + row * down[i]);
}

const SIZE = 54;
const tidy = (v) => (Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(6)));

export function createViewCube(parent, { onView, onHome }) {
  const root = document.createElement("div");
  root.className = "dz-cube";
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "View cube: a face looks square at it, an edge or a corner in 3D from there");
  root.innerHTML = `
    <button type="button" class="dz-cube-home" title="Home view (H)" aria-label="Home view">
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2 8 L8 2.5 L14 8 M4 6.5 V13.5 H12 V6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
    </button>
    <div class="dz-cube-view"><div class="dz-cube-body"></div></div>`;
  const body = root.querySelector(".dz-cube-body");
  const faces = {};
  for (const name of FACES) {
    const { normal: n, across: u, down: v } = CUBE_FACES[name];
    const face = document.createElement("div");
    face.className = `dz-cube-face ${name}`;
    const h = SIZE / 2;
    face.style.transform = `matrix3d(${[...u, 0, ...v, 0, ...n, 0, n[0] * h, n[1] * h, n[2] * h, 1].join(",")})`;
    for (const row of [-1, 0, 1]) for (const column of [-1, 0, 1]) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.tabIndex = -1;
      cell.className = column === 0 && row === 0 ? "cell middle" : column === 0 || row === 0 ? "cell edge" : "cell corner";
      if (column === 0 && row === 0) {
        cell.textContent = name.toUpperCase();
        cell.title = `${FACE_NAMES[name]} view`;
      }
      cell.setAttribute("aria-label", column === 0 && row === 0 ? `${FACE_NAMES[name]} view` : "3D view from here");
      cell.addEventListener("click", (e) => {
        e.stopPropagation();
        onView(cellDirection(name, column, row), column === 0 && row === 0 ? name : null);
      });
      face.append(cell);
    }
    body.append(face);
    faces[name] = face;
  }
  root.querySelector(".dz-cube-home").addEventListener("click", () => onHome());
  parent.append(root);

  let drawn = "";
  return {
    element: root,
    // The camera's forward, up and right (bed terms) turn the cube to match.
    update(forward, up, right, square = null) {
      const key = [...forward, ...up, square].map((v) => (typeof v === "number" ? v.toFixed(4) : v)).join(",");
      if (key === drawn) return;
      drawn = key;
      const m = [0, 1, 2].flatMap((j) => [right[j], -up[j], -forward[j], 0]);
      body.style.transform = `matrix3d(${[...m, 0, 0, 0, 1].map(tidy).join(",")})`;
      for (const name of FACES) {
        const nrm = CUBE_FACES[name].normal;
        faces[name].classList.toggle("away", nrm[0] * forward[0] + nrm[1] * forward[1] + nrm[2] * forward[2] > -0.02);
        faces[name].classList.toggle("current", name === square);
      }
    },
    dispose() {
      root.remove();
    },
  };
}
