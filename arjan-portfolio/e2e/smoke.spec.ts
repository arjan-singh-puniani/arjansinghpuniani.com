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
