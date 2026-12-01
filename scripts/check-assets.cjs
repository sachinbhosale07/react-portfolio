const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const states = require("../src/portrait/manifest.json");
const root = path.resolve(__dirname, "..", "public");
async function main() {
  const errors = [],
    warnings = [];
  let bytes = 0;
  if (states.length !== 59 || new Set(states).size !== 59)
    errors.push("Portrait manifest must contain 59 unique states.");
  for (const name of states) {
    const file = path.join(root, "portrait", name + ".webp");
    try {
      const [meta, stat] = await Promise.all([
        sharp(file).metadata(),
        fs.stat(file),
      ]);
      bytes += stat.size;
      if (meta.width !== 640 || meta.height !== 700 || !meta.hasAlpha)
        errors.push(name + ": wrong dimensions or missing transparency");
      const { data, info } = await sharp(file)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let filled = 0;
      for (let i = 3; i < data.length; i += info.channels)
        if (data[i] > 128) filled++;
      const coverage = filled / (info.width * info.height);
      if (coverage < 0.2 || coverage > 0.62)
        errors.push(
          name + ": suspicious alpha coverage " + coverage.toFixed(3),
        );
    } catch (error) {
      errors.push(name + ": " + error.message);
    }
  }
  for (const name of [
    "plugin-block",
    "search-orbit",
    "speed-bolt",
    "hosting-nodes",
    "dynamic-dates",
    "conference-nights",
  ]) {
    try {
      const file = path.join(root, "art", name + ".webp");
      await sharp(file).metadata();
      bytes += (await fs.stat(file)).size;
    } catch (error) {
      errors.push(name + ": " + error.message);
    }
  }
  for (const file of [
    "Sachin-Bhosale-Resume.pdf",
    "favicon.svg",
    "social-preview.jpg",
  ]) {
    try {
      await fs.access(path.join(root, file));
    } catch {
      errors.push(file + " is missing");
    }
  }
  console.log(
    JSON.stringify(
      {
        portraitStates: states.length,
        artAssets: 6,
        mediaBytes: bytes,
        warnings,
        errors,
      },
      null,
      2,
    ),
  );
  if (errors.length) process.exitCode = 1;
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
