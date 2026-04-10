import { readFileSync } from "fs";
import sharp from "sharp";

const svg = readFileSync("logo.svg");

for (const size of [16, 48, 128]) {
  await sharp(svg).resize(size, size).png().toFile(`icons/icon${size}.png`);
  console.log(`Generated icons/icon${size}.png (${size}x${size})`);
}
