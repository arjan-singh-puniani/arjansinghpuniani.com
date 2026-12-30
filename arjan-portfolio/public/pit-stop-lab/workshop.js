import * as T from "./vendor/three.module.js";

// Repeatable trowel speckle, seams and scrub marks. Reuse the grayscale
// field for roughness and microrelief so highlights track physical marks.
export function paving(lane = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d"),
    data = c.createImageData(512, 512);
  let state = 317;
  const rnd = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < data.data.length; i += 4) {
    const v = 196 + 60 * (rnd() - 0.5) + 28 * (rnd() - 0.5);
    data.data.set([v, v, v, 255], i);
  }
  c.putImageData(data, 0, 0);
  for (let i = 0; i < 850; i++) {
    const x = rnd() * 512,
      y = rnd() * 512;
    c.fillStyle = rnd() < 0.5 ? "#ededed17" : "#19191b0a";
    c.beginPath();
    c.arc(x, y, 3 + rnd() * 19, 0, 2 * Math.PI);
    c.fill();
  }
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 440,
      y = rnd() * 440;
    c.strokeStyle = "#1d1b2121";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 14, y + 9, x + rnd() * 70, y + rnd() * 36);
    c.stroke();
  }
  c.strokeStyle = "#2e303672";
  c.lineWidth = 2;
  c.strokeRect(0, 0, 512, 512);
  c.strokeStyle = "#ffffff70";
  c.lineWidth = 1;
  c.strokeRect(1.5, 1.5, 509, 509);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.repeat.set(lane ? 3 : 4, lane ? 40 : 6);
  return new T.MeshStandardMaterial({
    color: lane ? 0x8a8881 : 0x5e6670,
    map,
    bumpMap: map,
    bumpScale: lane ? 0.004 : 0.0018,
    roughnessMap: map,
    roughness: lane ? 1 : 0.61,
    metalness: lane ? 0.03 : 0.19,
  });
}

// Project a mirrored view onto the epoxy. Sample progressively softer mips
// toward grazing angles. The mobile tier uses the filtered room probe only.
export function epoxy(renderer, parent, box) {
  const material = paving(),
    floor = box(parent, 0, -0.001, 0, 5.7, 0.004, 8.2, material);
  const mirror = new T.PerspectiveCamera(),
    matrix = new T.Matrix4(),
    target = new T.Vector3();
  const rt = new T.WebGLRenderTarget(512, 384, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const enabled = { value: 0 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      probe: { value: rt.texture },
      mirrorVP: { value: matrix },
      reflecting: enabled,
    });
    shader.vertexShader =
      "uniform mat4 mirrorVP; varying vec4 mirrorUV; varying vec3 slab;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n slab=(modelMatrix*vec4(position,1.)).xyz;mirrorUV=mirrorVP*vec4(slab,1.);",
      );
    shader.fragmentShader =
      "uniform sampler2D probe;uniform float reflecting;varying vec4 mirrorUV; varying vec3 slab;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
  float ao=exp(-pow(abs(slab.x)*1.33,3.)-pow(abs(slab.z)*.52,6.));
  float tyre=length((abs(slab.xz)-vec2(.78,1.65))*vec2(3.6,4.6));
  vec2 uv=mirrorUV.xy/mirrorUV.w*.5+.5;
  if(reflecting>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
    vec3 reflection=textureLod(probe,uv,2.3+roughnessFactor).rgb;
    outgoingLight=mix(outgoingLight,reflection,.22);
  }
  outgoingLight*=(1.-.65*ao)*(1.-.95*exp(-tyre*tyre));
  #include <opaque_fragment>`,
      );
  };
  function reflect(scene, camera, hide, available) {
    enabled.value = 0;
    if (
      !available ||
      camera.position.y < 0.06 ||
      renderer.domElement.clientWidth < 900
    )
      return;
    mirror.copy(camera);
    mirror.position.y *= -1;
    camera.getWorldDirection(target);
    target.y *= -1;
    mirror.lookAt(target.add(mirror.position));
    mirror.updateMatrixWorld();
    matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate;
    const objects = [floor, ...hide],
      flags = objects.map((o) => o.visible);
    try {
      objects.forEach((o) => (o.visible = false));
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt);
      renderer.render(scene, mirror);
      enabled.value = 1;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      objects.forEach((o, i) => (o.visible = flags[i]));
    }
  }
  return { reflect, dispose: () => rt.dispose() };
}

