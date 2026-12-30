// Original packaging study. All coordinates and travels here are in mm.
// X points to the driver's left, Y up, Z aft. No installation specifications.
export const systems = [
  [
    "Cockpit",
    "A contoured insert spreads contact load. Follow the six webbing runs from the release to the anchor points.",
  ],
  [
    "Steering controls",
    "The controls share a removable rim. Torque passes through a keyed hub while the central contacts carry signals.",
  ],
  [
    "Wiring & electronics",
    "Colour traces distinguish power, signal and return paths. Follow each branch to its connector. No live measurements.",
  ],
  [
    "Brake hydraulics",
    "The balance bar splits pedal effort between independent front and rear masters. In the ideal static limit p = F / A at each piston.",
  ],
  [
    "Fuel system",
    "Trace the path from cell to collector, lift stage, filter, pressure stage and both rails. The vent takes a separate route.",
  ],
  [
    "Hydraulic actuation",
    "A separate pump and accumulator supply the selector and clutch. The control block meters flow to each actuator.",
  ],
  [
    "Cooling & lubrication",
    "Parallel coolant cores and a separate dry-sump circuit carry heat out of the power unit.",
  ],
  [
    "Fastener index",
    "Each identifier refers to one modeled joint or retainer. Dimensions are illustrative. No torque or service specification.",
  ],
];
export const firstSystem = 15;
export const hardwareIndex = systems.length - 1;
export const parts = [],
  joints = [];
const black = 0x161a20,
  carbon = 0x303740,
  rubber = 0x212326,
  alloy = 0xbac1c6,
  steel = 0x646e79,
  gold = 0xd39848,
  red = 0xe4431b,
  blue = 0x187ac2,
  teal = 0x11ac9a,
  amber = 0xfba728,
  white = 0xd8d8cd,
  board = 0x135047;
const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1],
  neg = (v) => v.map((x) => (x === 0 ? 0 : -x)),
  both = [-1, 1],
  origin = [0, 0, 0];
const loop = (n, fn) => {
  for (let i = 0; i < n; i++) fn(i, (2 * Math.PI * i) / n);
};
const step = (p, a, d) => p.map((x, i) => x + a[i] * d);
let section = 0,
  part;
function group(name, move, description, home = move) {
  part = {
    id: parts.length,
    section,
    name,
    move,
    home,
    description,
    ops: [],
    routes: [],
  };
  parts.push(part);
}
function op(type, c, ...args) {
  part.ops.push([type, c, ...args]);
}
const box = (c, p, size, r = 1, rot = origin) => op("box", c, p, size, r, rot);
const shaft = (c, p, a, r, h, n = 20) => op("shaft", c, p, a, r, h, n);
const ring = (c, p, a, r, w) => op("ring", c, p, a, r, w);
const path = (c, r, ...pts) => op("tube", c, r, pts);
const plate = (c, xy, z, thick, holes = []) =>
  op("plate", c, xy, z, thick, holes);
function joint(name, p, a, d = 6, length = 3 * d, style = "socket") {
  joints.push({
    id: "J" + String(joints.length + 1).padStart(3, "0"),
    part: part.id,
    system: systems[section][0],
    name,
    p,
    a,
    d,
    length,
    style,
    source: "installation",
  });
}
function pattern(name, p, a, r, n, d = 5) {
  loop(n, (_, t) =>
    joint(
      name,
      step(
        step(p, a[0] ? Y : X, r * Math.cos(t)),
        a[2] ? Y : Z,
        r * Math.sin(t),
      ),
      a,
      d,
    ),
  );
}
function ferrule(p, a, r, c) {
  for (const [dist, k, l, m, n] of [
    [0, 1.7, 1.6, steel, 6],
    [1.2, 1.25, 0.9, c, 14],
    [2.1, 1.34, 0.4, alloy, 14],
    [3, 1.13, 1.4, rubber, 14],
  ])
    shaft(m, step(p, a, dist * r), a, k * r, l * r, n);
}
function route(from, to, c, r, ...pts) {
  part.routes.push({ from, to, points: pts, radius: r, color: c });
  path(c, r, ...pts);
  for (const chain of [pts, [...pts].reverse()]) {
    const [p, q] = chain,
      v = q.map((x, i) => x - p[i]),
      a = v.map((x) => x / Math.hypot(...v));
    ferrule(p, a, r, c === black ? gold : steel);
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const v = pts[i + 1].map((x, j) => x - pts[i - 1][j]);
    shaft(steel, pts[i], v, r * 1.18, 5, 12);
  }
}
function can(p, a, r, h, c = alloy) {
  shaft(c, p, a, r, h, 32);
  for (const s of both) {
    shaft(steel, step(p, a, s * (h / 2 - 4)), a, r + 1.8, 6, 32);
    ring(alloy, step(p, a, (s * h) / 2), a, r - 2, 1.5);
    shaft(black, step(p, a, s * (h / 2 + 1)), a, r * 0.62, 3);
    shaft(gold, step(p, a, s * (h / 2 + 6)), a, r * 0.36, 10, 6);
  }
}
function coil(c, p, a, r, pitch, turns) {
  op("coil", c, p, a, r, pitch, turns);
}
// Driver cell. A symmetric cross-section table forms a continuous seat shell.
group(
  "Moulded seat",
  [0, 0, 0],
  "A shaped composite shell carries the insert. The raised edges support the hips and shoulders.",
  [410, 430, -87],
);
const profile = [
  [-338, 322, 133, 42],
  [-280, 307, 153, 70],
  [-195, 281, 162, 82],
  [-112, 248, 174, 96],
  [2, 223, 183, 119],
  [84, 233, 181, 112],
  [144, 266, 164, 104],
  [180, 329, 159, 84],
  [221, 410, 177, 74],
  [254, 480, 195, 66],
  [275, 542, 193, 51],
  [288, 575, 164, 42],
];
op("seat", carbon, profile);
for (const s of both) {
  path(
    black,
    7,
    ...profile.map(([z, y, w, h]) => [
      s * w,
      y + h,
      z - Math.max(0, z - 110) * 0.36,
    ]),
  );
  for (const z of [-74, 78])
    box(carbon, [s * 151, 246, z], [25, 29, 35], 6, [0, 0, s * 0.18]);
  box(steel, [s * 151, 223, 3], [20, 33, 200], 6);
  for (const z of [-74, 78])
    joint("Seat rail", [s * 151, 206, z], neg(Y), 8, 38);
}
group(
  "Liner & head restraint",
  [0, 149, 97],
  "Segmented padding follows the pelvis, spine and shoulder line. Foam stiffness and occupant loads are unmodeled.",
  [410, 570, -40],
);
for (const [z, y, w, l, t] of [
  [-240, 319, 241, 158, 0.23],
  [-87, 269, 256, 151, 0.25],
  [49, 254, 274, 120, -0.12],
  [155, 337, 249, 147, -1.02],
  [204, 461, 279, 127, -1.22],
]) {
  box(rubber, [0, y, z], [w, 32, l], 14, [t, 0, 0]);
  for (const s of both)
    box(black, [s * w * 0.41, y + 9, z - 9], [16, 27, l * 0.9], 7, [t, 0, 0]);
}
box(black, [0, 641, 308], [219, 161, 69], 27, [-0.16, 0, 0]);
for (const s of both)
  box(carbon, [s * 181, 613, 237], [78, 114, 226], 29, [0, -s * 0.36, 0]);
