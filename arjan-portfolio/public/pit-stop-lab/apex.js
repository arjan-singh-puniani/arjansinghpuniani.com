import { systems, firstSystem } from "./systems.js";
import { systemPanel } from "./systems-ui.js";
import {
  aero,
  dynamics,
  occupant,
  acceleration,
  gravity,
  catalog,
  gearPair,
} from "./apex-models.js";
import {
  prepareTelemetry,
  telemetryAt,
  timeAtProgress,
  brakingZones,
  locationAt,
} from "./pit-wall.js";
import { simulate, SCENARIOS } from "./simulation.js";

const $ = (id) => document.getElementById(id);
const panel = document.querySelector("aside"),
  content = $("content"),
  dialog = document.querySelector("dialog");
const chapters = [
  "The machine",
  "Aerodynamics",
  "Mechanical systems",
  "Telemetry",
  "Pit operations",
  "Race strategy",
  "Driver physiology",
  "Engineering laboratory",
];
const components = [
  [
    "Front wing",
    "The flaps turn flow upward. More incidence can add front load and drag. A damaged endplate can change the flow reaching the floor.",
  ],
  [
    "Sidepods",
    "The lip feeds air to a cooling core. A larger opening trades external drag for cooling margin. Debris can restrict heat rejection.",
  ],
  [
    "Cockpit shell",
    "The survival cell surrounds the driver. The halo redirects some impact loads into the chassis. The steering rim and harness show the narrow clearance available.",
  ],
  [
    "Suspension",
    "Upper and lower links locate each upright. A pushrod transmits bump motion inboard. Slender links save mass but need buckling margin.",
  ],
  [
    "Wheels",
    "The magnesium-style rim carries the slick. Its captive nut travels with the wheel. Confirmation of retention gates the simulated release.",
  ],
  [
    "Brakes",
    "A fixed caliper clamps a rotating carbon disc. Friction converts kinetic energy to heat. More cooling flow can increase drag. The wheel is offset for inspection.",
  ],
  [
    "Floor",
    "A narrow underfloor passage accelerates flow. The expanding diffuser can recover pressure, but excessive expansion can cause separation.",
  ],
  [
    "Rear wing",
    "Cambered elements turn air upward. A larger rear load shifts balance rearward and can cost straight-line speed.",
  ],
  [
    "Engine cover",
    "The composite shell tapers toward the gearbox. Packaging competes with cooling outlets and airflow to the rear wing.",
  ],
  [
    "Powertrain",
    "Follow the six exhaust runners aft from the two cylinder banks. Intake runners sit above the block. Heat exchangers flank the cockpit and the transmission drives the rear axle. Illustrative packaging only. Shafts, plumbing and combustion systems are simplified.",
  ],
  [
    "V6 crankshaft",
    "Each connecting rod converts piston travel into shaft rotation. Turn the shaft to see why the piston moves slowly near each end of the stroke. The sleeves are sectioned for visibility.",
  ],
  [
    "Front dampers",
    "Pushrods transfer wheel motion to inboard rockers. A spring stores energy while a damper dissipates it. Isolate the front structure and use Explode to lift the springs off their damper bodies. This layout omits rocker geometry and actual motion ratios.",
  ],
  [
    "Wheel corner teardown",
    "Illustrative front corner · choose a group or tap it in the drawing. The four corners share this concept geometry.",
  ],
  [
    "Gearbox and clutch",
    "Seven clutch plates sit ahead of two shafts with eight illustrative gear pairs. Separate the shafts to compare the tooth counts. The ratio of output to input speed magnitude is input teeth divided by output teeth for one engaged pair. The upper gears freewheel. Module 5 mm, pressure angle 25°, simplified roots. No team ratios, contact analysis or shifting simulation.",
  ],
  [
    "Valve gear",
    "Four camshafts act on 24 spring-loaded valves. Each cylinder has two intake and two exhaust valves in this concept. The springs close the valves as the lobes turn away. Explode to separate the banks and covers. Static illustration without valve timing or spring dynamics.",
  ],
  ...systems,
];
let lastOverlay;
function overlay(...args) {
  lastOverlay = args;
  scene?.experiment(...args);
}
let scene,
  chapter = -1,
  worker,
  download,
  revision = 0,
  archive,
  scenario = "coordinated",
  lapTime = 5;
const number = (n) => String(n + 1).padStart(2, "0");
const fmt = (x, k = 1) => (x == null ? "—" : x.toFixed(k));
const rows = (pairs) =>
  "<dl>" +
  pairs.map(([a, b]) => "<dt>" + a + "</dt><dd>" + b + "</dd>").join("") +
  "</dl>";
