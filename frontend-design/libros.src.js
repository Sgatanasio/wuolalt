// The books on entrar.html. libros.js is this file bundled with three.js, so the page also works
// when opened from disk. To rebuild it, from the repo root, with three installed:
//   pnpm exec esbuild frontend-design/libros.src.js --bundle --minify --format=iife --outfile=frontend-design/libros.js
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, ExtrudeGeometry, Group,
  HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShadowMaterial, Shape, SRGBColorSpace, TubeGeometry, Vector3, WebGLRenderer,
} from 'three';

const box = document.getElementById('books');
const BOARD = 0.05;

// Names and colors come from the catalogue and the stylesheet, so they always match the site.
function degree(id) {
  const d = window.CATALOGO.degrees.find((x) => x.id === id);
  const probe = document.createElement('i');
  probe.className = d.color;
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const look = { name: d.name.replace(/^Grado en /, ''), cover: style.getPropertyValue('--cover').trim(), ink: style.getPropertyValue('--ink').trim() };
  probe.remove();
  return look;
}

function canvasTexture(w, h, paint, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/* A book lying flat. x runs along the spine, y is the thickness, and the spine faces +z. */
function book({ id, length, width, thick }, aniso) {
  const { name, cover, ink } = degree(id);
  const g = new Group();
  const cloth = new MeshStandardMaterial({ color: new Color(cover), roughness: 0.78 });
  const add = (geometry, material) => {
    const m = new Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Boards: square at the spine, a small radius at the two outer corners.
  const r = 0.07;
  const s = new Shape();
  s.moveTo(-length / 2, 0);
  s.lineTo(length / 2, 0);
  s.lineTo(length / 2, width - r);
  s.quadraticCurveTo(length / 2, width, length / 2 - r, width);
  s.lineTo(-length / 2 + r, width);
  s.quadraticCurveTo(-length / 2, width, -length / 2, width - r);
  s.closePath();
  const bevel = 0.012;
  const board = new ExtrudeGeometry(s, { depth: BOARD - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3 });
  board.rotateX(-Math.PI / 2);
  add(board, cloth).position.y = bevel;
  add(board, cloth).position.y = thick - BOARD + bevel;

  // Pages, a little smaller than the boards, with fine lines on the three open sides.
  const lines = canvasTexture(64, 256, (c, w, h) => {
    c.fillStyle = '#f6f1e6';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) {
      c.fillStyle = `rgb(90 74 50 / ${0.1 + ((y * 7) % 11) / 70})`;
      c.fillRect(0, y, w, 1.5);
    }
  }, aniso);
  add(new BoxGeometry(length - 0.14, thick - BOARD * 2, width - 0.1), new MeshStandardMaterial({ map: lines, roughness: 0.95 }))
    .position.set(0, thick / 2, -(width - 0.1) / 2);

  // Spine: a shallow arc, extruded along the length.
  const bulge = Math.min(0.1, thick * 0.2);
  const arc = new Shape();
  arc.moveTo(0, 0);
  for (let i = 0; i <= 16; i += 1) arc.lineTo(bulge * Math.sin((Math.PI * i) / 16) ** 0.7, (thick * i) / 16);
  arc.lineTo(-0.04, thick);
  arc.lineTo(-0.04, 0);
  arc.closePath();
  const spine = new ExtrudeGeometry(arc, { depth: length, bevelEnabled: false, curveSegments: 1 });
  spine.rotateY(-Math.PI / 2);
  add(spine, cloth).position.x = length / 2;

  // The name and two bands, printed on a sheet bent over the same arc.
  const label = new PlaneGeometry(length, thick, 1, 32);
  const p = label.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const t = p.getY(i) / thick + 0.5;
    p.setZ(i, bulge * Math.max(0, Math.sin(Math.PI * t)) ** 0.7 + 0.004);
  }
  label.computeVertexNormals();
  const print = canvasTexture(2048, Math.round((2048 * thick) / length), (c, w, h) => {
    c.fillStyle = cover;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.globalAlpha = 0.55;
    for (const x of [0.05, 0.065, 0.935, 0.95]) c.fillRect(w * x, 0, 5, h);
    c.globalAlpha = 1;
    let size = Math.min(150, h * 0.5);
    do { c.font = `500 ${size}px 'Bricolage Grotesque', sans-serif`; size -= 4; } while (c.measureText(name).width > w * 0.78);
    c.textBaseline = 'middle';
    c.fillText(name, w * 0.1, h * 0.53);
  }, aniso);
  const printed = add(label, new MeshStandardMaterial({ map: print, roughness: 0.78 }));
  printed.position.y = thick / 2;
  printed.castShadow = false;
  return g;
}