group(
  "Six-point restraint",
  [0, 275, -70],
  "Two shoulder belts, two lap belts and two lower straps converge at the rotary buckle. The paths illustrate routing, not restraint fit.",
  [460, 702, -125],
);
for (const s of both) {
  for (const [w, pts] of [
    [
      46,
      [
        [s * 15, 380, -69],
        [s * 66, 473, 38],
        [s * 84, 579, 174],
        [s * 85, 586, 303],
      ],
    ],
    [
      51,
      [
        [s * 15, 380, -69],
        [s * 99, 358, -34],
        [s * 176, 307, 2],
      ],
    ],
    [
      28,
      [
        [s * 9, 373, -70],
        [s * 43, 314, -135],
        [s * 52, 276, -177],
      ],
    ],
  ]) {
    op("webbing", red, w, pts);
    for (const edge of [-1, 1]) op("stitch", white, w * edge, pts);
    const p = pts.at(-1);
    box(steel, p, [w + 11, 10, 36], 4);
    joint("Belt anchor", step(p, Y, 6), Y, 10, 36, "hex");
  }
  box(black, [s * 75, 530, 105], [56, 13, 44], 4, [-0.65, 0, 0]);
  for (const dz of [-12, 12])
    shaft(alloy, [s * 75, 535 - dz * 0.6, 105 + dz], X, 3, 54);
}
for (const [y, r, c] of [
  [380, 37, alloy],
  [386, 32, black],
  [393, 22, red],
])
  shaft(c, [0, y, -69], Y, r, 8);
box(white, [0, 400, -69], [47, 6, 10], 2);
group(
  "Pedal carriage",
  [0, 0, -160],
  "Twin pivoting levers share a rail. The brake lever acts on a balance bar and the throttle lever carries a position sensor.",
  [0, 296, -166],
);
box(carbon, [0, 269, -1094], [253, 16, 235], 7);
for (const s of both) {
  const x = s * 64;
  box(steel, [x, 284, -1100], [45, 17, 224], 5);
  for (const z of [-1190, -1012]) joint("Pedal track", [x, 294, z], Y);
  shaft(alloy, [x, 307, -1093], X, 15, 71);
  joint("Lever pivot", [x + 38, 307, -1093], X, 10, 80, "pin");
  for (const dx of [-10, 10])
    box(steel, [x + dx, 361, -1082], [7, 118, 25], 3, [0.19, 0, 0]);
  const w = s > 0 ? 33 : 26;
  plate(
    alloy,
    [
      [x - w, 393],
      [x - w + 6, 381],
      [x + w - 6, 381],
      [x + w, 398],
      [x + w, 469],
      [x - w, 469],
    ],
    -1064,
    9,
    Array.from({ length: 8 }, (_, i) => [
      x + (i % 2 ? 12 : -12),
      396 + Math.floor(i / 2) * 19,
      6,
    ]),
  );
  for (const y of [387, 461]) joint("Pedal face", [x, y, -1059], Z, 4);
}
group(
  "Column & universals",
  [0, 183, -56],
  "The column joins the steering hub to the rack through two articulated couplings.",
  [0, 315, -40],
);
path(
  steel,
  11,
  [0, 566, -355],
  [0, 524, -653],
  [0, 443, -1265],
  [0, 360, -1750],
);
for (const [z, y] of [
  [-418, 557],
  [-653, 524],
  [-1265, 443],
  [-1710, 367],
]) {
  shaft(black, [0, y, z], Z, 18, 43);
  for (const dz of [-12, 12]) ring(alloy, [0, y, z + dz], Z, 18, 2);
  joint("Column cross pin", [20, y, z], X, 8, 42, "pin");
}
section = 1;
group(
  "Control chassis",
  origin,
  "The perforated central plate carries the display and rotary inputs. The side apertures leave room for the fingers.",
  [0, 535, -286],
);
const outline = [
  [-119, -77],
  [-147, -45],
  [-147, 42],
  [-128, 72],
  [-68, 78],
  [68, 78],
  [128, 72],
  [147, 42],
  [147, -45],
  [119, -77],
  [61, -72],
  [41, -86],
  [-41, -86],
  [-61, -72],
];
const face = (u = 0) => outline.map(([x, y]) => [x, 566 + y + u]);
plate(carbon, face(), -330, 19, [
  [-110, 555, 28],
  [110, 555, 28],
  ...both.flatMap((s) => [
    [s * 120, 508, 3],
    [s * 120, 619, 3],
    [s * 67, 510, 3],
    [s * 67, 621, 3],
  ]),
]);
for (const s of both)
  for (const y of [510, 621]) {
    ring(steel, [s * 67, y, -320], Z, 4.6, 1.2);
    shaft(black, [s * 67, y, -340], Z, 6, 4, 6);
  }
for (const s of both) {
  for (const y of [508, 619]) joint("Hand grip", [s * 120, y, -319], Z, 4, 24);
  for (const y of [510, 621]) joint("Faceplate", [s * 67, y, -319], Z, 4, 20);
}
group(
  "Elastomer grips",
  [0, 0, 29],
  "Finger scallops and flared ends locate the hands while allowing thumb access.",
  [0, 535, -286],
);
for (const s of both) {
  path(
    black,
    20,
    [s * 99, 632, -327],
    [s * 136, 620, -322],
    [s * 147, 582, -320],
    [s * 145, 537, -320],
    [s * 124, 507, -325],
    [s * 96, 503, -327],
  );
  for (let i = 0; i < 4; i++)
    shaft(rubber, [s * 144, 539 + 17 * i, -320], Y, 20.5, 3);
}
group(
  "Display & shift lights",
  [0, 92, 96],
  "The display bezel protects an unpowered screen. The shift lamps are shown as physical lenses with no telemetry assigned.",
  [0, 558, -225],
);
box(black, [0, 591, -312], [136, 84, 16], 7);
box(0x20394a, [0, 591, -302], [116, 62, 5], 2);
for (let i = -7; i <= 7; i++)
  shaft(
    Math.abs(i) > 5 ? blue : Math.abs(i) > 2 ? red : teal,
    [8 * i, 638, -307],
    Z,
    3,
    7,
  );
for (const x of [-63, 63])
  for (const y of [556, 626]) joint("Display bezel", [x, y, -303], Z, 3, 12);
