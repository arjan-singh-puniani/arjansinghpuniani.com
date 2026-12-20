import { expect, test } from "@playwright/test";

test("every indexed page has a unique canonical, heading and readable initial HTML", async ({request}) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
  expect(new Set(urls).size).toBe(urls.length);
  expect(urls).toContain("https://arjansinghpuniani.com/work");
  for (const url of urls) {
    const path = new URL(url).pathname;
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toContain(`rel="canonical" href="${url}"`);
    expect(html.match(/<h1(?:\s|>)/g), path).toHaveLength(1);
    expect(html, path).not.toContain('name="robots" content="noindex');
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    expect(title, path).toBeTruthy();
    expect(title?.match(/Arjan Singh Puniani/g)?.length ?? 0, path).toBeLessThanOrEqual(1);
    expect(html, path).toContain('name="description"');
    expect(html, path).toContain(`property="og:url" content="${url}"`);
    expect(html, path).toContain('property="og:image"');
    expect(html, path).toContain('name="twitter:image"');
    const schemas = Array.from(html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
      match => JSON.parse(match[1]));
    expect(schemas.length, path).toBeGreaterThan(0);
    if (path === "/atlas") {
      expect(schemas).toContainEqual(expect.objectContaining({
        "@type": "WebApplication", name: "BODY//ATLAS", url,
      }));
    }
  }
});

test("legacy architecture URL resolves to an existing section", async ({page}) => {
  await page.goto("/reasonos/architecture");
  await expect(page).toHaveURL(/vector-ekg-reasonos#architecture$/);
  await expect(page.locator("#architecture")).toBeAttached();
});
