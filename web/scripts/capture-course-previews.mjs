// Serve the site locally, then run from web:
// node scripts/capture-course-previews.mjs http://127.0.0.1:3000/ai-infra-academy
// Omit the URL for a dev server at http://127.0.0.1:3000 with no base path.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const courses = [
  {
    slug: "code-starter-camp",
    article: ".cs-lesson-page",
    lessons: ["first-website", "automation-scripts", "debugging"],
  },
  {
    slug: "content-creator-camp",
    article: ".lesson-page",
    lessons: ["viral-copywriting", "video-script", "multi-platform"],
  },
  {
    slug: "data-decision-camp",
    article: ".lesson-page",
    stylePrefix: "dd-",
    lessons: ["data-cleaning", "sales-funnel", "data-report"],
  },
  {
    slug: "personal-brand-camp",
    article: ".pb-lesson-page",
    lessons: ["brand-positioning", "xiaohongshu", "acquisition-funnel"],
  },
];

const site = (process.argv[2] ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
const previewSize = { width: 800, height: 528 };
const captureSize = { width: 1000, height: 660 };
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({
    viewport: { width: captureSize.width, height: 960 },
    deviceScaleFactor: 1,
  });

  for (const course of courses) {
    const destination = new URL(`../public/${course.slug}/`, import.meta.url);
    await mkdir(destination, { recursive: true });

    for (const lesson of course.lessons) {
      const url = `${site}/${course.slug}/lessons/${lesson}`;
      const response = await page.goto(url, { waitUntil: "load" });
      if (!response?.ok()) throw new Error(`Could not load ${url} (${response?.status()})`);

      const article = page.locator(course.article);
      await article.locator(":scope > header h1").waitFor();

      // The data lesson markup uses generic names, but its stylesheet uses dd-.
      // Apply its existing styles in the capture browser without editing the page.
      if (course.stylePrefix) {
        await article.evaluate((element, prefix) => {
          for (const part of [element, ...element.querySelectorAll("[class]")]) {
            for (const name of [...part.classList]) {
              if (name.startsWith("lesson-")) part.classList.add(`${prefix}${name}`);
            }
          }
          const shortNames = ["day-badge", "module-tag", "duration-tag", "scenario-label", "section-icon", "step-content"];
          for (const name of shortNames) {
            for (const part of element.querySelectorAll(`.lesson-${name}`)) {
              part.classList.add(`${prefix}${name}`);
            }
          }
        }, course.stylePrefix);
      }
      await page.evaluate(() => document.fonts.ready);

      // Frame the lesson below the site navigation. Omit the chapter figure in the
      // screenshot so the original scenario and learning steps fit in the frame.
      const bounds = await article.boundingBox();
      const screenshot = await page.screenshot({
        clip: { x: 0, y: Math.round(bounds.y) + 16, ...captureSize },
        animations: "disabled",
        style: `
          ${course.article} > figure { display: none; }
          ${course.article} > nav:first-child { margin-bottom: 1.25rem; }
          ${course.article} > header { margin-bottom: 1.5rem; padding-bottom: 1rem; }
          ${course.article} > header > p { margin-bottom: 0.5rem; }
          ${course.article} > [class*="lesson-scenario"] { margin-bottom: 1.5rem; }
        `,
      });

      // Chromium can encode WebP directly, so no image package is needed.
      const webp = await page.evaluate(async ({ png, width, height }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, width, height);
        return canvas.toDataURL("image/webp", 0.94);
      }, { png: screenshot.toString("base64"), ...previewSize });

      const prefix = "data:image/webp;base64,";
      if (!webp.startsWith(prefix)) throw new Error("Chromium could not encode WebP");

      // The automation image predates the lesson's current route name.
      const name = lesson === "automation-scripts" ? "automation" : lesson;
      await writeFile(new URL(`${name}-preview.webp`, destination), Buffer.from(webp.slice(prefix.length), "base64"));
      console.log(`${course.slug}/${name}-preview.webp`);
    }
  }
} finally {
  await browser.close();
}
