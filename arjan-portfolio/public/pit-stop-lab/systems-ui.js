import {
  parts,
  joints,
  systems,
  firstSystem,
  hardwareIndex,
  manifest,
} from "./systems.js";
export function systemPanel(host, select, getScene, initial) {
  const stage = document.createElement("section");
  stage.id = "systemStudy";
  stage.innerHTML =
    '<div class="row"><button id="allSystems">Systems</button><button id="allJoints">Fasteners</button></div><div id="systemMenu"></div><div id="systemBody"><select id="family" aria-label="Fastener family"></select><select id="member" aria-label="Assembly detail"></select><div class="row"><button id="prevItem" aria-label="Previous detail">←</button><button id="single"></button><button id="nextItem" aria-label="Next detail">→</button></div><label id="sepLabel">Separation <output id="sepAmount"></output><input id="systemSpread" type="range" value="100" min="0" max="100"></label><p role="status" id="systemNote"></p><div id="connections"></div><button id="inventory">Download assembly index ↓</button></div>';
  host.after(stage);
  const el = (id) => stage.querySelector("#" + id),
    member = el("member"),
    family = el("family"),
    solo = el("single"),
    spread = el("systemSpread"),
    menu = el("systemMenu");
  let section = -1,
    only = false,
    route = null;
  const map = () => section === hardwareIndex;
  const choose = (s, id) => {
    initial = id;
    el("allSystems").ariaExpanded = "false";
    select.selectedIndex = firstSystem + s + 1;
    section = -1;
    select.onchange();
    menu.hidden = true;
  };
  menu.hidden = true;
  systems.slice(0, -1).forEach(([name], i) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => choose(i);
    menu.append(button);
  });
  el("allSystems").onclick = () => {
    menu.hidden = !menu.hidden;
    el("allSystems").ariaExpanded = String(!menu.hidden);
  };
  el("allJoints").onclick = () => choose(hardwareIndex);
  el("inventory").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(manifest(), null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "apex-assembly-index.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  function fill(id) {
    member.replaceChildren();
    if (map()) {
      joints.forEach((j, i) => {
        if (!family.value || family.value === j.system)
          member.add(new Option(j.id + " · " + j.name, i));
      });
    } else {
      member.add(new Option("Complete assembly", -1));
      parts.forEach((p) => {
        if (p.section === section) member.add(new Option(p.name, p.id));
      });
    }
    if (id !== undefined) member.value = id;
    if (member.selectedIndex < 0) member.selectedIndex = 0;
  }
  function draw(fit = true) {
    const item = +member.value,
      scene = getScene();
    if (route && !parts[item]?.routes.includes(route)) route = null;
    if (route) only = true;
    if (item < 0) only = false;
    solo.disabled = !scene;
    solo.textContent = map()
      ? only
        ? "Locate on car"
        : "Inspect stack"
      : only
        ? "Show assembly"
        : "Isolate";
    if (route) solo.textContent = "All lines";
    solo.ariaPressed = String(only);
    el("sepLabel").hidden = !!route || (map() && !only);
    el("sepAmount").textContent = spread.value + "%";
    spread.disabled = !scene;
    const links = el("connections");
    links.replaceChildren();
    const p = parts[item],
      j = joints[item];
    const note = el("systemNote");
    if (map()) {
      note.textContent =
        j.system +
        " · " +
        j.source +
        " · " +
        j.style +
        " · Ø " +
        j.d +
        " × " +
        j.length +
        " mm. " +
        (only
          ? "Illustrative joint section. Mating pieces and retention features are schematic."
          : "Selected point in orange. " + systems[section][1]);
      const xyz = document.createElement("p");
      xyz.textContent =
        "X / Y / Z  ·  " + j.p.map((v) => +v.toFixed(1)).join(" / ") + " mm";
      links.append(xyz);
      if (j.part !== undefined) {
        const b = document.createElement("button");
        b.textContent = "View " + parts[j.part].name + " ↗";
        b.onclick = () => choose(parts[j.part].section, j.part);
        links.append(b);
      }
    } else {
      note.textContent = p?.description ?? systems[section][1];
      if (route)
        note.textContent =
          route.from +
          " → " +
          route.to +
          " · isolated route, illustrated Ø " +
          2 * route.radius +
          " mm";
      const subset = p ? [p] : parts.filter((x) => x.section === section);
      const subsetIDs = new Set(subset.map((x) => x.id));
      const locations = joints.filter((x) => subsetIDs.has(x.part));
      if (locations.length) {
        const b = document.createElement("button");
        b.textContent = "Inspect " + locations.length + " retainers ↗";
        b.onclick = () => choose(hardwareIndex, joints.indexOf(locations[0]));
        links.append(b);
      }
      for (const c of subset)
        for (const r of c.routes) {
          const b = document.createElement("button");
          b.textContent = r.from + " → " + r.to;
          b.ariaPressed = String(route === r);
          b.onclick = () => {
            member.value = c.id;
            only = true;
            route = r;
            draw();
          };
          links.append(b);
        }
    }
    scene?.system(
      {
        section,
        item,
        only,
        route,
        category: family.value,
        t: +spread.value / 100,
      },
      fit,
    );
  }
  family.onchange = () => {
    fill();
    draw();
  };
  member.onchange = () => draw();
  for (const [id, d] of [
    ["prevItem", -1],
    ["nextItem", 1],
  ])
    el(id).onclick = () => {
      const start = map() ? 0 : 1,
        n = member.length - start;
      member.selectedIndex =
        member.selectedIndex < start
          ? d > 0
            ? start
            : member.length - 1
          : start + ((member.selectedIndex - start + d + n) % n);
      draw();
    };
  solo.onclick = () => {
    route = null;
    if (+member.value < 0) member.selectedIndex = 1;
    only = !only;
    draw();
  };
  spread.oninput = () => draw(false);
  spread.onchange = () => draw();
  stage.addEventListener("pick", (e) => {
    const { section: s, item } = e.detail;
    if (s !== section) {
      choose(s, item);
      return;
    }
    member.value = item;
    draw(false);
  });
  return (i) => {
    stage.hidden = ![2, -1].includes(i) && i < firstSystem;
    el("systemBody").hidden = i < firstSystem;
    if (i < firstSystem) {
      section = -1;
      return;
    }
    if (section !== i - firstSystem) {
      section = i - firstSystem;
      only = false;
      route = null;
      spread.value = 100;
      family.hidden = !map();
      family.replaceChildren();
      if (map()) {
        family.add(
          new Option("All variants · " + joints.length + " records", ""),
        );
        for (const familyName of new Set(joints.map((j) => j.system)))
          family.add(new Option(familyName, familyName));
        if (initial !== undefined) family.value = joints[initial].system;
      }
      fill(initial);
      initial = undefined;
    }
    draw();
  };
}