/* The wire-bound notebook the rest of the site uses, lying flat with the wire at -x. */
function notebook({ id, length, width, thick }, aniso) {
  const { name, cover, ink } = degree(id);
  const g = new Group();
  const add = (geometry, material, x, y, z) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  const paper = new MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.95 });
  const card = new MeshStandardMaterial({ color: new Color(cover), roughness: 0.7 });
  const face = canvasTexture(1024, Math.round((1024 * width) / length), (c, w, h) => {
    c.fillStyle = cover;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.font = "500 150px 'Bricolage Grotesque', sans-serif";
    c.fillText(name, 130, h - 90);
  }, aniso);
  const top = new MeshStandardMaterial({ map: face, roughness: 0.7 });
  add(new BoxGeometry(length, 0.03, width), card, 0, 0.015, 0);
  add(new BoxGeometry(length - 0.03, thick - 0.06, width - 0.03), paper, 0, thick / 2, 0);
  add(new BoxGeometry(length, 0.03, width), [card, card, top, card, card, card], 0, thick - 0.015, 0);
  const wire = new MeshStandardMaterial({ color: '#8d9197', roughness: 0.35, metalness: 0.35 });
  const ring = [];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    ring.push(new Vector3(Math.cos(a) * 0.12, Math.sin(a) * (thick / 2 + 0.05), 0));
  }
  const loop = new TubeGeometry(new CatmullRomCurve3(ring, true), 28, 0.013, 6, true);
  const n = 22;
  for (let i = 0; i < n; i += 1) add(loop, wire, -length / 2 + 0.02, thick / 2, (i / (n - 1) - 0.5) * (width - 0.24));
  return g;
}

function build(aniso) {
  const set = new Group();
  const place = (object, x, y, z, turn = 0) => {
    const holder = new Group();
    holder.position.set(x, y, z);
    holder.rotation.y = turn;
    holder.add(object);
    set.add(holder);
  };

  // The pile
  let y = 0;
  for (const [spec, x, z, turn] of [
    [{ id: 'gii', length: 3.3, width: 2.3, thick: 0.62 }, -1.5, 1.1, 0.02],
    [{ id: 'historia', length: 3.05, width: 2.15, thick: 0.46 }, -1.56, 1.02, -0.06],
    [{ id: 'medicina', length: 3.1, width: 2.1, thick: 0.56 }, -1.46, 1.0, 0.05],
  ]) {
    place(book(spec, aniso), x, y, z, turn);
    y += spec.thick;
  }
  place(notebook({ id: 'fisica', length: 2.3, width: 1.75, thick: 0.17 }, aniso), -1.5, y, -0.06, 0.2);

  // Standing: turned so the name reads upwards, as on Spanish spines
  const stand = (spec, right, lean = 0) => {
    const b = book(spec, aniso);
    b.position.y = spec.length / 2;
    b.rotation.z = Math.PI / 2;
    const pivot = new Group();
    pivot.add(b);
    // Lying, the thickness goes up. Standing, it goes to -x, so the pivot is the left bottom edge.
    b.position.x = spec.thick;
    pivot.rotation.z = lean;
    place(pivot, right, 0, 1.0);
  };
  const a = { id: 'derecho', length: 3.15, width: 2.1, thick: 0.56 };
  const b = { id: 'biologia', length: 2.85, width: 2.1, thick: 0.5 };
  const c = { id: 'traduccion', length: 3.2, width: 2.0, thick: 0.44 };
  const start = 0.42;
  stand(a, start);
  stand(b, start + a.thick + 0.01);
  // The last one leans, so its face touches the top edge of the one before it.
  const lean = 0.17;
  stand(c, start + a.thick + b.thick + 0.02 + b.length * Math.tan(lean), lean);
  return set;
}

async function start() {
  // The names are drawn on canvases, so the font has to be there first.
  await document.fonts.load("500 40px 'Bricolage Grotesque'").catch(() => {});
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    box.hidden = true; // No WebGL: the form works the same without the picture.
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  box.append(renderer.domElement);

  const scene = new Scene();
  const set = build(renderer.capabilities.getMaxAnisotropy());
  set.rotation.y = 0.3; // Shows the covers and the pages, not only the spines.
  scene.add(set);

  const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  scene.add(new HemisphereLight('#ffffff', '#d9d4cc', 2.1));
  const sun = new DirectionalLight('#fff6e8', 2.2);
  sun.position.set(-4, 7, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  scene.add(sun);

  const camera = new PerspectiveCamera(26, 1.25, 0.1, 50);
  camera.position.set(-0.9, 4.1, 11.6);
  camera.lookAt(-0.35, 1.32, 0);

  // Draws only when something changes.
  let queued = false;
  const draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; renderer.render(scene, camera); });
  };
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = box;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  }).observe(box);

  // Drag sideways to look around the books.
  const LIMIT = 0.55;
  let from = null;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => { from = { x: e.clientX, turn: set.rotation.y }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!from) return;
    set.rotation.y = Math.max(-LIMIT, Math.min(LIMIT, from.turn + (e.clientX - from.x) * 0.005));
    draw();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { from = null; });
}

if (box) start();
