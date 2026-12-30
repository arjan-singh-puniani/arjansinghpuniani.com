import { installation } from "./installation.js";
import { firstSystem, hardwareIndex, joints, parts as installedParts } from "./systems.js";
import { gearPair } from "./apex-models.js";
import { serviceStudy } from "./corner.js";
import { buildEngine } from "./internals.js";
import {
  frontStructure,
  powertrain,
  explodedView,
  callouts,
} from "./assembly.js";
import { overlays } from "./experiments.js";
import * as T from "./vendor/three.module.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
const V = (...v) => new T.Vector3(...v);
const views = [
  [0.79, 0.59, -0.75],
  [0, 0.31, -1],
  [1, 0.19, 0],
  [0.21, 0.34, 1],
  [0, 1, -0.001],
  [0.48, 0.68, -0.83],
  [0.53, 0.86, -0.8],
];
const parts = [
  /Front_wing|Front_endplate|Nose/,
  /Sidepod|Radiator|PodTrim|Intake|Mirror/,
  /Halo|Cockpit|Seat|Steering|Harness/,
  /Suspension|pushrod/,
  /Wheel_|Tire_|Rim_|Bead/,
  /Brake|Caliper|disc/,
  /Floor|Diffuser/,
  /Rear_wing|Rear_endplate|swan/,
  /Engine|Airbox/,
  /Powertrain/,
];
function part(o) {
  if (o.name.startsWith("Suspension_core_")) return 11;
  if (o.parent.name.startsWith("Brake_")) return 5;
  if (o.parent.name.startsWith("Wheel_")) return 4;
  const name = o.parent.name + " " + o.name;
  const index = parts.findIndex((r) => r.test(name));
  return index < 0 ? 8 : index;
}
// Radiance above unity is preserved through roughness-dependent PMREM filtering.
function studioMap(renderer) {
  const w = 512,
    h = 256,
    data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      const strip = (a, b, c, d) => u > a && u < b && v > c && v < d;
      const light =
        strip(0.12, 0.48, 0.76, 0.82) || strip(0.59, 0.92, 0.67, 0.702)
          ? 3.1
          : strip(0.02, 0.14, 0.51, 0.67) || strip(0.52, 0.55, 0.51, 0.8)
            ? 3
            : strip(0.7, 0.99, 0.48, 0.51)
              ? 1.8
              : v > 0.5
                ? 0.13
                : 0.055;
      data.set([light * 0.93, light, light * 1.09, 1], 4 * (y * w + x));
    }
  const tex = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  const gen = new T.PMREMGenerator(renderer),
    map = gen.fromEquirectangular(tex);
  gen.dispose();
  tex.dispose();
  return map;
}
function stage(scene) {
  const uniforms = {
    paper: { value: 1 },
    isolated: { value: 0 },
    wheel: { value: 0 },
  };
  const floor = new T.Mesh(
    new T.PlaneGeometry(160, 160),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: `uniform float paper,isolated,wheel; varying vec3 p;
 void main(){
 vec2 q=p.xz;
 float r=length(q);
 float v=.065+.335*exp(-dot(q-vec2(-1.,1.),q-vec2(-1.,1.))*.044);
 float occlusion=exp(-pow(abs(q.x)*1.24,3.)-pow(abs(q.y)*.51,5.));
 float tires=length((abs(q)-vec2(.79+wheel,1.65))*vec2(3.,4.));
 v*=1.-.86*occlusion;
 v*=1.-.97*exp(-tires*tires);
 v+=.065*(1.-smoothstep(.001,.007,abs(r-3.06)))+.02*(1.-smoothstep(.001,.018,abs(r-3.10)));
 v+=.015*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec2 pitch=q/.25;
 vec2 grid=abs(fract(pitch-.5)-.5)/max(fwidth(pitch),vec2(.0001));
 float rule=1.-smoothstep(.0,.85,min(grid.x,grid.y));
 float datum=1.-smoothstep(.0,1.2,abs(r-3.05)/max(fwidth(r),.0001));
 float ink=(.038*rule+.125*datum)*exp(-.034*r*r);
 float ao=(.33*occlusion+.61*exp(-tires*tires))*(1.-isolated);
 vec3 sheet=vec3(.974,.966,.94)-ink-ao-.045*smoothstep(1.,8.,r);
 gl_FragColor=vec4(mix(v*vec3(.94,.99,1.07),sheet,paper),1.);
 }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shadow = new T.Mesh(
    floor.geometry,
    new T.ShadowMaterial({ opacity: 0.37 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  shadow.receiveShadow = true;
  scene.add(shadow);
  const key = new T.DirectionalLight(0xffeee0, 2.5);
  key.position.set(3, 7, -2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(innerWidth < 700 ? 1024 : 2048);
  Object.assign(key.shadow.camera, {
    left: -4,
    right: 4,
    top: 4,
    bottom: -4,
    near: 0.1,
    far: 16,
  });
  key.shadow.normalBias = 0.007;
  key.shadow.bias = -0.0002;
  key.shadow.radius = 4;
  const rim = new T.DirectionalLight(0xc8dfff, 2.15);
  rim.position.set(-4, 3, 3);
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0xbec2cb, 0.46));
  return { uniforms, shadow, key };
}
export async function studio(select) {
  const canvas = document.querySelector("canvas"),
    mark = document.querySelector("#mark");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.025, 100);
  scene.background = new T.Color(0x121317);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.18;
  controls.maxDistance = 42;
  controls.maxPolarAngle = 1.525;
  controls.screenSpacePanning = false;
  const asset = new GLTFLoader().loadAsync("./assets/apex-01.glb");
  const { uniforms, shadow, key } = stage(scene);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const map = studioMap(renderer);
  scene.environment = map.texture;
  const car = (await asset).scene;
  scene.add(car);
  powertrain(car, true);
  const service = serviceStudy(scene, car);
  frontStructure(car);
  const install = installation(scene, car);
  const separate = explodedView(car, scene);
  const layer = document.querySelector("#layers"),
    bodyOff = document.querySelector("#bodyOff");
  let bare = false;
  function skin(on) {
    bare = on;
    bodyOff.ariaPressed = String(on);
    bodyOff.textContent = on ? "Body on" : "Body off";
  }
  bodyOff.onclick = () => {
    skin(!bare);
    spread(amount);
  };
  const slider = document.querySelector("#spread"),
    play = document.querySelector("#play");
  let amount = 0,
    animation,
    isolated = false;
  function sheet(enabled) {
    uniforms.paper.value = +enabled;
    scene.background.setHex(enabled ? 0xedeae4 : 0x121317);
    shadow.material.opacity = enabled ? 0.205 : 0.37;
    key.intensity = enabled ? 3.4 : 2.5;
    scene.environmentIntensity = enabled ? 1.48 : 1;
  }
  sheet(true);
  const lab = overlays(scene, car);
  const meshes = [];
  car.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.material = o.material.clone();
    o.userData.section = part(o);
    meshes.push(o);
  });
  const annotate = callouts(car, canvas, meshes, select);
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  let last = 0,
    slow = 0,
    motion,
    request,
    anchor,
    current = -1,
    focus = -1,
    dirty = true,
    automatic = 1.65;
  function draw(now) {
    request = 0;
    if (animation) {
      const { from, to, start } = animation;
      const t = Math.min(1, Math.max(0, (now - start) / 850));
      spread(from + (to - from) * t);
      if (t >= 1) animation = null;
      else schedule();
    }
    if (motion) {
      const m = motion,
        t = Math.min(1, Math.max(0, (now - m.start) / m.duration)),
        f = t * t * (3 - 2 * t);
      const a = m.a.clone();
      a.theta += (m.b.theta - a.theta) * f;
      a.phi += (m.b.phi - a.phi) * f;
      a.radius += (m.b.radius - a.radius) * f;
      controls.target.lerpVectors(m.from, m.to, f);
      camera.position.setFromSpherical(a).add(controls.target);
      controls.update();
      if (t === 1) motion = null;
      else schedule();
    }
    if (anchor) {
      const p = anchor.clone().project(camera);
      mark.hidden = p.z > 1 || Math.abs(p.x) > 0.87 || Math.abs(p.y) > 0.87;
      mark.style.left =
        Math.max(
          75,
          Math.min(
            canvas.clientWidth - 75,
            ((p.x + 1) * canvas.clientWidth) / 2,
          ),
        ) + "px";
      mark.style.top = ((1 - p.y) * canvas.clientHeight) / 2 + "px";
    }
    if (dirty || motion) {
      if (motion && last && now - last > 32 && ++slow >= 6 && automatic > 1) {
        automatic = 1;
        resize();
      }
      last = motion ? now : 0;
      renderer.render(scene, camera);
      projectSystems();
      annotate(
        camera,
        !bare && focus < 0 && amount === 1 && current <= 0 && !motion,
      );
      dirty = false;
    }
  }
  function schedule() {
    dirty = true;
    if (!request) request = requestAnimationFrame(draw);
  }
  controls.addEventListener("change", schedule);
  controls.addEventListener("start", () => {
    motion = null;
  });
  function move(dir, target, distance, duration = 740) {
    const a = new T.Spherical().setFromVector3(
      camera.position.clone().sub(controls.target),
    );
    const b = new T.Spherical().setFromVector3(
      dir.normalize().multiplyScalar(distance),
    );
    a.theta =
      b.theta +
      Math.atan2(Math.sin(a.theta - b.theta), Math.cos(a.theta - b.theta));
    motion = {
      a,
      b,
      from: controls.target.clone(),
      to: target,
      start: performance.now(),
      duration: reduced.matches ? 1 : duration,
    };
    schedule();
  }
  let engine;
  function engineView(index) {
    const span = Math.max(0.585, 0.713 / camera.aspect);
    move(
      index ? V(...views[index]) : V(0.89, 0.27, -0.89),
      V(0, 0.204, 0),
      span / 0.51,
    );
  }
  let studyState;
  function detail(t, id, only, index = 0, refit = true) {
    if (focus !== 12) return;
    const bounds = service.study(t, id, only),
      size = bounds.getSize(V());
    studyState = [t, id, only];
    if (refit) {
      const span =
        Math.max(
          size.y * 1.35,
          (Math.hypot(size.x, size.z) * 1.15) / camera.aspect,
          0.125,
        ) +
        size.z * 0.32;
      move(
        index ? V(...views[index]) : V(0.78, 0.33, -1),
        bounds.getCenter(V()),
        span / 0.51,
        440,
      );
    }
    renderer.shadowMap.needsUpdate = true;
    schedule();
  }
  let selectedGear = -1;
  function gear(id, angle, only, fit = true, index = 0) {
    if (focus !== 13) return;
    selectedGear = only ? id : -1;
    const box = new T.Box3(),
      rad = (angle * Math.PI) / 180;
    for (const o of meshes) {
      if (o.userData.study !== 13) continue;
      const { pair, output } = o.userData;
      const active = pair === id;
      o.visible = !only || active;
      o.material.emissive.setHex(active ? (output ? 0x002a40 : 0x711b00) : 0);
      if (pair !== undefined)
        o.rotation.z = rad * (output ? gearPair(pair).ratio : 1);
      if (o.visible) box.expandByObject(o);
    }
    if (fit && only) {
      mark.hidden = true;
      anchor = null;
      move(
        index ? V(...views[index]) : V(0.37, 0.24, -1),
        box.getCenter(V()),
        (amount ? 0.53 : 0.3) / (0.51 * Math.min(1, camera.aspect)),
      );
    }
    renderer.shadowMap.needsUpdate = true;
    schedule();
    return gearPair(id);
  }
  let activeSystem;
  const pointers = [0, 1].map(() => {
    const tag = document.createElement("span");
    tag.hidden = true;
    tag.className = "systemTag";
    canvas.after(tag);
    return tag;
  });
  function projectSystems() {
    const { route, only, section, item } = activeSystem || {};
    const labels = route
      ? [
          [route.points[0], route.from],
          [route.points.at(-1), route.to],
        ]
      : section === hardwareIndex && !only
        ? [[joints[item].p, joints[item].id]]
        : [];
    let last;
    for (const [i, el] of pointers.entries()) {
      el.hidden = true;
      if (!labels[i]) continue;
      const [point, name] = labels[i],
        p = V(...point)
          .multiplyScalar(0.001)
          .project(camera);
      if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      const x = (1 + p.x) * w * 0.5,
        y = (1 - p.y) * h * 0.5;
      el.textContent = name;
      el.hidden = false;
      const xx = Math.min(
        w - el.offsetWidth - 5,
        Math.max(5, x - el.offsetWidth / 2),
      );
      let yy = y > 48 ? y - 42 : y + 11;
      if (last && Math.abs(xx - last.x) < 135 && Math.abs(yy - last.y) < 27)
        yy = Math.min(h - 32, y + 14);
      el.style.left = xx + "px";
      el.style.top = yy + "px";
      el.style.setProperty("--tipX", x - xx + "px");
      el.style.setProperty("--tipY", y - yy + "px");
      last = { x: xx, y: yy };
    }
  }
  function system(state, fit = true, index = 0) {
    if (focus < firstSystem) return;
    activeSystem = state;
    const box = install.show(state);
    const { section, only } = state;
    const macro = (section === hardwareIndex && only) || !!state.route;
    camera.near = macro ? 0.0008 : 0.005;
    controls.minDistance = macro ? 0.008 : 0.07;
    camera.updateProjectionMatrix();
    if (!box.isEmpty() && fit) {
      const target = box.getCenter(V());
      const directions = [
        [1, 0.74, -0.48],
        [0.69, 0.35, 1],
        [1, 0.84, -0.29],
        [1, 0.85, -0.21],
        [0.64, 0.5, -1],
        [-1, 0.62, -0.32],
        [1, 0.87, -0.44],
        macro ? [1, 0.5, 0.52] : [0.8, 1.52, -0.75],
      ];
      const closeUp = only && !macro && installedParts[state.item]?.inspectFrom;
      const dir = V(
        ...(index ? views[index] : closeUp || directions[section]),
      ).normalize();
      const right = V()
          .crossVectors(V(0, 1, 0), dir)
          .normalize(),
        up = V().crossVectors(dir, right);
      let distance = 0;
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            const q = V(x, y, z).sub(target);
            distance = Math.max(
              distance,
              q.dot(dir) +
                Math.max(
                  (Math.abs(q.dot(right)) * 1.1) / camera.aspect,
                  Math.abs(q.dot(up)) * 1.25,
                ) /
                  Math.tan((camera.fov * Math.PI) / 360),
            );
          }
      move(dir, target, distance, 480);
    }
    renderer.shadowMap.needsUpdate = true;
    schedule();
  }
  function overview(index = 0, intro = false) {
    if (focus >= firstSystem && activeSystem) {
      system(activeSystem, true, index);
      return;
    }
    if (focus === 13 && selectedGear >= 0) {
      gear(
        selectedGear,
        Number(document.querySelector("#turnGear").value),
        true,
        true,
        index,
      );
      return;
    }
    if (focus === 12 && studyState) {
      detail(...studyState, index);
      return;
    }
    if (engine?.root.visible) {
      engineView(index);
      return;
    }
    if (index === 6) {
      move(V(...views[6]), V(0, 0.65, 0), 2.16);
      return;
    }
    const portrait = camera.aspect < 1,
      opening = current < 0;
    const dir = portrait && !index ? V(0.36, 0.88, -1) : V(...views[index]);
    const width =
      [
        portrait ? 3.9 : 5.99,
        3.55,
        current === 1 ? 7.75 : 6.45,
        3.98,
        3.7,
        5.7,
      ][index] ?? 3;
    const distance = Math.max(
      opening && portrait ? (canvas.clientHeight < 590 ? 13.75 : 12.45) : 0,
      [opening ? 8.06 : 6.98, 6.82, current === 1 ? 6 : 4.6, 7.48, 14.6, 10.9][
        index
      ],
      width / (camera.aspect * 0.515) + 0.54,
    );
    const to = V(
      0,
      opening ? (portrait ? -0.09 : -0.02) : current === 1 ? 0.6 : 0.28,
      index === 2 || index === 4 ? -0.11 : -0.31,
    );
    if (intro) {
      controls.target.copy(to);
      camera.position
        .copy(dir)
        .normalize()
        .multiplyScalar(distance * 1.06)
        .applyAxisAngle(V(0, 1, 0), -0.25)
        .add(to);
      controls.update();
    }
    move(dir, to, distance, intro ? 1100 : 700);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const level = document.querySelector("#quality").value;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        {
          Low: 0.85,
          Medium: 1.25,
          High: 2,
          Auto: w < 600 ? Math.min(1.25, automatic) : automatic,
        }[level],
      ),
    );
    renderer.setSize(w, h, false);
    schedule();
  }
  resize();
  overview(0, true);
  let first = true;
  const observer = new ResizeObserver(() => {
    if (first) {
      first = false;
      return;
    }
    resize();
    if (
      (focus < 0 ||
        focus === 12 ||
        focus >= firstSystem ||
        engine?.root.visible) &&
      current !== 6
    )
      overview(document.querySelector("#view").selectedIndex);
  });
  observer.observe(canvas);
  document.querySelector("#quality").onchange = resize;
  canvas.tabIndex = 0;
  canvas.addEventListener("keydown", (e) => {
    const direction = camera.position.clone().sub(controls.target);
    const polar = new T.Spherical().setFromVector3(direction);
    if (e.key === "ArrowRight") polar.theta += 0.14;
    else if (e.key === "ArrowLeft") polar.theta -= 0.14;
    else if (e.key === "ArrowUp") polar.phi -= 0.1;
    else if (e.key === "ArrowDown") polar.phi += 0.1;
    else if (e.key === "+" || e.key === "=") polar.radius *= 0.86;
    else if (e.key === "-") polar.radius *= 1.14;
    else return;
    e.preventDefault();
    motion = null;
    polar.phi = T.MathUtils.clamp(polar.phi, 0.01, controls.maxPolarAngle);
    camera.position.setFromSpherical(polar).add(controls.target);
    controls.update();
    schedule();
  });
  let pointer;
  canvas.addEventListener("pointerdown", (e) => {
    pointer = [e.clientX, e.clientY];
  });
  canvas.addEventListener("click", (e) => {
    if (
      !pointer ||
      Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1]) > 5
    )
      return;
    const ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (e.offsetX * 2) / canvas.clientWidth - 1,
        y: 1 - (e.offsetY * 2) / canvas.clientHeight,
      },
      camera,
    );
    const picked = install.hit(ray);
    if (focus >= firstSystem) {
      if (picked)
        document
          .querySelector("#systemStudy")
          ?.dispatchEvent(new CustomEvent("pick", { detail: picked }));
      return;
    }
    const detail = service.hit(ray);
    if (focus === 12) {
      if (detail)
        document
          .querySelector("#piece")
          ?.dispatchEvent(
            new CustomEvent("pick", { detail: detail.object.userData.item }),
          );
      return;
    }
    const hit = ray.intersectObjects(
      meshes.filter((o) => o.visible && o.parent.visible),
      false,
    )[0];
    if (
      detail &&
      (!picked || detail.distance < picked.distance) &&
      (!hit || detail.distance < hit.distance) &&
      car.visible &&
      current <= 0
    ) {
      select(12);
      return;
    }
    if (picked && (!hit || picked.distance < hit.distance) && current <= 0) {
      select(firstSystem + picked.section, picked.item);
      return;
    }
    if (hit && car.visible && current <= 0)
      select(hit.object.userData.study || hit.object.userData.section);
  });
  function spread(value) {
    layer.hidden = value < 0.98 && !bare;
    amount = value;

    separate(value, focus === 5, isolated || bare);
    service.spread(value, focus < 0, bare);
    install.whole(value, focus < 0 && current <= 0, bare);
    if (focus < 0 && current <= 0)
      for (const o of meshes)
        o.visible =
          !bare ||
          [3, 5, 9, 11].includes(o.userData.section) ||
          /^Wheel_/.test(o.parent.name);
    if (focus < 0 && current <= 0)
      for (const o of meshes)
        if (/^(Bodywork_Cockpit_|Cockpit_inner)/.test(o.name))
          o.visible = false;
    const eased = T.MathUtils.smoothstep(value, 0, 1);
    uniforms.wheel.value =
      1.32 * eased + (focus === 5 ? 0.56 * (1 - eased) : 0);
    uniforms.isolated.value = +isolated;
    for (const o of meshes)
      if (o.userData.section === 9)
        o.visible =
          (bare || value > 0 || focus === 9) && (!isolated || focus === 9);
    for (const o of meshes)
      if (o.userData.cooler && focus < 0) o.visible = false;
      else if (o.name.startsWith("Suspension_core_"))
        o.visible =
          (bare || value > 0 || focus === 3 || focus === 11) &&
          (!isolated || focus === 3 || focus === 11);
    camera.zoom =
      focus < 0
        ? 1 / (1 + eased * (camera.aspect < 1 ? 0.55 : bare ? 0.31 : 0.49))
        : 1;
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    slider.value = Math.round(value * 100);
    document.querySelector("#percent").textContent = slider.value + "%";
    play.textContent = value > 0.5 ? "Reassemble" : "Explode";
    schedule();
  }
  function animate(to) {
    animation = null;
    if (reduced.matches || to === amount) spread(to);
    else {
      animation = { from: amount, to, start: performance.now() };
      schedule();
    }
  }
  slider.oninput = () => {
    animation = null;
    spread(slider.valueAsNumber / 100);
  };
  play.onclick = () => animate(animation ? 1 - animation.to : +(amount <= 0.5));
  spread(0);
  function inspect(index, label, explode = false, solo = false, corner = "FL") {
    skin(false);
    install.clear();
    activeSystem = null;
    camera.near = 0.025;
    controls.minDistance = 0.18;
    camera.updateProjectionMatrix();
    service.close();
    selectedGear = -1;
    for (const o of meshes) if (o.userData.pair !== undefined) o.rotation.z = 0;
    if (engine) engine.root.visible = false;
    if (index === 12 || index >= firstSystem) {
      focus = index;
      car.visible = false;
      isolated = true;
      animation = null;
      anchor = null;
      mark.hidden = true;
      spread(0);
      return;
    }
    car.visible = index !== 10;
    if (index === 10) {
      focus = index;
      animation = null;
      isolated = true;
      spread(0);
      if (!engine) {
        engine = buildEngine();
        scene.add(engine.root);
      }
      engine.root.visible = true;
      anchor = null;
      mark.hidden = true;
      engineView(0);
      return;
    }
    focus = index;
    isolated = solo;
    const bounds = new T.Box3();
    animation = null;
    if (index < 0 && !solo && current === 0) {
      spread(amount);
      animate(+explode);
    } else spread(+(explode || index === 9));
    for (const o of meshes) {
      const selected =
        (index === o.userData.section ||
          (index === o.userData.study && index >= 13) ||
          (index === 3 && o.userData.section === 11)) &&
        (!solo || ![4, 5].includes(index) || o.parent.name.endsWith(corner));
      o.visible =
        (!solo || selected) &&
        !(index < 0 && o.userData.cooler) &&
        !(
          index < 0 &&
          current <= 0 &&
          /^(Bodywork_Cockpit_|Cockpit_inner)/.test(o.name)
        ) &&
        (!o.name.startsWith("Suspension_core_") ||
          amount > 0 ||
          index === 3 ||
          index === 11) &&
        (o.userData.section !== 9 || amount > 0 || index === 9 || index >= 13);
      o.material.emissive.setHex(
        selected && !solo ? 0x271002 : o.name === "Rain_light" ? 0xff3300 : 0,
      );
      if (selected && o.visible) bounds.expandByObject(o);
    }
    anchor = null;
    mark.hidden = true;
    if (index < 0 || bounds.isEmpty()) {
      overview();
      return;
    }
    const center = bounds.getCenter(V());
    if (index === 4 || index === 5)
      center.copy(
        car
          .getObjectByName((index === 4 ? "Wheel_" : "Brake_") + corner)
          .getWorldPosition(V()),
      );
    const direction =
      index === 5
        ? solo
          ? [1, 0.22, -0.52]
          : [0.65, 0.6, -1]
        : index === 11
          ? [1, 0.84, -0.37]
          : index >= 6
            ? [1, 0.6, 0.68]
            : [1, 0.54, -0.65];
    if (index >= 13) direction.splice(0, 3, 1, 0.47, -0.6);
    if (index === 9) direction.splice(0, 3, 1, 0.54, -0.55);
    if (index === 4 || index === 5) {
      if (corner.endsWith("R")) direction[0] *= -1;
      if (corner.startsWith("R")) direction[2] *= -1;
    }
    const span =
      [
        2.6,
        3.2,
        1.62,
        4.6,
        1.3,
        solo ? 0.72 : 1.1,
        4,
        1.9,
        2.8,
        2.94,
        0.585, // Crank mechanism uses engineView above.
        2.49,
        0,
        explode ? 1.12 : 0.86,
        explode ? 1.13 : 0.75,
      ][index] ?? 3;
    move(V(...direction), center, span / (0.51 * Math.min(1, camera.aspect)));
    mark.textContent = label;
    anchor = center.clone();
    anchor.y += span * 0.29;
    schedule();
  }
  return {
    overview,
    system,
    detail,
    gear,
    inspect,
    crank(angle, separation) {
      if (!engine?.root.visible) return;
      const travel = engine.seek(angle, separation);
      renderer.shadowMap.needsUpdate = true;
      schedule();
      return travel;
    },
    experiment(name, inputs, result) {
      renderer.shadowMap.needsUpdate = true;
      lab[name](inputs, result);
      schedule();
    },
    chapter(i) {
      current = i;
      sheet(i === 0);
      lab.clear();
      if (i !== 0) inspect(-1);
      if (i === 6) overview(6);
      if (i === 1 || i === 3) overview(2);
      if (i === 4) overview(1);
      if (i === 5) overview(3);
      if (i === 7) overview(4);
      if (i === 2) overview(5);
    },
    dispose() {
      lab.clear();
      observer.disconnect();
      cancelAnimationFrame(request);
      controls.dispose();
      service.dispose();
      install.dispose();
      scene.traverse((o) => {
        if (o.isMesh || o.isLine) {
          o.geometry.dispose();
          for (const value of Object.values(o.material))
            if (value?.isTexture) value.dispose();
          o.material.dispose();
        }
      });
      map.dispose();
      renderer.dispose();
    },
  };
}
