import { expect, test } from "@playwright/test";

test("work index can be filtered and restored using the keyboard", async ({page}) => {
  await page.goto("/work");
  const all = page.getByRole("button", {name: "All", exact: true});
  await expect(page.locator(".project-card")).toHaveCount(12);
  await page.getByRole("button", { name: "Neurotechnology" }).press("Enter");
  await expect(page.getByRole("link", {name: "Gamified BCI calibration", exact: true})).toBeVisible();
  await expect(page.getByRole("link", {name: "Quantum systems operations", exact: true})).toHaveCount(0);
  await all.press("Space");
  await expect(page.locator(".project-card")).toHaveCount(12);
  await expect(all).toBeFocused();
});

test("contact blocks invalid input and preserves a failed draft until confirmation", async ({page}) => {
  let attempts = 0;
  // Intercept every submission. No message leaves the browser.
  await page.route("**/api/contact", route => {
    attempts++;
    return route.fulfill(attempts === 1
      ? { status: 502, json: { message: "Interrupted" } }
      : { status: 200, json: { message: "Confirmed" } });
  });
  await page.goto("/contact");
  const submit = page.getByRole("button", {name: "Send message"});
  await submit.click();
  await expect(page.getByLabel("Name", {exact:true})).toBeFocused();
  expect(attempts).toBe(0);
  await page.getByLabel("Name", {exact:true}).fill("Test User");
  await page.getByLabel("Email", {exact:true}).fill("test@example.org");
  await page.getByLabel("Purpose").selectOption("Other");
  const message = page.getByLabel("Message", {exact:true});
  const draft = "Browser-only contact test.";
  await message.fill(draft);
  await submit.click();
  await expect(page.getByRole("status")).toHaveText("Interrupted");
  await expect(message).toHaveValue(draft);
  await submit.click();
  await expect(page.getByRole("status")).toHaveText("Confirmed");
  await expect(message).toHaveValue("");
});

test("ECG revisions retain the original observation for review", async ({page}) => {
  await page.goto("/work/vector-ekg-reasonos/demo");
  await expect(page.locator("h1")).toHaveCount(1);
  await page.getByRole("button", { name: "Apply example revision" }).click();
  await expect(page.getByRole("heading", {name: "Observation needs review", level: 2})).toBeVisible();
});

for (const allowed of [true, false]) {
  test(`citations remain available when clipboard access is ${allowed ? "allowed" : "denied"}`, async ({page}) => {
    await page.addInitScript(granted => {
      Object.defineProperty(navigator, "clipboard", { value: {
        async writeText(text: string) {
          if (!granted) throw new DOMException("Denied", "NotAllowedError");
          document.body.dataset.copied = text;
        }
      } });
    }, allowed);
    await page.goto("/research");
    const paper = page.locator("article").filter({hasText: "Conscious active inference I:"}).first();
    await paper.getByRole("button", {name: /Copy citation/}).press("Enter");
    if (allowed) {
      await expect(paper.getByRole("status")).toHaveText("Copied");
      await expect(page.locator("body")).toHaveAttribute("data-copied", /Conscious active inference I:/);
    } else {
      await page.keyboard.press("Tab");
      await expect(paper.getByRole("textbox")).toBeFocused();
      await expect(paper.getByRole("textbox")).toHaveValue(/Conscious active inference I:/);
    }
  });
}

test("project links preserve filters across reload, back, forward and reset", async ({page}) => {
  await page.goto("/work?ref=portfolio");
  const neuro = page.getByRole("button", { name: "Neurotechnology" });
  const all = page.getByRole("button", { name: "All", exact: true });
  await neuro.click();
  await expect(page).toHaveURL(/ref=portfolio&category=neurotechnology/);
  await page.reload();
  await expect(neuro).toHaveAttribute("aria-pressed", "true");
  await all.click();
  await expect(page).toHaveURL(/work\?ref=portfolio$/);
  await page.goBack();
  await expect(neuro).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await page.goto("/work?category=invalid");
  await expect(page.locator(".project-card")).toHaveCount(12);
});

