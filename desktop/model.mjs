import * as T from "../node_modules/three/build/three.module.js";

// Parts are parented to joints so the paws, keys, ears and tail can move independently.
export function keyboardCat(canvas) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.15, 2.15, 1.8, -1.8, 0.1, 40);
  camera.position.set(2.0, 2.5, 9.5);
  camera.lookAt(0, 1.34, 0);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    // A locked-down graphics driver can lack WebGL. Project the same animated mesh onto a fresh 2D canvas.
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
  }
  if (renderer) {
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  }
  const ctx = renderer ? null : canvas.getContext("2d");
  scene.add(new T.HemisphereLight(0xfff1d9, 0xc4a58d, 2));
  const light = new T.DirectionalLight(0xfff2da, 2.5);
  light.position.set(-4, 6, 5);
  scene.add(light);
  const rim = new T.DirectionalLight(0xc8eaff, 1.25);
  rim.position.set(4, 3, -2);
  scene.add(rim);
  const fur = 0xec8b38,
    cream = 0xffdfae,
    stripe = 0x994c28,
    pink = 0xdb8991;
  const dark = 0x242334,
    mint = 0x79bea9,
    ivory = 0xf8e9c8;
  const materials = new Map(),
    meshes = [],
    globe = new T.SphereGeometry(1, 20, 14);
  function group(parent, x = 0, y = 0, z = 0) {
    const object = new T.Group();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function mesh(parent, geometry, color, x, y, z) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.02 }));
    const part = new T.Mesh(geometry, materials.get(color));
    part.position.set(x, y, z);
    parent.add(part);
    meshes.push(part);
    return part;
  }
  function oval(parent, x, y, z, a, b, c, color) {
    const part = mesh(parent, globe, color, x, y, z);
    part.scale.set(a, b, c);
    return part;
  }
  const blocks = new Map();
  function block(parent, x, y, z, w, h, d, r, color) {
    const key = [w, h, d, r].join("/");
    if (!blocks.has(key)) {
      const s = new T.Shape(),
        a = w / 2 - r,
        b = h / 2 - r;
      s.moveTo(-a, -b - r);
      s.lineTo(a, -b - r);
      s.quadraticCurveTo(a + r, -b - r, a + r, -b);
      s.lineTo(a + r, b);
      s.quadraticCurveTo(a + r, b + r, a, b + r);
      s.lineTo(-a, b + r);
      s.quadraticCurveTo(-a - r, b + r, -a - r, b);
      s.lineTo(-a - r, -b);
      s.quadraticCurveTo(-a - r, -b - r, -a, -b - r);
      const bevel = Math.min(r * 0.42, d * 0.24);
      const geo = new T.ExtrudeGeometry(s, {
        depth: d - 2 * bevel,
        bevelEnabled: true,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
        curveSegments: 3,
      });
      geo.center();
      blocks.set(key, geo);
    }
    return mesh(parent, blocks.get(key), color, x, y, z);
  }
  function tube(parent, points, radius, color) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
    return mesh(parent, new T.TubeGeometry(path, 12, radius, 7, false), color, 0, 0, 0);
  }
  const body = group(scene, 0, 0, -0.1);
  oval(body, 0, 0.85, 0, 0.81, 0.77, 0.63, fur);
  oval(body, 0, 0.78, 0.35, 0.54, 0.56, 0.33, cream);
  const head = group(body, 0, 1.64, 0.03);
  const feet = [],
    ears = [];
  oval(head, 0, 0, 0, 0.96, 0.72, 0.68, fur);
  for (const side of [-1, 1]) {
    oval(head, side * 0.68, -0.12, 0.12, 0.34, 0.29, 0.37, fur);
    for (let j = 0; j < 2; j++) {
      const cheek = oval(head, side * (0.78 + j * 0.02), -0.07 - j * 0.15, 0.43, 0.17, 0.032, 0.065, stripe);
      cheek.rotation.z = side * (0.28 - j * 0.4);
    }
    const ear = group(head, side * 0.62, 0.46, 0.01);
    ears.push(ear);
    ear.rotation.z = -side * 0.2;
    const shape = new T.Shape();
    shape.moveTo(-0.31, 0);
    shape.quadraticCurveTo(-0.29, 0.07, -0.1, 0.53);
    shape.quadraticCurveTo(-0.055, 0.64, 0.02, 0.54);
    shape.lineTo(0.33, 0);
    shape.closePath();
    const outer = mesh(
      ear,
      new T.ExtrudeGeometry(shape, {
        depth: 0.2,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.06,
        bevelSegments: 3,
      }),
      fur,
      0,
      0,
      0,
    );
    const inner = new T.Mesh(outer.geometry, new T.MeshStandardMaterial({ color: pink }));
    inner.position.set(-0.003, 0.08, 0.16);
    inner.scale.set(0.62, 0.68, 0.63);
    ear.add(inner);
    meshes.push(inner);
    oval(head, side * 0.19, -0.23, 0.6, 0.25, 0.17, 0.1, cream);
    for (let j = 0; j < 3; j++)
      oval(head, side * (0.16 + j * 0.057), -0.22 - (j % 2) * 0.05, 0.698, 0.016, 0.016, 0.014, stripe);
    for (let j = 0; j < 2; j++)
      tube(
        head,
        [
          [side * 0.47, -0.21 - j * 0.09, 0.55],
          [side * 0.74, -0.2 - j * 0.12, 0.61],
          [side * 0.99, -0.15 - j * 0.17, 0.6],
        ],
        0.012,
        0x604736,
      );
    const foot = oval(body, side * 0.58, 0.31, 0.28, 0.26, 0.23, 0.31, cream);
    feet.push(foot);
    foot.rotation.z = -side * 0.18;
  }
  for (const i of [-1, 0, 1]) {
    const mark = oval(head, i * 0.18, 0.5, 0.45, 0.055, 0.17, 0.046, stripe);
    mark.rotation.x = -0.6;
    mark.rotation.z = i * -0.2;
  }
  oval(head, 0, -0.143, 0.717, 0.105, 0.063, 0.053, 0x784540);
  tube(
    head,
    [
      [0, -0.18, 0.7],
      [0, -0.265, 0.7],
      [-0.071, -0.29, 0.68],
    ],
    0.014,
    0x714737,
  );
  tube(
    head,
    [
      [0, -0.265, 0.7],
      [0.04, -0.287, 0.69],
      [0.08, -0.28, 0.68],
    ],
    0.013,
    0x714737,
  );
  const glasses = group(head, 0, 0.115, 0.613);
  for (const side of [-1, 1]) {
    const lens = group(glasses, side * 0.375, 0, -0.03);
    lens.rotation.y = side * 0.26;
    lens.rotation.z = side * 0.06;
    block(lens, 0, 0, 0, 0.65, 0.36, 0.11, 0.12, dark);
    block(lens, 0, 0, 0.058, 0.54, 0.254, 0.036, 0.085, 0x344754);
    const shine = block(lens, -0.09, 0.044, 0.085, 0.16, 0.025, 0.022, 0.009, 0x9dc6c6);
    shine.rotation.z = 0.69;
    tube(
      glasses,
      [
        [side * 0.64, 0.06, -0.01],
        [side * 0.86, 0.09, -0.19],
        [side * 0.88, 0.03, -0.47],
      ],
      0.047,
      dark,
    );
  }
  tube(
    glasses,
    [
      [-0.1, 0.055, 0.018],
      [0, 0.095, 0.047],
      [0.1, 0.055, 0.018],
    ],
    0.042,
    dark,
  );
  const tail = group(body, 0.58, 0.49, -0.19);
  const points = [
    [0, 0, 0],
    [0.28, 0.03, -0.12],
    [0.52, 0.16, -0.18],
    [0.68, 0.38, -0.18],
    [0.74, 0.63, -0.14],
    [0.68, 0.83, -0.11],
    [0.57, 0.92, -0.08],
  ];
  const tailPath = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  for (let i = 0; i <= 13; i++) {
    const p = tailPath.getPoint(i / 13),
      size = 0.18 - i * 0.003;
    oval(tail, p.x, p.y, p.z, size, size, size, [4, 5, 9, 10].includes(i) ? stripe : i === 13 ? cream : fur);
  }
  const keyboard = group(scene, 0, 0.21, 0.88);
  keyboard.rotation.x = 0.11;
  block(keyboard, 0, -0.038, 0, 2.03, 0.18, 0.86, 0.085, 0x41756c);
  block(keyboard, 0, 0.048, 0, 2.01, 0.15, 0.82, 0.075, mint);
  const keys = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 9; col++) {
      if (row === 2 && col > 2 && col < 6) continue;
      const space = row === 2 && col === 2;
      const key = block(
        keyboard,
        space ? -0.11 : (col - 4) * 0.205,
        0.16,
        (row - 1) * 0.229,
        space ? 0.77 : 0.157,
        0.075,
        0.158,
        0.025,
        col === 0 && row === 0 ? 0xea9274 : col === 8 && row === 2 ? 0xc6a8c9 : ivory,
      );
      keys.push(key);
    }
  const arms = [-1, 1].map((side) => {
    const arm = group(body, side * 0.54, 1.02, 0.36);
    arm.rotation.z = side * 0.12;
    const sleeve = oval(arm, side * 0.015, -0.18, 0.17, 0.175, 0.28, 0.18, fur);
    sleeve.rotation.x = -0.72;
    oval(arm, side * 0.013, -0.33, 0.4, 0.204, 0.143, 0.209, cream);
    for (const i of [-1, 0, 1]) oval(arm, side * 0.014 + i * 0.077, -0.35, 0.545, 0.055, 0.064, 0.055, ivory);
    return arm;
  });
  const heartShape = new T.Shape();
  heartShape.moveTo(0, 0);
  heartShape.bezierCurveTo(-0.4, 0.3, -0.5, 0.61, -0.21, 0.63);
  heartShape.quadraticCurveTo(-0.06, 0.63, 0, 0.46);
  heartShape.bezierCurveTo(0.19, 0.81, 0.72, 0.55, 0, 0);
  const heart = mesh(scene, new T.ShapeGeometry(heartShape, 10), 0xff7899, 0.82, 2.17, 0.25);
  heart.visible = false;
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const halfY = 1.62;
    camera.top = halfY;
    camera.bottom = -halfY;
    camera.right = (halfY * width) / height;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    if (renderer) renderer.setSize(width, height, false);
    else {
      canvas.width = width;
      canvas.height = height;
    }
  }
  function hit(x, y) {
    const rect = canvas.getBoundingClientRect();
    if (x < rect.left || y < rect.top || x >= rect.right || y >= rect.bottom) return false;
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(meshes, false).some((item) => item.object.visible);
  }
  const v = new T.Vector3(),
    box = new T.Box3(),
    corners = Array.from({ length: 8 }, () => new T.Vector3());
  function softwareDraw() {
    const w = canvas.width,
      h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const parts = meshes
      .filter((o) => o.visible)
      .map((o) => {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        box.copy(o.geometry.boundingBox);
        let left = 1,
          right = -1,
          top = -1,
          bottom = 1;
        for (let i = 0; i < 8; i++) {
          const p = corners[i].set(
            i & 1 ? box.max.x : box.min.x,
            i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z,
          );
          p.applyMatrix4(o.matrixWorld).project(camera);
          left = Math.min(left, p.x);
          right = Math.max(right, p.x);
          top = Math.max(top, p.y);
          bottom = Math.min(bottom, p.y);
        }
        return {
          o,
          z: o.getWorldPosition(v).project(camera).z,
          x: ((left + 1) * w) / 2,
          y: ((1 - top) * h) / 2,
          w: ((right - left) * w) / 2,
          h: ((top - bottom) * h) / 2,
        };
      })
      .sort((a, b) => b.z - a.z);
    for (const p of parts) {
      ctx.fillStyle = "#" + p.o.material.color.getHexString();
      ctx.beginPath();
      if (p.o.geometry === globe)
        ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
      else if (p.o.geometry.type === "TubeGeometry") {
        ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 3, 0, 0, Math.PI * 2);
      } else if (p.o.geometry.parameters?.options?.depth === 0.2) {
        ctx.moveTo(p.x, p.y + p.h);
        ctx.lineTo(p.x + p.w * 0.46, p.y);
        ctx.lineTo(p.x + p.w, p.y + p.h);
        ctx.closePath();
      } else ctx.roundRect(p.x, p.y, p.w, p.h, Math.min(p.w, p.h) * 0.22);
      ctx.fill();
    }
  }
  function paint(seconds, working, pat, lift, landing, stretch) {
    const sway = Math.sin(seconds * (working ? 6 : 2));
    const swing = Math.sin(seconds * 5);
    const zoom = 1 / (1 + lift * 0.15 + stretch * 0.035);
    if (Math.abs(camera.zoom - zoom) > 0.0001) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    body.position.y = Math.sin(seconds * 2.4) * 0.016 + lift * 0.31 - landing * 0.12;
    body.rotation.z = lift * (0.09 + swing * 0.13) + stretch * 0.085;
    body.scale.set(1 - lift * 0.055 + landing * 0.1, 1 + lift * 0.045 - landing * 0.13 + stretch * 0.04, 1);
    keyboard.position.y = 0.21 - lift * 0.33;
    keyboard.scale.setScalar(1 - lift * 0.65);
    head.position.y = 1.64 + sway * (working ? 0.012 : 0.024) + pat * 0.055;
    head.rotation.set(
      pat * -0.18 + 0.023 * Math.sin(seconds * 2.5) - stretch * 0.25 - lift * 0.06,
      0.06 * Math.sin(seconds * 0.98) + pat * 0.23,
      pat * 0.2 + 0.025 * Math.sin(seconds * 1.4),
    );
    tail.rotation.x = Math.sin(seconds * 2) * 0.14 + stretch * 0.45;
    tail.rotation.z = Math.sin(seconds * (pat ? 7 : 2.1)) * (pat ? 0.25 : 0.13) - lift * (0.48 + swing * 0.15);
    arms.forEach((arm, i) => {
      const side = i === 0 ? -1 : 1;
      const tap =
        (working ? (1 + Math.sin(seconds * 10 + i * Math.PI)) * 0.5 : 0.18) * (1 - lift) * (1 - stretch);
      arm.rotation.x = -0.14 + tap * 0.55 - pat * 0.4 + lift * 0.72 - stretch * 0.9;
      arm.rotation.z = side * (0.12 + stretch * 1.88 + lift * (0.21 + swing * 0.1));
      arm.position.set(
        side * (0.54 + stretch * 0.3),
        1.02 - tap * 0.14 + pat * 0.07 - lift * 0.08 + stretch * 0.32,
        0.36 + stretch * 0.26,
      );
      arm.scale.y = 1 + 0.38 * stretch;
      feet[i].position.y = 0.31 - lift * (0.23 + side * swing * 0.065);
      feet[i].rotation.z = -side * 0.18 + lift * (swing * 0.23 - side * 0.1);
      ears[i].rotation.z = -side * (0.2 + lift * 0.28 + stretch * 0.12);
    });
    for (const [i, key] of keys.entries())
      key.position.y =
        0.16 -
        (working && lift < 0.1 && stretch < 0.1 && (i === 12 || i === 15)
          ? Math.max(0, Math.sin(seconds * 10 + (i === 12 ? 0 : Math.PI))) * 0.046
          : 0);
    heart.visible = pat > 0.02;
    heart.scale.setScalar(0.55 + pat * 0.35);
    heart.position.y = 2.13 + (1 - pat) * 0.36;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    if (renderer) renderer.render(scene, camera);
    else softwareDraw();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  return { canvas, paint, hit, engine: renderer ? "webgl" : "software" };
}
