#!/usr/bin/env node
/*
 * Prepare generated media without changing source PNGs.
 * Run: node scripts/prepare-assets.cjs
 * Portraits share the master alpha silhouette's position and dimensions.
 * This removes canvas/crop differences, but cannot correct changed facial
 * anatomy; review image state swaps before shipping a newly generated frame.
 */
const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..");
const PORTRAIT_DIR = path.join(ROOT, "public", "portrait");
const ART_DIR = path.join(ROOT, "public", "art");
const SOURCE_PORTRAITS = path.join(
  ROOT,
  "asset-sources",
  "masters",
  "portrait",
);
const SOURCE_ART = path.join(ROOT, "asset-sources", "masters", "art");
const REPORT = path.join(ROOT, "asset-sources", "prepared-assets.json");
const CANVAS = { width: 640, height: 700 };
const ALPHA_THRESHOLD = 24;
const DECOR = new Set([
  "plugin-block",
  "search-orbit",
  "speed-bolt",
  "hosting-nodes",
]);

const relative = (file) => path.relative(ROOT, file).split(path.sep).join("/");
const round = (value) => Math.round(value * 10000) / 10000;

async function bounds(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let left = info.width,
    top = info.height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (
        data[(y * info.width + x) * info.channels + info.channels - 1] >
        ALPHA_THRESHOLD
      ) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < left || bottom < top)
    throw new Error("Source has no visible alpha content");
  return {
    width: info.width,
    height: info.height,
    bbox: { left, top, width: right - left + 1, height: bottom - top + 1 },
  };
}

async function writeWebp(pipeline, file, quality) {
  // Atomic rename keeps the preview from reading an incomplete encoded image.
  const temporary = file + ".preparing";
  await pipeline
    .webp({ quality, alphaQuality: 100, effort: 4 })
    .toFile(temporary);
  await fs.rename(temporary, file);
  const [metadata, stat] = await Promise.all([
    sharp(file).metadata(),
    fs.stat(file),
  ]);
  return { width: metadata.width, height: metadata.height, bytes: stat.size };
}

async function pngFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && /\.png$/i.test(entry.name))
    .map((entry) => path.join(dir, entry.name))
    .sort();
}

async function preparePortrait(file, target) {
  const source = await bounds(file);
  const output = path.join(PORTRAIT_DIR, path.basename(file, ".png") + ".webp");
  const crop = await sharp(file)
    .extract(source.bbox)
    .resize(target.width, target.height, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  const result = await writeWebp(
    sharp({
      create: {
        ...CANVAS,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    }).composite([{ input: crop, left: target.left, top: target.top }]),
    output,
    86,
  );
  const inputStat = await fs.stat(file);
  const aspectChange =
    target.width / target.height / (source.bbox.width / source.bbox.height);
  return {
    kind: "portrait",
    source: relative(file),
    output: relative(output),
    input: {
      width: source.width,
      height: source.height,
      bytes: inputStat.size,
      bbox: source.bbox,
    },
    result: { ...result, bbox: target },
    scale: {
      x: round(target.width / source.bbox.width),
      y: round(target.height / source.bbox.height),
    },
    aspectChange: round(aspectChange),
    warning:
      Math.abs(aspectChange - 1) > 0.08
        ? "Alpha silhouette aspect ratio differs from master by over 8%; inspect facial alignment."
        : null,
  };
}

async function prepareArt(file) {
  const name = path.basename(file, ".png");
  const metadata = await sharp(file).metadata();
  const inputStat = await fs.stat(file);
  const output = path.join(ART_DIR, path.basename(file, ".png") + ".webp");
  const transparent = DECOR.has(name);
  const maximum = transparent ? 512 : 1400;
  const result = await writeWebp(
    sharp(file).resize({
      width: maximum,
      height: maximum,
      fit: "inside",
      withoutEnlargement: true,
    }),
    output,
    transparent ? 85 : 84,
  );
  return {
    kind: transparent ? "decor" : "cover",
    source: relative(file),
    output: relative(output),
    input: {
      width: metadata.width,
      height: metadata.height,
      bytes: inputStat.size,
    },
    result,
  };
}

async function main() {
  const masterFile = path.join(SOURCE_PORTRAITS, "rest.png");
  const master = await bounds(masterFile);
  const target = {
    left: Math.round((master.bbox.left / master.width) * CANVAS.width),
    top: Math.round((master.bbox.top / master.height) * CANVAS.height),
    width: Math.round((master.bbox.width / master.width) * CANVAS.width),
    height: Math.round((master.bbox.height / master.height) * CANVAS.height),
  };
  // Avoid a rounding overflow by constraining the target to its canvas.
  target.width = Math.min(target.width, CANVAS.width - target.left);
  target.height = Math.min(target.height, CANVAS.height - target.top);
  const assets = [],
    errors = [];
  // Take one stable filename snapshot. Rerun after more generated PNGs arrive.
  const portraitFiles = await pngFiles(SOURCE_PORTRAITS);
  const artFiles = await pngFiles(SOURCE_ART);
  for (const [files, prepare] of [
    [portraitFiles, (file) => preparePortrait(file, target)],
    [artFiles, prepareArt],
  ]) {
    for (const file of files) {
      try {
        assets.push(await prepare(file));
      } catch (error) {
        errors.push({ source: relative(file), error: error.message });
      }
    }
  }
  const report = {
    generatedAt: new Date().toISOString(),
    alphaThreshold: ALPHA_THRESHOLD,
    master: { source: relative(masterFile), ...master },
    canvas: CANVAS,
    targetBbox: target,
    method:
      "Normalize visible whole-portrait alpha bbox to master proportional bbox on one production canvas; originals untouched.",
    assets,
    errors,
  };
  await fs.mkdir(path.dirname(REPORT), { recursive: true });
  await fs.writeFile(REPORT, JSON.stringify(report, null, 2) + "\n");
  const inputBytes = assets.reduce((sum, asset) => sum + asset.input.bytes, 0);
  const outputBytes = assets.reduce(
    (sum, asset) => sum + asset.result.bytes,
    0,
  );
  console.log(
    JSON.stringify(
      {
        portraits: assets.filter((asset) => asset.kind === "portrait").length,
        art: assets.filter((asset) => asset.kind !== "portrait").length,
        inputBytes,
        outputBytes,
        reductionPercent: round((1 - outputBytes / inputBytes) * 100),
        warnings: assets
          .filter((asset) => asset.warning)
          .map((asset) => ({ source: asset.source, warning: asset.warning })),
        errors,
        report: relative(REPORT),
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
