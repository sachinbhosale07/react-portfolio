const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..", "public");
async function main() {
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#b600a8"/><stop offset="1" stop-color="#7621b0"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="#0c0c0c"/><circle cx="256" cy="256" r="195" fill="url(#g)"/><text x="256" y="306" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-weight="900" font-size="160" letter-spacing="-12">SB</text></svg>`;
  await fs.writeFile(path.join(root, "favicon.svg"), icon);
  for (const size of [192, 512])
    await sharp(Buffer.from(icon))
      .resize(size, size)
      .png()
      .toFile(path.join(root, `logo${size}.png`));
  const background = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#646973"/><stop offset="1" stop-color="#bbccd7"/></linearGradient><linearGradient id="p"><stop stop-color="#b600a8"/><stop offset="1" stop-color="#7621b0"/></linearGradient></defs><rect width="1200" height="630" fill="#0c0c0c"/><text x="55" y="66" fill="#d7e2ea" font-family="Arial" font-size="17" letter-spacing="4">SACHIN BHOSALE</text><text x="48" y="204" fill="url(#s)" font-family="Arial" font-weight="900" font-size="135" letter-spacing="-7">HI, I'M SACHIN</text><text x="55" y="468" fill="#d7e2ea" font-family="Arial" font-weight="bold" font-size="27">WORDPRESS DEVELOPER</text><text x="55" y="510" fill="#d7e2ea" font-family="Arial" font-weight="bold" font-size="27">&amp; SEO SPECIALIST</text><text x="55" y="568" fill="#a6aeb8" font-family="Arial" font-size="18">Thoughtful websites. Practical solutions.</text><rect x="912" y="524" width="230" height="57" rx="28" fill="url(#p)" stroke="#d7e2ea" stroke-width="2"/><text x="1027" y="559" text-anchor="middle" fill="white" font-family="Arial" font-size="16" font-weight="bold" letter-spacing="2">LET'S TALK</text></svg>`,
  );
  const face = await sharp(path.join(root, "portrait", "rest.webp"))
    .resize(470, 514)
    .png()
    .toBuffer();
  await sharp(background)
    .composite([{ input: face, left: 600, top: 98 }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(root, "social-preview.jpg"));
  console.log("Created branded icons and 1200x630 social preview.");
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
