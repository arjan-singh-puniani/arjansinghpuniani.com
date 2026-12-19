import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(new URL("./resume.html", import.meta.url).href);
  await page.pdf({
    path: "public/documents/arjan-singh-puniani-resume.pdf",
    tagged: true, preferCSSPageSize: true, printBackground: true,
  });
} finally {
  await browser.close();
}