group(
  "Switches & rotaries",
  [0, -96, 130],
  "Momentary switches flank three indexed rotary selectors. Detents give the driver tactile position feedback.",
  [0, 502, -192],
);
for (let i = -1; i <= 1; i++) {
  const x = i * 43;
  shaft(black, [x, 519, -307], Z, 20, 26);
  loop(12, (j, a) =>
    shaft(
      white,
      [x + 18 * Math.cos(a), 519 + 18 * Math.sin(a), -293],
      Z,
      1,
      2,
      6,
    ),
  );
  loop(24, (_, a) =>
    shaft(
      rubber,
      [x + 13 * Math.cos(a), 519 + 13 * Math.sin(a), -289],
      Z,
      0.85,
      10,
      5,
    ),
  );
  shaft([amber, red, teal][i + 1], [x, 519, -289], Z, 13, 12, 24);
  box(black, [x, 525, -282], [3, 11, 2], 0.5);
}
for (const s of both)
  for (const [j, x, y] of [
    [0, 88, 616],
    [1, 111, 606],
    [2, 88, 591],
    [3, 84, 537],
    [4, 99, 516],
  ]) {
    shaft(black, [s * x, y, -314], Z, 11, 16);
    ring(alloy, [s * x, y, -307], Z, 9, 1);
    shaft([teal, red, white, amber, blue][j], [s * x, y, -303], Z, 8, 8);
  }
group(
  "Shift & clutch paddles",
  [0, 0, -114],
  "Upper and lower paddles pivot independently behind the grips. Each pivot is retained across its bracket.",
  [0, 535, -380],
);
for (const s of both)
  for (const t of both) {
    const y = 564 + t * 31;
    box(steel, [s * 64, y, -360], [17, 36, 37], 4);
    box(carbon, [s * 99, y, -381], [88, 36, 9], 4, [0, s * 0.21, t * s * 0.08]);
    joint("Paddle fulcrum", [s * 64, y + 19, -360], Y, 6, 40, "pin");
  }
group(
  "Spline & contacts",
  [0, 0, -230],
  "The splined coupling carries torque. A separate pin field carries electrical signals through the column.",
  [0, 535, -455],
);
// The signal pins face forward, opposite the display.
part.inspectFrom = [0.96, 0.46, -1];
for (const [z, r, h, c] of [
  [-348, 43, 15, steel],
  [-362, 35, 13, gold],
  [-391, 26, 48, black],
  [-417, 19, 6, steel],
])
  shaft(c, [0, 566, z], Z, r, h, 32);
loop(24, (_, a) =>
  box(
    alloy,
    [25 * Math.cos(a), 566 + 25 * Math.sin(a), -393],
    [4, 3, 37],
    0.5,
    [0, 0, a],
  ),
);
loop(12, (_, a) =>
  shaft(gold, [11 * Math.cos(a), 566 + 11 * Math.sin(a), -424], Z, 1.6, 10, 8),
);
pattern("Hub flange", [0, 566, -357], neg(Z), 36, 6, 5);
section = 2;
group(
  "Power distribution",
  [0, 0, 0],
  "A low-voltage distribution box divides the supply into separate protected branches. Colours identify function in this diagram.",
  [210, 295, -46],
);
box(black, [-291, 321, 33], [99, 71, 227], 9);
for (let i = 0; i < 6; i++) {
  const z = -49 + i * 32;
  box([red, amber, blue][i % 3], [-291, 365, z], [43, 27, 19], 3);
  for (const x of [-303, -279]) box(gold, [x, 382, z], [6, 9, 5], 1);
}
for (const x of [-326, -256])
  for (const z of [-65, 131]) joint("Distribution lid", [x, 357, z], Y, 4);
group(
  "Control unit & header",
  [0, 0, 0],
  "Fins increase the enclosure area exposed to cooling air. The keyed circular connectors group multiple conductors.",
  [185, 270, 0],
);
box(steel, [282, 340, 5], [112, 54, 263], 6);
for (let i = 0; i < 12; i++)
  box(black, [234 + i * 8.6, 375, 5], [4, 19, 236], 1);
for (const z of [-135, 145]) {
  for (const x of [252, 282, 312]) {
    shaft(steel, [x, 340, z], Z, 13, 18);
    ring(gold, [x, 340, z], Z, 12, 2);
    loop(7, (_, a) =>
      shaft(
        gold,
        [x + 7 * Math.cos(a), 340 + 7 * Math.sin(a), z + (z < 0 ? -1 : 1) * 10],
        Z,
        1,
        8,
        8,
      ),
    );
  }
}
for (const x of [232, 332])
  for (const z of [-119, 129]) joint("ECU housing", [x, 368, z], Y, 5);
group(
  "Logic board",
  [0, 165, 0],
  "The board layout shows packages, connector pads and routing layers. Traces are a layout illustration, not a functional electronic design.",
  [185, 394, 0],
);
box(board, [282, 347, 5], [98, 3, 241], 1);
for (let i = 0; i < 4; i++) {
  const z = -74 + i * 54;
  box(black, [281, 352, z], [32, 6, 32], 1);
  for (const s of both)
    for (let j = 0; j < 11; j++) {
      const x = 281 + s * 18;
      box(alloy, [x, 350, z - 12 + j * 2.4], [5, 2, 1.1], 0.2);
      path(
        gold,
        0.42,
        [x, 349, z - 12 + j * 2.4],
        [x + s * 9, 349, z - 12 + j * 2.4],
        [x + s * 19, 349, z - 6 + j * 2.4],
      );
    }
  for (const x of [240, 324])
    for (const k of [-1, 1]) box(steel, [x, 351, z + 12 * k], [7, 5, 9], 1);
}
for (const x of [239, 325])
  for (const z of [-108, 118]) shaft(gold, [x, 340, z], Y, 4, 12, 6);
for (const x of [239, 325])
  for (const z of [-108, 118]) joint("Board standoff", [x, 349, z], Y, 3, 10);
group(
  "Low-voltage supply",
  [0, 50, -15],
  "A red feed runs from the service disconnect to the distribution box. The black return closes the illustrated supply loop.",
  [0, 233, 0],
);
box(rubber, [-192, 316, 381], [85, 102, 185], 7);
for (const s of both) {
  const x = -192 + 24 * s;
  shaft(s > 0 ? red : black, [x, 379, 336], Y, 12, 25);
  joint("Battery terminal", [x, 394, 336], Y, 6, 20, "hex");
  route(
    s > 0 ? "Auxiliary pack" : "Distribution return",
    s > 0 ? "Distribution input" : "Pack negative",
    s > 0 ? red : black,
    6,
    ...(s > 0
      ? [
          [x, 380, 336],
          [-168, 417, 303],
          [-270, 397, 214],
          [-280, 340, 146],
        ]
      : [
          [-313, 340, 146],
          [-316, 356, 246],
          [-237, 423, 311],
          [x, 380, 336],
        ]),
  );
}
route(
  "Distribution output",
  "Control unit",
  red,
  6,
  [-258, 338, -81],
  [-218, 291, -139],
  [-61, 189, -185],
  [175, 193, -184],
  [252, 340, -143],
);
group(
  "Driver signal loom",
  [0, 150, 0],
  "Paired signal lines run from the column connector to the control unit. A separate sensor lead returns pedal position.",
  [36, 365, 0],
);
for (const s of both)
  route(
    "Column contact " + (s > 0 ? "A" : "B"),
    "Control header",
    s > 0 ? amber : teal,
    3.5,
    [s * 9, 566, -424],
    [s * 18, 539, -474],
    [135, 465 + s * 5, -485],
    [223 + s * 7, 411, -422],
    [272 + s * 8, 375, -240],
    [282 + s * 5, 340, -143],
  );
