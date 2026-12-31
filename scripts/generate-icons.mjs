// Render the PWA PNG icons from public/icon.svg.
// PNG icons (192/512) are required for install prompts in Chromium browsers;
// generating them at build time keeps binary assets out of the repository.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(root, '..', 'public', 'icon.svg');

for (const size of [180, 192, 512]) {
  const out = path.join(root, '..', 'public', `icon-${size}.png`);
  await sharp(source).resize(size, size).png().toFile(out);
  console.log(`generated ${out}`);
}