// Modular equipment bays oriented along local X with the aisle facing -Z.
export function equipment(
  parent,
  { box, mat, cylinder, batchStatic },
  x,
  z,
  yaw,
  count,
) {
  const bank = new T.Group();
  bank.position.set(x, 0, z);
  bank.rotation.y = yaw;
  parent.add(bank);
  const dark = mat("#16191e", 0.29, 0.52),
    door = mat("#373e47", 0.46, 0.42),
    steel = mat("#878d94", 0.78, 0.31),
    accent = mat("#db4214", 0.27, 0.34);
  const glow = new T.MeshBasicMaterial({ color: 0xe7f6ff });
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d");
  const wash = ctx.createLinearGradient(0, 0, 0, 1024);
  for (const [s, col] of [
    [0, "#e7f4fa"],
    [0.07, "#8996a2"],
    [0.35, "#3f474f"],
    [0.7, "#252a30"],
    [1, "#101318"],
  ])
    wash.addColorStop(s, col);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = "#11151b8a";
    ctx.fillRect(16, i * 21, 480, 2);
    ctx.fillStyle = "#ffffff1a";
    ctx.fillRect(16, i * 21 + 2, 480, 1);
  }
  ctx.fillStyle = "#20242b";
  ctx.fillRect(52, 290, 408, 246);
  ctx.fillStyle = "#ff5819";
  ctx.fillRect(52, 515, 408, 10);
  ctx.fillStyle = "#e0e5e8";
  ctx.font = "italic 900 92px Arial";
  ctx.fillText("APEX", 109, 418);
  ctx.font = "bold 28px monospace";
  ctx.fillText("VEHICLE SYSTEMS", 127, 476);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const skin = new T.MeshBasicMaterial({ map }),
    face = new T.PlaneGeometry(1.16, 1.86);
  for (let i = 0; i < count; i++) {
    const a = (i - (count - 1) / 2) * 1.27;
    const b = (dx, y, d, w, h, l, m) => box(bank, a + dx, y, d, w, h, l, m);
    b(0, 1.52, 0, 1.25, 3.04, 0.38, dark);
    b(0, 0.52, -0.21, 1.19, 0.88, 0.34, door);
    b(0, 1.01, -0.26, 1.26, 0.071, 0.52, steel);
    b(0, 2.92, -0.25, 1.25, 0.105, 0.46, door);
    b(0, 2.85, -0.37, 1.16, 0.024, 0.092, glow);
    for (const side of [-1, 1]) {
      b(side * 0.602, 1.91, -0.24, 0.025, 1.88, 0.21, steel);
      b(side * 0.58, 0.53, -0.397, 0.019, 0.9, 0.029, dark);
    }
    for (let j = 0; j < 5; j++) {
      b(0, 0.16 + j * 0.164, -0.39, 1.115, 0.125, 0.038, dark);
      b(0, 0.203 + j * 0.164, -0.419, 1.06, 0.018, 0.029, steel);
      b(
        0.419,
        0.142 + j * 0.164,
        -0.414,
        0.164,
        0.031,
        0.014,
        j === 3 ? accent : door,
      );
    }
    const panel = new T.Mesh(face, skin);
    panel.rotation.y = Math.PI;
    panel.position.set(a, 1.92, -0.201);
    bank.add(panel);
    if (i % 3 !== 0) {
      b(0, 1.97, -0.34, 1.15, 1.78, 0.14, door);
      b(0, 2.67, -0.42, 1.07, 0.27, 0.045, dark);
      for (let j = 0; j < 6; j++)
        b(0, 2.57 + j * 0.035, -0.45, 0.985, 0.012, 0.012, steel);
      b(0, 1.79, -0.431, 0.016, 1.36, 0.026, dark);
      b(0, 2.38, -0.439, 1.145, 0.049, 0.018, accent);
      for (const dx of [-0.067, 0.067])
        b(dx, 1.81, -0.48, 0.028, 0.34, 0.065, steel);
    } else {
      for (let j = 0; j < 4; j++) {
        const item = cylinder(0.048, 0.23 + j * 0.024, steel, 12);
        item.position.set(a - 0.38 + j * 0.147, 1.16 + j * 0.012, -0.34);
        bank.add(item);
        b(
          -0.38 + j * 0.147,
          1.293 + j * 0.024,
          -0.34,
          0.045,
          0.04,
          0.045,
          accent,
        );
      }
    }
  }
  batchStatic(bank);
  return bank;
}