route(
  "Throttle transducer",
  "Control header",
  teal,
  5,
  [-76, 307, -1093],
  [-177, 313, -1033],
  [-183, 343, -628],
  [129, 219, -587],
  [302, 300, -350],
  [312, 340, -143],
);
group(
  "Engine branches",
  [0, 65, 148],
  "The trunk divides into six short injector leads. Each terminal sits at the electrical end of a modeled injector.",
  [85, 286, 0],
);
route(
  "Control header",
  "Engine junction",
  amber,
  8,
  [312, 340, 152],
  [284, 338, 355],
  [247, 311, 544],
  [0, 525, 614],
);
box(black, [0, 525, 614], [89, 34, 39], 6);
for (const s of both) {
  route(
    "Engine junction",
    s > 0 ? "Left injector trunk" : "Right injector trunk",
    amber,
    6,
    [s * 44, 525, 614],
    [s * 90, 556, 641],
    [s * 137, 556, 704],
    [s * 142, 556, 875],
    [s * 142, 556, 1010],
  );
  loop(3, (i) => {
    const z = 732 + i * 108 + s * 11;
    route(
      s > 0 ? "Left injector trunk" : "Right injector trunk",
      "Injector " + (s > 0 ? "L" : "R") + (i + 1),
      teal,
      3,
      [s * 142, 556, z],
      [s * 170, 529, z],
      [s * 163, 481, z],
    );
  });
}
group(
  "Wheel-speed pickups",
  [0, 0, 0],
  "Four separate pickup leads follow the suspension toward each upright. Their presence in the concept does not add wheel-speed channels to the archive.",
  [0, 208, 0],
);
for (const s of both)
  for (const a of both) {
    const z = a * 1650,
      x = s * (a > 0 ? 567 : 605);
    route(
      "Control unit",
      (a < 0 ? "Front " : "Rear ") + (s > 0 ? "left" : "right") + " pickup",
      0x437484,
      4,
      [282, 340, a < 0 ? -142 : 149],
      [s * 225, 373, a * 343],
      [s * 169, 367, a * 995],
      [s * 132, 409, z - 148 * a],
      [s * 395, 429, z - 73 * a],
      [x, 447, z],
    );
    shaft(black, [x, 447, z], X, 10, 29);
    joint("Pickup mount", [x, 458, z], Y, 4);
  }
section = 3;
group(
  "Balance bar",
  origin,
  "A transverse pivot splits pedal force. Changing the lever arms changes the split before the pressure is developed.",
  [0, 361, -65],
);
shaft(steel, [63, 363, -1120], X, 8, 137);
for (const x of [12, 114]) {
  box(alloy, [x, 363, -1130], [22, 34, 38], 4);
  joint("Master clevis", [x + 13, 363, -1121], X, 7, 29, "pin");
  shaft(steel, [x, 363, -1168], Z, 5, 65);
}
shaft(gold, [63, 363, -1120], X, 14, 30, 6);
for (const [k, x] of [12, 114].entries()) {
  const label = k ? "Rear" : "Front";
  group(
    label + " master",
    [k ? 94 : -94, 0, -32],
    label +
      " pressure circuit. The cut barrel reveals the plunger, return spring and elastomer seals. Fluid compressibility is omitted.",
    [k ? 144 : -144, 335, -205],
  );
  op("shell", steel, [x, 363, -1252], 18, 23, 127);
  for (const dz of [-48, 46]) ring(alloy, [x, 363, -1252 + dz], Z, 23, 3);
  shaft(steel, [x, 363, -1292], Z, 16, 17);
  shaft(gold, [x, 363, -1224], Z, 15, 47);
  for (const dz of [-15, 13]) ring(black, [x, 363, -1224 + dz], Z, 15, 2);
  coil(alloy, [x, 363, -1282], Z, 12, 5, 7);
  shaft(red, [x, 363, -1317], Z, 12, 13, 6);
  box(steel, [x, 363, -1190], [77, 27, 9], 3);
  for (const s of both)
    joint(label + " cylinder flange", [x + s * 32, 363, -1184], Z, 6, 21);
}
group(
  "Reservoirs",
  [0, 140, 0],
  "Separate gravity feeds replenish the two cylinders. The reservoirs are not pressurised accumulators.",
  [0, 407, -86],
);
for (const x of [12, 114]) {
  shaft(white, [x, 457, -1232], Y, 30, 79);
  shaft(black, [x, 500, -1232], Y, 32, 13, 32);
  loop(20, (_, a) =>
    shaft(
      steel,
      [x + 31 * Math.cos(a), 500, -1232 + 31 * Math.sin(a)],
      Y,
      1.8,
      10,
      6,
    ),
  );
  path(rubber, 6, [x, 420, -1232], [x, 404, -1235], [x, 386, -1241]);
}
for (const a of both) {
  const front = a < 0,
    z = a * 1650,
    x = front ? 12 : 114,
    c = front ? 0xdc4625 : 0x1976d1;
  group(
    front ? "Front circuit" : "Rear circuit",
    [0, front ? 70 : -46, 0],
    "A dedicated line splits at a tee. Flexible ends allow relative motion between chassis and calipers. Red denotes front and blue denotes rear.",
    [0, 265, 0],
  );
  const tee = [0, 399, z - a * 179];
  route(
    (front ? "Front" : "Rear") + " master",
    "Distribution tee",
    c,
    6,
    [x, 363, -1324],
    ...(front
      ? [[x, 384, -1382]]
      : [
          [168, 371, -1379],
          [209, 321, -1123],
          [243, 270, -433],
          [254, 238, 245],
          [198, 267, 995],
          [159, 337, 1370],
        ]),
    tee,
  );
  box(steel, tee, [66, 28, 32], 4);
  for (const s of both) {
    const end = [s * (front ? 670 : 632.5), 535, z];
    route(
      "Distribution tee",
      (front ? "Front" : "Rear") + (s > 0 ? " left" : " right") + " caliper",
      c,
      5.5,
      [s * 32, 399, tee[2]],
      [s * 123, 390, tee[2]],
      [s * 426, 395, z - a * 59],
      [s * 563, 454, z - a * 40],
      end,
    );
    shaft(gold, end, Y, 8, 18, 6);
    joint("Tee bracket", [s * 18, 414, tee[2]], Y, 4, 16);
  }
}
section = 4;
group(
  "Cell & seam",
  [-313, 0, 0],
  "A shaped flexible cell sits behind the driver. The open face is a teaching section cut. The shape does not establish usable capacity.",
  [-563, 358, 94],
);
const tank = [
  [-198, 211],
  [-180, 181],
  [180, 181],
  [198, 211],
  [194, 439],
  [132, 545],
  [-132, 545],
  [-194, 439],
];
plate(0x434339, tank, 546, 12);
for (let i = 0; i < tank.length; i++) {
  const [x, y] = tank[i],
    [u, v] = tank[(i + 1) % tank.length];
  box(
    0x655b40,
    [(x + u) / 2, (y + v) / 2, 477],
    [Math.hypot(u - x, v - y) + 4, 11, 145],
    3,
    [0, 0, Math.atan2(v - y, u - x)],
  );
  for (const z of [410, 533]) path(black, 4, [x, y, z], [u, v, z]);
}
group(
  "Baffles & collector",
  [0, 0, -124],
  "Internal partitions restrict slosh. Low pickups feed a small collector around the lift pump. The geometry is not a starvation analysis.",
  [-361, 340, 11],
);
for (const x of [-112, 112]) {
  box(0x887149, [x, 364, 477], [6, 290, 117], 2);
  for (const dz of [-52, 52]) box(gold, [x, 364, 477 + dz], [19, 286, 4], 1);
  route(
    x > 0 ? "Left cell pickup" : "Right cell pickup",
    "Collector",
    black,
    7,
    [x * 1.4, 205, 468],
    [x, 208, 468],
    [Math.sign(x) * 62, 224, 467],
  );
}
shaft(steel, [0, 223, 467], Y, 64, 59, 40);
ring(gold, [0, 254, 467], Y, 62, 4);
group(
  "Lift pump & strainer",
  [0, 119, 4],
  "The low-pressure stage draws from a screened collector and supplies the filter upstream of the pressure pump.",
  [-315, 484, 91],
);
can([0, 333, 467], Y, 34, 147);
for (let i = 0; i < 7; i++) ring(black, [0, 268 + 7 * i, 467], Y, 35, 2);
route("Collector", "Lift pump", black, 10, [0, 231, 467], [0, 259, 467]);
route(
  "Lift pump",
  "Cell outlet",
  amber,
  9,
  [0, 413, 467],
  [0, 456, 467],
  [0, 545, 467],
);
group(
  "Service flange & vent",
  [0, 215, -83],
  "The removable flange carries the feed and a distinct vent with an illustrative rollover valve. The vent is separate from the feed.",
  [-339, 549, 62],
);
op(
  "flange",
  steel,
  [0, 554, 467],
  Y,
  67,
  13,
  Array.from({ length: 12 }, (_, i) => [
    55 * Math.cos((i * Math.PI) / 6),
    55 * Math.sin((i * Math.PI) / 6),
    3.8,
  ]),
);
ring(black, [0, 548, 467], Y, 64, 3);
pattern("Service flange", [0, 562, 467], Y, 55, 12, 5);
shaft(blue, [0, 568, 467], Y, 16, 21, 6);
route(
  "Ullage",
  "Rollover valve",
  black,
  6,
  [29, 558, 467],
  [54, 617, 472],
  [104, 627, 472],
);
can([131, 627, 472], X, 15, 50);
route(
  "Rollover valve",
  "Vent outlet",
  black,
  6,
  [158, 627, 472],
  [171, 631, 544],
  [166, 671, 616],
);
group(
  "Filter & high stage",
  [175, 40, 64],
  "The filter precedes the high-pressure stage. A restriction consumes part of the available pressure difference.",
  [-25, 356, 65],
);
can([122, 579, 605], X, 25, 117);
for (let j = 0; j < 15; j++) ring(gold, [78 + 6 * j, 579, 605], X, 25, 1.6);
can([215, 498, 619], Y, 34, 107, steel);
route(
  "Cell outlet",
  "Filter",
  amber,
  8,
  [0, 579, 467],
  [0, 608, 543],
  [55, 579, 605],
);
route(
  "Filter",
  "High stage",
  amber,
  8,
  [185, 579, 605],
  [216, 580, 605],
  [215, 555, 619],
);
box(steel, [215, 498, 577], [102, 84, 9], 4);
for (const x of [178, 252])
  for (const y of [471, 525]) joint("Pump bracket", [x, y, 582], Z);
