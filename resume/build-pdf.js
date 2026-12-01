// Renders resume/resume.html to public/Sachin-Bhosale-Resume.pdf.
// Usage: node resume/build-pdf.js   (needs Playwright: npx playwright install chromium)
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(__dirname, "resume.html")).href);
  await page.pdf({
    path: path.join(__dirname, "..", "public", "Sachin-Bhosale-Resume.pdf"),
    format: "A4",
    preferCSSPageSize: true,
    printBackground: false,
  });
  await browser.close();
})();