test("mobile navigation keeps the current section and dismisses on focus exit", async ({page}) => {
  await page.setViewportSize({width: 390, height: 340});
  await page.goto("/work/bci-calibration");
  const menu = page.getByRole("button", { name: /navigation/ });
  await menu.click();
  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(nav.getByRole("link", {name: "Work"})).toHaveAttribute("aria-current", "location");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.press("Enter");
  await nav.getByRole("link", {name: "Contact"}).focus();
  await page.keyboard.press("Tab");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#main")).toBeFocused();
  await menu.click();
  await page.mouse.click(15, 200);
  await expect(nav).toHaveCount(0);
});

test("thermal comparison exposes the complete sampled traces", async ({page, request}) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/work/seizefreeze");
  await expect(page.getByRole("img", {name:/Hot-side temperature over 120 seconds/})).toBeVisible();
  const hero = page.locator(".sf-experience-intro img");
  await expect(hero).toHaveAttribute("srcset", /640w/);
  await expect(hero).toHaveAttribute("fetchpriority", "high");
  await expect.poll(() => hero.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".thermal-comparison tbody tr")).toHaveCount(4);
  const href = await page.getByRole("link", {name:/Download all four runs/}).getAttribute("href");
  const csv = await request.get(href!);
  expect(csv.ok()).toBe(true);
  const rows = (await csv.text()).trim().split("\n");
  expect(errors).toEqual([]);
  expect(rows).toHaveLength(9605);
  expect(rows[1]).toMatch(/^8,0\.00,37\.000000/);
  expect(rows.at(-1)).toMatch(/^64,120\.00,/);
});

test("film poster loads on approach while native controls stay available", async ({page}) => {
  const posters: number[] = [];
  page.on("response", response => {
    if (response.url().endsWith("/concept-film-poster.webp")) posters.push(response.status());
  });
  await page.goto("/work/seizefreeze");
  const video = page.locator(".sf-video");
  await expect(video).toHaveJSProperty("controls", true);
  expect(posters).toEqual([]);
  await video.scrollIntoViewIfNeeded();
  await expect(video).toHaveAttribute("poster", /concept-film-poster/);
  await expect.poll(() => posters).toContain(200);
});

test("the concept excerpt includes captions and a matching transcript", async ({page, request}) => {
  await page.goto("/work/seizefreeze");
  const track = page.locator('video.sf-video track[kind="captions"]');
  await expect(track).toHaveAttribute("srclang", "en");
  const response = await request.get((await track.getAttribute("src"))!);
  expect(response.headers()["content-type"]).toMatch(/^text\/vtt/);
  const captions = (await response.text()).split("\n").filter(line =>
    line && line !== "WEBVTT" && !line.includes("-->")).join(" ");
  await page.getByText("Read the transcript", {exact:true}).click();
  await expect(page.locator(".sf-transcript p")).toHaveText(captions);
  const source = await page.locator("video.sf-video source").getAttribute("src");
  const download = page.getByRole("link", { name: "Download the excerpt (MP4)" });
  await expect(download).toBeVisible();
  await expect(download).toHaveAttribute("href", source!);
  const media = await request.get(source!, {headers:{Range:"bytes=0-63"}});
  expect([200,206]).toContain(media.status());
  expect(media.headers()["content-type"]).toContain("video/mp4");
});

test("Space activates a rally menu button without starting the game", async ({page}) => {
  await page.goto("/playground/vector-tennis");
  const daily = page.getByRole("button", { name: "Daily Rally" });
  await daily.press("Space");
  await expect(daily).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeDisabled();
  await page.getByRole("application", { name: /Vector Tennis Endless Rally/ }).press("Space");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeEnabled();
  await expect(page.locator("h1")).toHaveCount(1);
});

test("the digitized ECG changes leads and exposes the trace without a frontal vector", async ({page}) => {
  await page.goto("/work/vector-ekg-reasonos");
  await page.getByText("Project background, other exercises and sources", { exact: true }).click();
  await page.locator("#heart-leads > summary").click();
  const scene = page.locator("#ecg-connections");
  const leads = scene.getByRole("navigation", { name: "Digitized ECG lead" });
  await leads.getByRole("button", { name: "V1", exact: true }).click();
  await expect(scene).toHaveAttribute("data-digital-lead", "V1");
  await expect(scene.getByLabel("Unobserved perpendicular vector component")).toHaveCount(0);
  await leads.getByRole("button", { name: "II", exact: true }).click();
  await scene.getByRole("button", { name: "Align with lead" }).click();
  await expect(scene).toHaveAttribute("data-sideways", "0");
});