group(
  "Rails & injectors",
  [0, 130, 115],
  "Two rails distribute fuel to six injectors. The signal loom terminates at their upper sockets. No duty cycle or injection pressure is asserted.",
  [0, 310, 140],
);
route(
  "High stage",
  "Rail splitter",
  gold,
  6,
  [215, 439, 619],
  [169, 408, 630],
  [0, 421, 645],
);
shaft(steel, [0, 421, 645], X, 12, 289);
for (const s of both) {
  const x = s * 142;
  route(
    "Rail splitter",
    s > 0 ? "Left rail" : "Right rail",
    gold,
    7,
    [x, 421, 645],
    [x, 421, 685],
    [x, 421, 987],
  );
  for (let i = 0; i < 3; i++) {
    const z = 732 + i * 108 + s * 11;
    shaft(alloy, [x, 417, z], Y, 12, 67);
    for (const y of [398, 425, 446]) ring(black, [x, y, z], Y, 12, 2);
    shaft(gold, [x, 378, z], Y, 5, 17);
    box(black, [s * 153, 462, z], [30, 37, 21], 4);
    joint("Injector clamp", [s * 161, 431, z], Y, 5);
  }
}
section = 5;
group(
  "Tank & supply pump",
  origin,
  "This accessory circuit is separate from the brakes. The pump transfers fluid from the reservoir into the pressure manifold.",
  [231, 294, 102],
);
can([-235, 350, 993], Y, 50, 168, steel);
can([-234, 288, 1211], Z, 49, 137);
route(
  "Tank",
  "Pressure pump",
  black,
  11,
  [-235, 262, 993],
  [-245, 222, 1053],
  [-234, 288, 1138],
);
for (const z of [1159, 1261]) {
  ring(steel, [-234, 288, z], Z, 50, 4);
  joint("Pump saddle", [-234, 341, z], Y, 6);
}
group(
  "Gas accumulator",
  [-165, 93, 0],
  "A compressible gas volume stores energy when fluid enters. For a polytropic approximation pVⁿ is constant. No precharge is assumed.",
  [98, 483, 128],
);
can([-247, 451, 1207], Z, 50, 169, black);
for (const z of [1122, 1292]) op("dome", steel, [-247, 451, z], [50, 50, 29]);
ring(gold, [-247, 451, 1207], Z, 51, 3);
route(
  "Accumulator",
  "Valve block",
  blue,
  7,
  [-247, 451, 1321],
  [-250, 451, 1361],
  [-223, 396, 1402],
);
group(
  "Spool valve manifold",
  [0, 42, 103],
  "Solenoids position spools to send pressure to an actuator and return the displaced fluid to the tank.",
  [115, 323, 190],
);
box(steel, [-219, 336, 1434], [116, 122, 139], 8);
for (const z of [1397, 1434, 1471])
  for (const y of [309, 364]) {
    can([-292, y, z], X, 15, 53, black);
    shaft(gold, [-324, y, z], X, 9, 12, 6);
  }
for (const y of [289, 383])
  for (const z of [1380, 1488])
    joint("Manifold face", [-277, y, z], neg(X), 6, 26);