const link = (query, label) =>
  '<a class="go" href="./index.html?' + query + '">' + label + "　↗</a>";
const details = (title, body) =>
  "<details><summary>" + title + "</summary>" + body + "</details>";
const svg = (label, body, h = 100) =>
  '<svg viewBox="0 0 300 ' +
  h +
  '" role="img" aria-label="' +
  label +
  '">' +
  body +
  "</svg>";
const params = (spec, update) => {
  const form = document.createElement("div");
  form.innerHTML = Object.entries(spec)
    .map(
      ([key, [label, value, min, max, step, unit]]) =>
        "<label>" +
        label +
        '<output></output><input type="range" name="' +
        key +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        value +
        '" aria-label="' +
        label +
        '" data-unit="' +
        unit +
        '"></label>',
    )
    .join("");
  $("controls").replaceChildren(form);
  const read = () => {
    const values = {};
    for (const input of form.querySelectorAll("input")) {
      input.previousElementSibling.textContent =
        input.value + " " + input.dataset.unit;
      values[input.name] = Number(input.value);
    }
    update(values);
  };
  form.oninput = read;
  read();
};
function anatomy(id = -1, initial) {
  content.innerHTML =
    '<select aria-label="Component" id="part"><option>Whole car</option>' +
    components.map(([name]) => "<option>" + name + "</option>").join("") +
    '</select><select id="corner" aria-label="Corner" hidden><option value="FL">Front left</option><option value="FR">Front right</option><option value="RL">Rear left</option><option value="RR">Rear right</option></select><div class="row"><button id="cut" aria-pressed="false">Explode</button><button id="solo" aria-pressed="false">Isolate</button></div><p id="note" role="status"></p>' +
    '<button id="inside" hidden>Inspect crank mechanism ↗</button><div id="crankControls" hidden><label>Crank angle <output id="angleRead"></output><input id="angle" type="range" min="0" max="360" value="30"></label><label>Separate sleeves and pistons <output id="liftRead"></output><input id="lift" type="range" min="0" max="100" value="0"></label><p id="stroke"></p></div>' +
    details(
      "V6 geometry and assumptions",
      "Illustrative 90° V6 with three shared throws spaced 120° apart. Bore 80 mm, crank radius r = 24 mm and rod length L = 105 mm. For the first +X piston, travel from top dead centre is r(1 − cos θ) + L − √(L² − r² sin² θ). The readout uses assembled geometry. Separation is diagrammatic. No firing order, combustion or valve timing is modeled.",
    ) +
    link("experience=explore", "Open garage") +
    details(
      "Estimated dimensions",
      "3.30 m wheelbase · 1.60 / 1.525 m front / rear track · 0.355 m tire radius. Original illustrative geometry, no team CAD. Exploded offsets illustrate assembly relationships, not a service sequence.",
    );
  const study = document.createElement("div");
  study.id = "serviceStudy";
  study.innerHTML =
    '<label>Axial and radial separation <output id="amount"></output><input id="spacing" type="range" min="0" max="100" value="100"></label><select id="piece" aria-label="Wheel corner group"><option>Complete assembly</option></select><div class="row"><button id="backPiece" aria-label="Previous group">←</button><button id="onePiece" aria-pressed="false">Isolate</button><button id="nextPiece" aria-label="Next group">→</button></div><p id="functionText" role="status"></p>';
  $("part").after(study);
  const gears = document.createElement("div");
  gears.id = "gears";
  gears.innerHTML =
    '<select aria-label="Gear pair" id="pair">' +
    Array.from(
      { length: 8 },
      (_, i) => "<option>Pair " + (i + 1) + "</option>",
    ).join("") +
    '</select><button id="onlyPair" aria-pressed="false">Isolate pair</button><label>Input angle <output id="degrees"></output><input type="range" id="turnGear" min="0" max="360" value="0"></label><p id="ratio"></p>';
  study.after(gears);
  const turn = $("turnGear"),
    pair = $("pair"),
    only = $("onlyPair");
  function meshGears(fit = true) {
    const angle = turn.valueAsNumber;
    const result =
      scene?.gear(
        pair.selectedIndex,
        angle,
        only.ariaPressed === "true",
        fit,
        $("view").selectedIndex,
      ) ?? gearPair(pair.selectedIndex);
    $("degrees").textContent = angle + "°";
    if (result)
      $("ratio").textContent =
        "Input " +
        result.input +
        " teeth · Output " +
        result.output +
        " teeth · Output angle " +
        (angle * result.ratio).toFixed(1) +
        "° (meshed)";
  }
  only.onclick = () => {
    only.ariaPressed = String(only.ariaPressed !== "true");
    refresh();
  };
  turn.oninput = () => meshGears(false);
  pair.onchange = () => meshGears();
  const enter = document.createElement("button");
  enter.textContent = "Wheel corner · 12 groups ↗";
  enter.id = "enterStudy";
  $("inside").before(enter);
  const sub = document.createElement("div");
  sub.className = "row";
  for (const i of [13, 14]) {
    const b = document.createElement("button");
    b.textContent = i === 13 ? "Gearbox ↗" : "Valve gear ↗";
    b.onclick = () => {
      $("part").selectedIndex = i + 1;
      $("part").onchange();
    };
    sub.append(b);
  }
  $("inside").after(sub);
  enter.onclick = () => {
    $("part").selectedIndex = 13;
    $("part").onchange();
  };

  const piece = $("piece"),
    spacing = $("spacing"),
    one = $("onePiece");
  catalog.forEach(([label], n) =>
    piece.add(new Option(String(n + 1).padStart(2, "0") + "  /  " + label)),
  );
  function showPiece(fit = true) {
    const i = piece.selectedIndex - 1;
    if (i < 0) one.ariaPressed = "false";
    one.disabled = i < 0 || !scene;
    $("functionText").textContent = catalog[i]?.[2] ?? components[12][1];
    $("amount").textContent = spacing.value + "%";
    scene?.detail(
      spacing.valueAsNumber / 100,
      i,
      one.ariaPressed === "true",
      $("view").selectedIndex,
      fit,
    );
  }
  piece.onchange = () => showPiece();
  piece.addEventListener("pick", (e) => {
    piece.selectedIndex = e.detail + 1;
    showPiece(false);
  });
  one.onclick = () => {
    one.ariaPressed = String(one.ariaPressed !== "true");
    showPiece();
  };
  for (const [btn, d] of [
    ["backPiece", -1],
    ["nextPiece", 1],
  ])
    $(btn).onclick = () => {
      piece.selectedIndex =
        (piece.selectedIndex + d + piece.length) % piece.length;
      showPiece();
    };
  spacing.oninput = () => showPiece(one.ariaPressed === "true");
  spacing.onchange = () => showPiece();
  const showSystem = systemPanel($("part"), $("part"), () => scene, initial);
  $("part").selectedIndex = id + 1;
  if ($("spread").valueAsNumber > 0) $("cut").ariaPressed = "true";
  const assumptions = $("crankControls").nextElementSibling;
  function crank() {
    const angle = $("angle").valueAsNumber,
      lift = $("lift").valueAsNumber;
    $("angleRead").textContent = angle + "°";
    $("liftRead").textContent = lift + "%";
    const travel = scene?.crank(angle, lift / 100);
    $("stroke").textContent =
      travel === undefined
        ? "3D study unavailable. See geometry below."
        : "First +X piston · " +
          (travel * 1000).toFixed(1) +
          " mm from top dead centre" +
          (lift ? " (assembled)" : "");
  }
  $("angle").oninput = $("lift").oninput = crank;
  $("inside").onclick = () => {
    $("part").selectedIndex = 11;
    $("part").onchange();
  };
  function refresh() {
    const i = $("part").selectedIndex - 1;
    if (i === 9) $("cut").ariaPressed = "true";
    $("cut").disabled = i === 9;
    $("cut").textContent =
      $("cut").ariaPressed === "true" ? "Reassemble" : "Explode";
    $("inside").hidden = i !== 9 && i !== -1;
    $("crankControls").hidden = assumptions.hidden = i !== 10;
    $("cut").parentElement.hidden = i === 10 || i === 12 || i >= firstSystem;
    sub.hidden = i !== 9;
    enter.hidden = ![4, 5, -1].includes(i);
    study.hidden = i !== 12;
    spacing.disabled = only.disabled = !scene;
    gears.hidden = i !== 13;
    $("solo").hidden = i >= 13;
    $("note").hidden = i === 12 || i >= firstSystem;
    $("angle").disabled = $("lift").disabled = !scene;
    $("corner").hidden = ![4, 5].includes(i);
    $("solo").disabled = i < 0 || !scene || i >= 13;
    if (i >= 13) $("solo").ariaPressed = "true";
    $("cut").disabled ||= !scene;
    if (i < 0) $("solo").ariaPressed = "false";
    $("note").textContent =
      components[i]?.[1] ??
      "Start at the front wing and follow the path of the air. Orbit by dragging, pan with two fingers or right drag, pinch or scroll to zoom.";
    scene?.inspect(
      i,
      components[i]?.[0],
      $("cut").ariaPressed === "true",
      $("solo").ariaPressed === "true",
      $("corner").value,
    );
    showSystem(i);
    if (i === 13) meshGears();
    if (i === 12) {
      showPiece();
    }
    if (i === 10) {
      $("view").selectedIndex = 0;
      crank();
    }
  }
  $("corner").onchange = refresh;
  $("part").onchange = () => {
    $("view").selectedIndex = 0;
    $("cut").ariaPressed = String($("part").selectedIndex >= 14);
    $("solo").ariaPressed = String(
      $("part").selectedIndex === 12 || $("part").selectedIndex >= 14,
    );
    refresh();
  };
  for (const b of [$("cut"), $("solo")])
    b.onclick = () => {
      b.ariaPressed = String(b.ariaPressed !== "true");
      refresh();
    };
  refresh();
}
// Qualitative section: vary the drawn gap independently of the full-scale mesh.
function floorSection(p, r) {
  const y = 77 - p.height * 0.35;
  return svg(
    "Illustrative underfloor section, rear at left and incoming flow at right",
    `<defs><linearGradient id="pressure"><stop stop-color="#444951"/><stop offset=".48" stop-color="#36ccff"/><stop offset=".83" stop-color="#36ccff"/><stop offset="1" stop-color="#444951"/></linearGradient></defs>
 <path d="M10 ${y - 25} Q76 ${y} 128 ${y} H230 Q256 ${y} 290 ${y - 14} V80 H10Z" fill="url(#pressure)" opacity="${r.load ? 0.55 : 0}"/>
 <path d="M10 ${y - 25} Q76 ${y} 128 ${y} H230 Q256 ${y} 290 ${y - 14}" fill="none" stroke="#bec5cf" stroke-width="5"/>
 <path d="M4 82H296" stroke="#aaa"/>
 <g font-size="12" fill="white"><text x="5" y="14">Diffuser</text><text x="196" y="25">${p.height} mm</text><text x="5" y="98">← Flow direction</text></g>`,
  );
}
function linkage(travel) {
  // Two parallel, rigid 350 mm arms shown at exaggerated displacement.
  const dy = travel * 5,
    dx = Math.sqrt(140 ** 2 - dy ** 2);
  return svg(
    "Illustrative parallel suspension links, front axle mean compression",
    `<g fill="none" stroke-width="5"><path stroke="#999" d="M36 8V96M${36 + dx} ${48 - dy}v36"/>
 <path stroke="#ff784e" d="M36 48l${dx} ${-dy}M36 84l${dx} ${-dy}"/>
 <path stroke="#66d9ff" stroke-width="2" d="M36 10L${36 + dx} ${84 - dy}"/></g>
 <text x="195" y="48" font-size="12" fill="white">${fmt(travel)} mm</text><text x="195" y="65" fill="white" font-size="11">mean bump</text>`,
  );
}
const speed = ["Speed", 220, 0, 340, 5, "km/h"];
function aerodynamics() {
  content.innerHTML =
    '<p>Double the speed. What happens to the force and the power needed to overcome drag?</p><div id="controls"></div><div id="result"></div><p>Blue section shading suggests reduced pressure in the throat and recovery toward the diffuser. The enlarged gap follows ride height. Blue paths suggest flow over the wing, floor and wake. Orange arrows show modeled loads. Schematic only, no CFD.</p>' +
    details(
      "Equations and limits",
      'q = ½ρv². Multiply by effective area C·A for force. Drag power = Fᴅv. The illustrative floor load peaks at 25 mm then drops as the gap closes. Wing incidence changes the front term only, plus a drag penalty. No stall or pitch solver. <a href="./apex-sources.json">Coefficients and sources</a>',
    );
  params(
    {
      speed,
      density: ["Air density", 1.2, 0.9, 1.4, 0.01, "kg/m³"],
      angle: ["Front incidence", 8, 0, 18, 1, "°"],
      height: ["Ride height", 38, 10, 90, 1, "mm"],
    },
    (p) => {
      const r = aero(p);
      overlay("flow", p, r);
      const path = (key) =>
        Array.from(
          { length: 35 },
          (_, i) =>
            i * 8.5 + "," + (86 - aero({ ...p, speed: i * 10 })[key] / 375),
        ).join(" ");
      $("result").innerHTML =
        rows([
          ["Dynamic pressure", fmt(r.q, 0) + " Pa"],
          ["Downforce", fmt(r.load, 0) + " N"],
          ["Floor contribution", fmt(r.floor, 0) + " N"],
          ["Front share", r.load ? fmt(r.balance) + "%" : "—"],
          ["Drag", fmt(r.resistance, 0) + " N"],
          ["Drag power", fmt(r.power) + " kW"],
        ]) +
        svg(
          "Downforce in orange and drag in blue versus speed",
          '<path d="M0 6V86H299" fill="none" stroke="#777"/><polyline fill="none" stroke="#ff774c" stroke-width="2" points="' +
            path("load") +
            '"/><polyline fill="none" stroke="#66d9ff" stroke-width="2" points="' +
            path("resistance") +
            '"/><path d="M' +
            p.speed * 0.85 +
            ' 6v80" stroke="white"/><g fill="white" font-size="11"><text x="4" y="13">30 kN</text><text y="99">0</text><text x="229" y="99">340 km/h</text></g>',
        ) +
        "Orange · downforce　 Blue · drag" +
        floorSection(p, r);
    },
  );
}
function mechanics() {
  content.innerHTML =
    '<p>Brake while turning right. Watch load move toward the front and outside tires.</p><div id="controls"></div><div id="result"></div>' +
    details(
      "Assumptions",
      "ΔF = mah/L longitudinally and maᵧh/t laterally. 800 kg, 46% front, 0.32 m center height, 3.3 m wheelbase, common 1.6 m track. Lateral transfer split by static load. No aero. Grip demand assumes μ = 1.6. Front dive is extra load divided by 90 N/mm per wheel. Heat ceiling assumes all translational energy goes to the brakes. Separate slow turn uses ideal Ackermann angles and free differential wheel speeds. Steering radius is independent of acceleration. The section exaggerates displacement 12.5× with equal 350 mm links, a telescoping guide in blue and no camber change. Disc heating assumes four equal 1.5 kg rotors, heat capacity 800 J/(kg·K), no cooling and equal energy split.",
    ) +
    link("experience=engineer", "Inspect wheel station");
  params(
    {
      braking: ["Braking", 0.8, 0, 1.4, 0.05, "g"],
      lateral: ["Right turn", 0.7, 0, 1.4, 0.05, "g"],
      speed,
      radius: ["Steering radius", 14, 6, 60, 1, "m"],
    },
    (p) => {
      const r = dynamics(p);
      overlay("suspension", p, r);
      $("result").innerHTML =
        rows([
          ["Front transfer", fmt(r.longitudinal, 0) + " N"],
          ["Left transfer", fmt(r.side, 0) + " N"],
          ...r.wheels.map((f, i) => [
            ["Front left", "Front right", "Rear left", "Rear right"][i],
            fmt(f, 0) + " N",
          ]),
          ["Grip demand", fmt(100 * r.grip, 0) + "%"],
          ["Front compression", fmt(r.travel) + " mm"],
          ["Full stop energy", fmt(r.energy) + " kJ"],
          ["Ideal disc rise", fmt(r.rise) + " K"],
          ["Brake power", fmt(r.power) + " kW"],
          ["Inner / outer steer", fmt(r.inner) + "° / " + fmt(r.outer) + "°"],
          ["Rear speed ratio", fmt(r.ratio, 2) + "×"],
        ]) +
        linkage(r.travel) +
        "Front linkage · motion exaggerated 12.5×" +
        (r.grip > 1
          ? "Demand exceeds the assumed friction limit. Loads show a requested maneuver."
          : "");
    },
  );
}
async function telemetry() {
  const token = revision;
  content.innerHTML = "<p>Opening Bahrain 2024 · lap 32…</p>";
  try {
    archive ??= prepareTelemetry(
      await (
        await fetch("./data/telemetry-bahrain-2024.json", {
          cache: "force-cache",
        })
      ).json(),
    );
    if (token !== revision) return;
    const [a, b] = archive,
      zones = brakingZones(a);
    content.innerHTML =
      '<p>OpenF1 · Bahrain 2024 · lap 32</p><div id="trace"></div><div id="controls"></div><select id="zone" aria-label="Leclerc brake onset"><option value="">Jump to braking event</option>' +
      zones
        .map(
          (z, i) =>
            '<option value="' +
            z.time +
            '">Brake ' +
            number(i) +
            " · " +
            fmt(z.time, 2) +
            " s</option>",
        )
        .join("") +
      '</select><div id="result"></div><div id="launch"></div>' +
      details(
        "Reading the traces",
        "LEC in orange, SAI in blue. The arrow above the car shows the sign and relative size of the Leclerc speed slope. Each driver starts at zero. Speed and throttle interpolate in time. Gear and binary brake hold the last sample. Speed slope uses ±0.4 s clipped at endpoints. Distances integrate speed by trapezoids and normalize to each total. Locations are approximate, unsuitable for precise racing lines.",
      );
    const locations = a.locations,
      xs = locations.map((r) => r.x),
      ys = locations.map((r) => r.y);
    const scale = Math.min(
      270 / (Math.max(...xs) - Math.min(...xs)),
      100 / (Math.max(...ys) - Math.min(...ys)),
    );
    const x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      pad = (300 - (Math.max(...xs) - x0) * scale) / 2;
    const point = (r) => [pad + (r.x - x0) * scale, 110 - (r.y - y0) * scale];
    const colors = ["#ff784e", "#69def9"];
    const outline = locations.map(point).join(" ");
    const trace = archive
      .map(
        (d, i) =>
          '<polyline fill="none" stroke="' +
          colors[i] +
          '" stroke-width="1.5" points="' +
          d.samples
            .map((r) => [r.progress * 300, 190 - r.speed * 0.2])
            .join(" ") +
          '"/>',
      )
      .join("");
    params(
      { time: ["Leclerc lap", lapTime, 0, a.duration, 0.001, "s"] },
      ({ time }) => {
        lapTime = time;
        const u = telemetryAt(a, time);
        if (!u) {
          overlay("replay", {}, { acc: null });
          $("result").textContent = "Gap in archive";
          $("trace").replaceChildren();
          $("launch").replaceChildren();
          return;
        }
        const t = timeAtProgress(b, u.progress),
          s = telemetryAt(b, t),
          acc = acceleration(a, time);
        overlay("replay", u, { acc });
        $("trace").innerHTML = svg(
          "Approximate same-distance positions and speed profiles by lap progress",
          '<polyline points="' +
            outline +
            '" fill="none" stroke="#90959e" stroke-width="3"/>' +
            archive
              .map((d, i) => {
                const [x, y] = point(locationAt(d, i ? t : time));
                return (
                  '<circle cx="' +
                  x +
                  '" cy="' +
                  y +
                  '" r="' +
                  (i ? 3 : 6) +
                  '" fill="' +
                  colors[i] +
                  '"/>'
                );
              })
              .join("") +
            trace +
            '<path d="M' +
            u.progress * 300 +
            ' 117V190" stroke="white"/><text fill="white" font-size="11" y="205">0–100% distance · 0–350 km/h</text>',
          210,
        );
        $("result").innerHTML = rows([
          ["LEC / SAI · km/h", fmt(u.speed, 0) + " / " + fmt(s?.speed, 0)],
          ["SAI − LEC", fmt(t - time, 3) + " s"],
          ["Gear · LEC / SAI", u.gear + " / " + (s?.gear ?? "—")],
          ["Throttle · %", fmt(u.throttle, 0) + " / " + fmt(s?.throttle, 0)],
          [
            "Brake",
            (u.brake ? "On" : "Off") +
              " / " +
              (s ? (s.brake ? "On" : "Off") : "—"),
          ],
          [
            "Speed slope · m/s²",
            fmt(acc, 2) + " / " + fmt(acceleration(b, t), 2),
          ],
        ]);
        $("launch").innerHTML = link(
          "experience=show&at=" + time,
          "Replay from here",
        );
      },
    );
    const seek = (value) => {
      const input = $("controls").querySelector("input");
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    $("zone").onchange = (e) => {
      if (e.target.value) seek(e.target.value);
    };
    const scrub = (e) => {
      const box = $("trace").getBoundingClientRect();
      seek(timeAtProgress(a, (e.clientX - box.left) / box.width));
    };
    $("trace").onpointerdown = (e) => {
      $("trace").setPointerCapture(e.pointerId);
      scrub(e);
    };
    $("trace").onpointermove = (e) => {
      if ($("trace").hasPointerCapture(e.pointerId)) scrub(e);
    };
  } catch {
    if (token === revision) {
      content.innerHTML =
        'Telemetry unavailable. <button id="retry">Retry</button>';
      $("retry").onclick = telemetry;
    }
  }
}
function operations() {
  content.innerHTML =
    '<p>Pit Stop Lab · simulated service</p><select id="scenario" aria-label="Pit scenario">' +
    Object.entries(SCENARIOS)
      .map(([key, s]) => '<option value="' + key + '">' + s.name + "</option>")
      .join("") +
    '</select><div id="result"></div><div id="launch"></div>' +
    link("experience=challenge", "Manual challenge");
  $("scenario").value = scenario;
  $("scenario").onchange = () => {
    scenario = $("scenario").value;
    const sim = simulate({ scenario }),
      r = sim.result,
      base = simulate().result;
    overlay("station", r, {});
    $("result").innerHTML =
      "<p>" +
      SCENARIOS[scenario].note +
      "</p>" +
      rows([
        [
          "Stationary",
          r.stationary === null ? "Held" : fmt(r.stationary, 3) + " s",
        ],
        [
          "vs coordinated",
          r.stationary === null
            ? "—"
            : fmt(r.stationary - base.stationary, 3) + " s",
        ],
        [
          "Service",
          r.serviceDuration === null ? "—" : fmt(r.serviceDuration, 3) + " s",
        ],
        ["Transit", fmt(r.transit, 3) + " s"],
        ["Race loss", r.raceLoss === null ? "—" : fmt(r.raceLoss, 3) + " s"],
        ["Critical corner", r.criticalCorner ?? "—"],
      ]) +
      rows(
        Object.entries(sim.stops.at(-1).corners).map(([key, c]) => [
          key + " · final event",
          fmt(c.events.at(-1).end - sim.stops.at(-1).stopAt, 3) + " s",
        ]),
      ) +
      "Corner times start at rest. The arrow marks the critical corner. Seed 42 · Local lane comparison against 55 m/s. A blocked release has no completion time.";
    $("launch").innerHTML = link(
      "scene=pit&scenario=" + scenario,
      "Watch this operation",
    );
  };
  $("scenario").onchange();
}
function strategy() {
  content.innerHTML =
    '<p>Leclerc against Sainz · lap 32. Can fresh tires pay back a stop over eight laps? An earlier stop attempts an undercut. Staying out longer attempts an overcut.</p><div id="controls"></div><button id="run">Compare 1,200 trials</button><div id="result" role="status"></div>' +
    link("experience=pitwall", "Open historical pit wall");
  let inputs;
  params(
    {
      transitLoss: ["Transit loss", 20, 5, 30, 1, "s"],
      traffic: ["Rejoin cost", 0, 0, 8, 0.5, "s"],
      rivalWait: ["Rival stop after", 2, 0, 7, 1, "laps"],
      scProbability: ["Neutralization chance", 0, 0, 1, 0.05, "fraction"],
    },
    (p) => {
      inputs = { ...p, lap: 32, scenario };
      $("result").textContent =
        "Service · " + SCENARIOS[scenario].name + " · assumed gap 2 s";
      worker?.terminate();
      $("run").disabled = false;
    },
  );
  $("run").onclick = () => {
    worker?.terminate();
    const fail = (message) => {
      $("run").disabled = false;
      $("result").textContent = message;
    };
    $("result").textContent = "Fitting pace and sampling stops…";
    $("run").disabled = true;
    try {
      worker = new Worker("./forecast-worker.js", { type: "module" });
    } catch {
      return fail("Worker unavailable. Use the pit wall.");
    }
    worker.onerror = () =>
      fail("Worker unavailable. Retry or open the pit wall.");
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      const r = data.result,
        e = r.evidence;
      $("run").disabled = false;
      $("result").innerHTML =
        "<strong>" +
        r.plans[0].label +
        "</strong> · best conditional rank, seed 42. " +
        r.warning +
        "<p>" +
        e.counts.accepted +
        " of " +
        e.counts.laps +
        " laps retained. Held-out MAE " +
        fmt(e.mae, 3) +
        " s vs " +
        fmt(e.baselineMae, 3) +
        " s for mean pace.</p><p>Δ vs staying out · P10 / median / P90 (s)</p>" +
        rows(
          r.plans.map((plan) => [
            plan.label,
            plan.relativeTime.map((x) => fmt(x)).join(" / "),
          ]),
        ) +
        '<a id="save" download="apex-forecast.json">Download model and trials summary</a>';
      if (download) URL.revokeObjectURL(download);
      download = URL.createObjectURL(
        new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
      );
      $("save").href = download;
    };
    worker.postMessage(inputs);
  };
}
function physiology() {
  const slope = archive && acceleration(archive[0], lapTime);
  const initial = slope < 0 ? Math.min(5, -slope / gravity) : 2;
  content.innerHTML =
    "<p>Hold the head steady under braking and a right turn. Orange shows apparent inertial force relative to the cockpit.</p>" +
    (slope < 0
      ? "<p>Braking initialized from the Leclerc speed slope at " +
        fmt(lapTime, 2) +
        " s, rounded to 0.1 g and capped at 5 g.</p>"
      : "") +
    '<div id="controls"></div><div id="result"></div>' +
    details(
      "Posture and restraint",
      "F = ma in the horizontal plane. Assume a restrained torso, upright head, 0.18 m vertical lever and no head support contact. External moment is a simplified demand. It cannot predict muscle forces, tissue loads or injury. Reaction distance assumes constant approach speed before braking.",
    ) +
    details(
      "Human performance",
      'The driver must keep the gaze stable while combining visual cues, steering feedback and radio calls. Sustained contractions can fatigue neck muscles. Heat adds a thermoregulatory demand alongside cardiovascular work. The delay slider is hypothetical. Heart rate, temperature and fatigue cannot be inferred from this lap. <a href="https://pubmed.ncbi.nlm.nih.gov/41708274/" target="_blank" rel="noreferrer">Read the physiology review</a>.',
    );
  params(
    {
      mass: ["Head + helmet", 6, 4, 8, 0.1, "kg"],
      braking: ["Braking", +initial.toFixed(1), 0, 5, 0.1, "g"],
      lateral: ["Right turn", 2, 0, 5, 0.1, "g"],
      delay: ["Response delay", 250, 100, 600, 10, "ms"],
      speed,
    },
    (p) => {
      const r = occupant(p);
      overlay("driver", p, r);
      $("result").innerHTML = rows([
        ["Inertial load", fmt(r.force) + " N"],
        ["External moment", fmt(r.moment) + " N·m"],
        ["Before braking", fmt(r.distance) + " m"],
      ]);
    },
  );
}
function engineering() {
  content.innerHTML =
    "<p>Change one assumption at a time. Hold the seed fixed, then compare the event log and the distribution of safe stops.</p>" +
    link("experience=engineer&scenario=" + scenario, "Open Pit Stop Lab") +
    link("experience=pitwall", "Validation and exports") +
    '<a href="./apex-sources.json" target="_blank">Source registry and coefficients ↗</a><a href="./MODEL.md" target="_blank">Simulation notes ↗</a><a href="./data/telemetry-bahrain-2024.json" download>Download Bahrain lap archive</a>';
}
function open(i, id = -1, initial) {
  revision++;
  worker?.terminate();
  chapter = i;
  lastOverlay = null;
  document.body.classList.add("active");
  panel.hidden = false;
  $("intro").hidden = true;
  $("views").hidden = !scene;
  $("index").textContent =
    number(i) +
    " / 08　" +
    [
      "Concept",
      "Reduced model",
      "Reduced model",
      "Archive + derived",
      "Simulation",
      "Conditional model",
      "Illustrative loads",
      "Experiments",
    ][i];
  const title = panel.querySelector("h2");
  title.textContent = chapters[i];
  $("next").textContent =
    i === 7 ? "Back to machine ↗" : chapters[i + 1] + " →";
  $("view").selectedIndex =
    { 1: 2, 2: 5, 3: 2, 4: 1, 5: 3, 6: 6, 7: 4 }[i] ?? 0;
  document.body.classList.toggle("machine", i === 0);
  scene?.chapter(i);
  [
    anatomy,
    aerodynamics,
    mechanics,
    telemetry,
    operations,
    strategy,
    physiology,
    engineering,
  ][i](id, initial);
  panel.scrollTop = 0;
  window.scrollTo(0, 0);
  title.focus({ preventScroll: true });
}
chapters.forEach((name, i) => {
  const button = document.createElement("button");
  button.innerHTML = "<span>" + number(i) + "</span>" + name;
  button.onclick = () => {
    dialog.close();
    open(i);
  };
  document.querySelector("nav").append(button);
});
$("menu").onclick = () => dialog.showModal();
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    location.href = "./apex.html";
  }
};
if (!document.fullscreenEnabled) {
  $("full").hidden = true;
}
$("prev").onclick = () => (chapter ? open(chapter - 1) : location.reload());
$("next").onclick = () => open((chapter + 1) % 8);
$("start").disabled = false;
$("systemsLink").onclick = () => open(0, firstSystem);
$("cornerLink").onclick = () => open(0, 12);
$("start").onclick = () => open(0);
$("view").onchange = (e) => scene?.overview(e.target.selectedIndex);
$("reset").onclick = () => {
  if (chapter === 0) {
    $("spread").value = 0;
    open(0);
  } else {
    $("view").selectedIndex = { 1: 2, 2: 5, 3: 2, 4: 1, 5: 3, 6: 6, 7: 4 }[
      chapter
    ];
    scene?.overview($("view").selectedIndex);
  }
};
$("backup").hidden = true;
const canvas = document.querySelector("canvas");
function fallback() {
  document.body.classList.remove("ready");
  $("views").hidden = true;
  scene = null;
  if (chapter === 0) $("part").onchange();
  $("status").innerHTML = 'Static car · <a href="./apex.html">Retry 3D</a>';
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  fallback();
});
canvas.addEventListener("webglcontextrestored", () => location.reload());
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    scene?.dispose();
    worker?.terminate();
    if (download) URL.revokeObjectURL(download);
  }
});
const timeout = setTimeout(fallback, 20000);
import("./studio.js")
  .then(({ studio }) => studio((i, item) => open(0, i, item)))
  .then((value) => {
    scene = value;
    document.body.classList.add("ready");
    if (chapter >= 0) {
      $("views").hidden = false;
      scene.chapter(chapter);
      if (chapter === 0) $("part").onchange();
      if (lastOverlay) scene.experiment(...lastOverlay);
    }
  })
  .catch(fallback)
  .finally(() => clearTimeout(timeout));