route(
  "Pressure pump",
  "Valve block",
  blue,
  8,
  [-234, 288, 1284],
  [-235, 304, 1319],
  [-230, 317, 1365],
);
route(
  "Valve block",
  "Return filter",
  black,
  8,
  [-185, 395, 1434],
  [-152, 447, 1382],
  [-144, 443, 1304],
);
group(
  "Selector & clutch rams",
  [0, -35, -116],
  "Two short-stroke rams act on the selector and clutch. The paired lines represent supply and return. Stroke and valve timing are illustrative.",
  [43, 225, 0],
);
for (const [i, z] of [1126, 1592].entries()) {
  const n = i ? "Selector" : "Clutch";
  can([-94, 308, z], X, 25, 130);
  shaft(alloy, [-11, 308, z], X, 10, 55);
  joint(n + " clevis", [11, 327, z], Y, 8, 38, "pin");
  for (const s of both)
    route(
      "Valve block",
      n + " port " + (s > 0 ? "A" : "B"),
      s > 0 ? blue : black,
      5,
      [-163, 326 + s * 21, 1434 + (i ? 37 : -37)],
      [-113, 376 + s * 20, 1434 + (i ? 90 : -119)],
      [-94 + s * 48, 335, z],
    );
}
section = 6;
group(
  "Coolant pump & jacket",
  origin,
  "A pump circulates coolant through the engine jacket. Both cores share the hot outlet and return manifold.",
  [0, 227, 5],
);
can([0, 259, 559], Z, 61, 88);
pattern("Pump cover", [0, 259, 513], neg(Z), 48, 8, 6);
for (const y of [281, 406]) shaft(steel, [0, y, 663], X, 19, 469);
route("Water pump", "Jacket inlet", blue, 15, [0, 259, 603], [0, 281, 663]);
group(
  "Heat exchangers",
  [0, 217, -101],
  "Closely spaced fins increase wetted area. In a lumped energy balance heat transfer is mass flow times specific heat times the coolant temperature change.",
  [0, 283, 0],
);
for (const s of both) {
  const x = s * 495;
  for (let i = 0; i < 53; i++)
    box(alloy, [x, 320, -262 + 12 * i], [64, 213, 2.4], 0.7);
  for (const y of [200, 440]) {
    box(steel, [x, y, 50], [78, 28, 677], 8);
    for (const z of [-251, 351])
      joint("Cooler bracket", [x + s * 40, y, z], [s, 0, 0], 6);
  }
  for (let i = 0; i < 9; i++) shaft(steel, [x, 218 + 25 * i, 50], Z, 6, 637);
  const n = s > 0 ? "Left core" : "Right core";
  route(
    "Jacket outlet",
    n,
    red,
    13,
    [s * 236, 406, 663],
    [s * 404, 431, 518],
    [x, 440, 383],
  );
  route(
    n,
    "Pump return",
    blue,
    13,
    [x, 200, 383],
    [s * 395, 204, 467],
    [s * 228, 227, 564],
    [s * 61, 259, 559],
  );
}
group(
  "Dry sump & scavenge",
  [0, -32, 133],
  "A shallow pan feeds the scavenge stage. The separate tank provides space for returning oil to release entrained gas.",
  [-7, 215, 72],
);
can([259, 373, 1064], Y, 55, 213);
for (const z of [729, 809, 889]) can([191, 213, z], Z, 36, 71, steel);
route(
  "Sump pickup",
  "Scavenge bank",
  gold,
  10,
  [79, 148, 822],
  [133, 144, 761],
  [191, 212, 692],
);
route(
  "Scavenge bank",
  "Oil tank",
  gold,
  10,
  [191, 213, 931],
  [271, 273, 963],
  [304, 434, 1014],
  [259, 481, 1064],
);
group(
  "Oil filter & gallery",
  [161, 39, 44],
  "Oil from the tank passes through the pressure stage and filter to a gallery along the crankcase.",
  [105, 291, 35],
);
can([254, 280, 682], Y, 38, 113, black);
can([282, 229, 877], Z, 36, 72);
route("Oil tank", "Oil pump", gold, 9, [259, 259, 1064], [282, 229, 915]);
route(
  "Oil pump",
  "Oil filter",
  gold,
  9,
  [282, 229, 839],
  [283, 191, 780],
  [254, 219, 682],
);
route(
  "Oil filter",
  "Main gallery",
  gold,
  9,
  [254, 342, 682],
  [190, 353, 640],
  [116, 240, 640],
  [116, 241, 1017],
);

// Secondary services. Keep existing group and attachment identifiers stable.
section = 0;
group(
  "Side switch panel",
  [182, 125, 44],
  "The cockpit switch pod houses guarded control inputs, a rotary isolator and a low-voltage harness connector.",
  [676, 286, -123],
);
box(carbon, [205, 423, -186], [66, 49, 238], 8);
for (const x of [181, 229])
  for (const z of [-292, -80]) joint("Switch pod face", [x, 449, z], Y, 4);
for (const z of [-263, -222, -181]) {
  shaft(steel, [205, 450, z], Y, 10, 10, 6);
  shaft(alloy, [205, 466, z], Y, 3, 24);
  for (const x of [190, 220]) box(steel, [x, 460, z], [3, 27, 28], 1);
}
shaft(red, [205, 459, -122], Y, 20, 24, 30);
box(white, [205, 473, -122], [8, 5, 28], 1);
shaft(steel, [205, 423, -56], Z, 16, 21);
group(
  "Suppression bottle",
  [-180, -55, 0],
  "A separate bottle, valve and nozzle illustrate packaging of the suppression system. No discharge, coverage or safety performance is simulated.",
  [-414, 167, -163],
);
can([-168, 292, -626], Z, 46, 275, red);
for (const z of [-705, -547]) {
  ring(steel, [-168, 292, z], Z, 47, 5);
  box(steel, [-168, 241, z], [129, 9, 23], 3);
  for (const x of [-223, -113]) joint("Bottle saddle", [x, 248, z], Y, 6);
}
shaft(gold, [-168, 292, -464], Z, 14, 33, 6);
route(
  "Bottle valve",
  "Cockpit nozzle",
  alloy,
  4,
  [-168, 292, -448],
  [-216, 327, -406],
  [-206, 431, -298],
);
shaft(steel, [-206, 431, -298], Y, 8, 20, 6);
section = 2;
group(
  "Auxiliary harness",
  [98, 230, 26],
  "Independent loom branches connect the driver switch pod, fuel pumps, brake line sensors and rear warning light. No values are synthesized.",
  [0, 441, 0],
);
route(
  "Switch pod",
  "Distribution input",
  teal,
  5,
  [205, 423, -45],
  [171, 381, -12],
  [20, 204, 12],
  [-192, 219, 25],
  [-241, 312, 29],
);
route(
  "Distribution box",
  "Lift pump socket",
  red,
  5,
  [-271, 337, 145],
  [-238, 372, 267],
  [-89, 481, 345],
  [-29, 554, 467],
);
shaft(black, [-29, 554, 467], Y, 10, 26);
route(
  "Distribution box",
  "Pressure pump socket",
  red,
  5,
  [-300, 348, 145],
  [-256, 380, 329],
  [-56, 563, 633],
  [191, 527, 618],
);
for (const x of [12, 114]) {
  const dest = x === 12 ? "Front sensor" : "Rear sensor";
  route(
    "Sensor header",
    dest,
    teal,
    3,
    [x === 12 ? 268 : 284, 346, -136],
    [x + 170, 376, -473],
    [x + 87, 387, -1110],
    [x, 411, -1294],
  );
}
route(
  "Distribution box",
  "Rear warning light",
  red,
  4,
  [-328, 349, 146],
  [-293, 387, 454],
  [-290, 417, 857],
  [-215, 405, 1540],
  [-114, 365, 1930],
  [0, 340, 2115],
);
group(
  "Valve drivers",
  [-85, 120, 40],
  "The control harness fans out to the six solenoid coils on the valve manifold. Adjacent leads share a protected junction.",
  [0, 390, 177],
);
route(
  "Control unit",
  "Valve junction",
  amber,
  6,
  [252, 340, 154],
  [195, 223, 454],
  [0, 192, 604],
  [-187, 227, 951],
  [-308, 441, 1295],
);
box(black, [-308, 441, 1295], [89, 45, 62], 5);
for (const x of [-342, -274]) joint("Valve junction", [x, 464, 1295], Y, 4);
for (const z of [1397, 1434, 1471])
  for (const y of [309, 364]) {
    const k = (z - 1397) / 37 + (y === 364 ? 3 : 0);
    route(
      "Valve junction",
      "Solenoid " + (k + 1),
      teal,
      3,
      [-337 + 12 * k, 436, 1326],
      [-356 - 8 * k, 419, 1361],
      [-359 - 7 * k, y + 18, z],
      [-330, y, z],
    );
  }
section = 3;
group(
  "Pressure transducers",
  [-42, 110, -50],
  "A sensing port on each cylinder feeds an electrical transducer. These modeled sensors provide no historical brake-pressure channel.",
  [0, 486, -120],
);
for (const x of [12, 114]) {
  shaft(gold, [x, 389, -1294], Y, 10, 19, 6);
  shaft(steel, [x, 403, -1294], Y, 13, 19);
  shaft(black, [x, 413, -1294], Y, 10, 8);
  ring(gold, [x, 392, -1294], Y, 10, 1.5);
  ring(alloy, [x, 406, -1294], Y, 13, 1);
  loop(3, (_, a) =>
    shaft(
      gold,
      [x + 4 * Math.cos(a), 422, -1294 + 4 * Math.sin(a)],
      Y,
      0.9,
      12,
      8,
    ),
  );
}
section = 4;
group(
  "Filler & check valve",
  [-204, 140, -148],
  "The illustrated filler neck, cap and one-way valve lead into the cell, independently of the vent and engine feed.",
  [-442, 436, 0],
);
// Look through the window in the check valve from the cell side.
part.inspectFrom = [1, 0.24, 0.47];
plate(
  steel,
  [
    [-188, 313],
    [-85, 313],
    [-85, 413],
    [-188, 413],
  ],
  405,
  9,
  [[-137, 363, 34]],
);
// Section through the inlet, showing a seated poppet and its return spring.
op("shell", steel, [-137, 363, 442], 27, 31, 66);
ring(black, [-137, 363, 413], Z, 21, 3);
shaft(alloy, [-137, 363, 418.5], Z, 24, 5);
shaft(steel, [-137, 363, 445], Z, 4, 48);
coil(gold, [-137, 363, 422], Z, 12, 6, 7);
ring(steel, [-137, 363, 467], Z, 25, 3);
shaft(steel, [-137, 363, 466], Z, 15, 4);
shaft(steel, [-137, 363, 466], X, 2, 52);
pattern("Filler plate", [-137, 363, 400], neg(Z), 42, 8, 5);
route(
  "Filler neck",
  "Cell inlet",
  rubber,
  23,
  [-230, 569, 385],
  [-209, 503, 333],
  [-144, 412, 340],
  [-137, 363, 399],
);
shaft(alloy, [-230, 584, 385], Y, 42, 38, 32);
shaft(black, [-230, 606, 385], Y, 43, 13, 32);
loop(18, (_, a) =>
  shaft(
    steel,
    [-230 + 41 * Math.cos(a), 607, 385 + 41 * Math.sin(a)],
    Y,
    3,
    12,
    8,
  ),
);
group(
  "Bypass regulator",
  [202, 45, -22],
  "The concept routes excess supply back to the cell through a separate bypass regulator. No pressure set point or valve calibration is assumed.",
  [96, 469, -130],
);
can([189, 557, 835], Y, 24, 75);
route(
  "Left rail",
  "Bypass regulator",
  gold,
  5,
  [142, 421, 835],
  [182, 465, 835],
  [189, 517, 835],
);
route(
  "Regulator return",
  "Cell return",
  amber,
  5,
  [189, 604, 835],
  [161, 616, 696],
  [106, 590, 506],
  [36, 561, 473],
);
box(steel, [189, 559, 805], [78, 48, 7], 3);
for (const x of [157, 221]) joint("Regulator bracket", [x, 559, 810], Z, 5);
section = 5;
group(
  "Pressure relief & return filter",
  [112, 156, 86],
  "The relief path bypasses the actuator circuit. Return flow passes through a filter before re-entering the reservoir.",
  [215, 412, 155],
);
can([-144, 443, 1260], Z, 22, 88);
box(steel, [-143, 415, 1260], [91, 8, 73], 3);
for (const x of [-180, -106]) joint("Filter cradle", [x, 420, 1260], Y, 5);
can([-263, 426, 1490], X, 18, 75, gold);
route(
  "Valve block",
  "Relief inlet",
  blue,
  6,
  [-246, 396, 1473],
  [-238, 406, 1490],
  [-221, 426, 1490],
);
route(
  "Relief outlet",
  "Return filter",
  black,
  6,
  [-304, 426, 1490],
  [-326, 483, 1400],
  [-202, 464, 1334],
  [-144, 443, 1308],
);
route(
  "Return filter",
  "Reservoir",
  black,
  7,
  [-144, 443, 1212],
  [-162, 448, 1109],
  [-211, 430, 1042],
);
// Joint coordinates are in the installed reference frame. Separate alternative
// representations so the simplified GLB brake never counts as a second rotor.
function site(
  system,
  source,
  name,
  p,
  a,
  d = 6,
  length = 3 * d,
  style = "socket",
  mount = "",
) {
  joints.push({
    id: "J" + String(joints.length + 1).padStart(3, "0"),
    system,
    source,
    name,
    p,
    a,
    d,
    length,
    style,
    mount,
  });
}
for (const s of both) {
  const side = [s, 0, 0];
  const skin = (name, p, a, d = 5, mount = "") =>
    site("Body & aero", "attachment", name, p, a, d, 3 * d, "socket", mount);
  for (const [y, z] of [
    [122, -2474],
    [179, -2340],
    [231, -2200],
    [281, -2100],
  ])
    skin("Front endplate", [s * 913, y, z], side, 5, "Front_endplate_" + s);
  for (const [y, z] of [
    [936, 2028],
    [1030, 2152],
    [1111, 2263],
  ])
    skin("Rear endplate", [s * 628, y, z], side, 5, "Rear_endplate_" + s);
  for (const z of [2110, 2170])
    skin(
      "Rear wing stay",
      [s * 200, 917, z],
      Y,
      8,
      "Bodywork_Rear_wing_Carbon_twill",
    );
  for (const z of [-565, -411, -237, -61, 138, 304])
    skin("Floor rail", [s * (Math.abs(z) > 450 ? 730 : 780), 147, z], Y, 6);
  for (const z of [520, 1320])
    site(
      "Body & aero",
      "GLB",
      "Engine cover catch",
      [s * 251, 555, z],
      side,
      8,
      18,
      "socket",
      "Engine_cover",
    );
  for (const z of [-475, -170, 153, 393])
    skin("Sidepod return", [s * 294, 313, z], neg(side), 5, "Sidepod_" + s);
  for (const z of [-591, -541])
    skin("Mirror base", [s * 414, 586, z], Y, 5, "Mirror_" + s);
  for (const z of [-632, 389])
    skin(
      "Halo foot",
      [s * (z < 0 ? 14 : 194), 604, z],
      Y,
      10,
      "Bodywork_Halo_Carbon_twill",
    );
  for (const y of [315, 472, 555])
    skin("Nose bulkhead", [s * 181, y, -612], neg(Z), 8, "Nose");
  for (const z of [1330, 1690, 1930])
    for (const x of [160, 320])
      skin("Diffuser rail", [s * x, 160 + (z - 1330) * 0.14, z], Y, 5);
  const strut = (name, p, a, d, length, style = "hex") =>
    site("Suspension", "front structure", name, p, a, d, length, style);
  for (const y of [310, 430])
    loop(6, (i) => {
      const z = -1340 + i * 117;
      strut(
        "Spine flange",
        [s * (101 * (1 + 0.00048 * (z + 1800)) + 13), y, z],
        side,
        10,
        27,
      );
    });
  for (const z of [-1880, -1420, -610])
    for (const y of [298, 387])
      strut(
        "Bulkhead lug",
        [s * (126 * (1 + 0.00048 * (z + 1800)) + 24), y, z],
        side,
        12,
        39,
      );
  for (const y of [196, 286])
    strut("Wing pylon", [s * 75, y, -2320], Y, 14, 41);
  for (const z of [-1360, -695])
    strut("Damper eye", [s * 89 + 40, 470, z], X, 16, 80, "pin");
  const engine = (name, p, a, d = 8, length = 3 * d) =>
    site("V6 & drive", "driveline", name, p, a, d, length, "hex");
  loop(10, (i) => engine("Sump rail", [s * 105, 182, 640 + i * 44], Y));
  for (const x of [128, 215])
    engine("Cam gear", [s * x, 490, 592], neg(Z), 12, 32);
  for (const x of [110, 230])
    loop(7, (i) => engine("Cam cover", [s * x, 553, 640 + i * 66], Y, 7));
  for (const z of [1420, 1880])
    for (const y of [274, 486])
      site(
        "Suspension",
        "attachment",
        "Rear inboard pivot",
        [s * 171, y, z],
        side,
        12,
        61,
        "pin",
      );
  for (const f of [true, false]) {
    const name = (f ? "F" : "R") + (s > 0 ? "L" : "R"),
      z = f ? -1650 : 1650,
      x = f ? 800 : 762.5,
      b = x - 130;
    const base = (label, dx, y, dz, d, l, style = "hex") =>
      site(
        name + " · installed",
        "GLB",
        label,
        [s * b + dx, 355 + y, z + dz],
        side,
        d,
        l,
        style,
      );
    base(
      "Captive wheel nut",
      s * (130 + (f ? 153 : 200.5)),
      0,
      0,
      46,
      41,
      "nut",
    );
    loop(8, (_, t) =>
      base("Brake bell", s * 35, 82 * Math.sin(t), 82 * Math.cos(t), 7, 19),
    );
    for (const k of both)
      for (const y of [-64, 0, 64])
        site(
          name + " · installed",
          "GLB",
          "Caliper cap",
          [s * b + k * 70, 355 + y, z + 153],
          [k, 0, 0],
          8,
          24,
          "hex",
        );
    // Local corner +Z points outboard. Local +X is −Z on the left.
    const corner = (label, u, y, w, d, l, type = "hex", dir = 1) =>
      site(
        name + " · section",
        "corner",
        label,
        [s * (b + w), 355 + y, z - s * u],
        [s * dir, 0, 0],
        d,
        l,
        type,
      );
    loop(12, (_, t) =>
      corner(
        "Rotor bobbin",
        101 * Math.cos(t),
        101 * Math.sin(t),
        16,
        8,
        39,
        "bobbin",
      ),
    );
    loop(6, (_, t) =>
      corner(
        "Drive stud",
        55 * Math.cos(t),
        55 * Math.sin(t),
        -44,
        12,
        83,
        "pin",
        -1,
      ),
    );
    for (const k of both) {
      corner("Carrier pin", 0, k * 132, -101, 14, 56, "pin", -1);
      corner("Pad pin", 51 * k, 182, 91, 8, 178, "pin");
      for (const u of [-53, 0, 53])
        corner("Piston cap", u, u ? 134 : 146, k * 87, 7, 22, "hex", k);
      for (const u of [-79, 79])
        corner("Caliper bridge", u, 114, k * 85, 8, 29, "socket", k);
    }
  }
}
loop(10, (_, a) =>
  site(
    "V6 & drive",
    "driveline",
    "Clutch cover",
    [98 * Math.cos(a), 245 + 98 * Math.sin(a), 1065],
    neg(Z),
    8,
    50,
    "hex",
  ),
);
loop(8, (_, a) =>
  site(
    "V6 & drive",
    "driveline",
    "Flywheel",
    [
      21 * Math.sin(a + (26 * Math.PI) / 180),
      245 + 21 * Math.cos(a + (26 * Math.PI) / 180),
      1050.5,
    ],
    Z,
    4,
    16,
    "hex",
  ),
);
// Register physical terminal collars even when several leads share a header.
// Anchor each record at its own ferrule, just beyond the mating face.
for (const p of parts)
  for (const [k, r] of p.routes.entries()) {
    for (const [i, chain] of [r.points, [...r.points].reverse()].entries()) {
      const [q, v] = chain,
        delta = v.map((x, j) => x - q[j]);
      const axis = delta.map((x) => x / Math.hypot(...delta));
      const electrical = p.section === 2;
      joints.push({
        id:
          "T" +
          String(p.id).padStart(2, "0") +
          "-" +
          String(k + 1).padStart(2, "0") +
          (i ? "B" : "A"),
        part: p.id,
        system: systems[p.section][0],
        source: "terminal",
        name: (i ? r.to : r.from) + (electrical ? " collar" : " union"),
        p: step(q, axis, r.radius),
        a: axis,
        d: 2 * r.radius,
        length: 4 * r.radius,
        style: electrical ? "collar" : "union",
      });
    }
  }
export function manifest() {
  return {
    version: 1,
    units: "mm",
    frame:
      "+X left, +Y up, +Z aft. p is the head datum, a the outward unit axis.",
    limitations:
      "Authored concept. Estimated datums and sizes, no torque ratings. Section and installed variants are alternatives. Seals, internal electronics and bonded seams excluded.",
    parts: parts.map(({ ops, ...p }) => ({
      ...p,
      system: systems[p.section][0],
    })),
    joints,
  };
}
