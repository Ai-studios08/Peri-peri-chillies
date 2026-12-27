import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'cafe-image-engine';

import { widths, recipe } from './sizes.mjs';
export { widths, recipe };

export function variantPath(root, hash, width, format) {
  return path.join(root, 'variants', recipe, hash, width + '.' + format);
}

// The source is always private. Generate each size directly from the same input.
export async function prepareVariants(root, input, hash, maxWidth, upload) {
  const jobs = [...widths.filter(w => w < maxWidth), maxWidth]
    .flatMap(width => ['avif', 'webp'].map(format => ({ width, format })));
  const directory = path.dirname(variantPath(root, hash, 0, 'webp'));
  if (!upload) await fs.mkdir(directory, { recursive: true });
  async function worker() {
    while (jobs.length) {
      const { width, format } = jobs.shift();
      const output = variantPath(root, hash, width, format);
      if (!upload && await fs.stat(output).then(s => s.size > 0, () => false)) continue;
      const image = sharp(input, { limitInputPixels: 25_000_000 })
        .rotate().toColourspace('srgb').resize({ width, withoutEnlargement: true });
      const bytes = await (format === 'avif'
        ? image.avif({ quality: width <= 960 ? 47 : 53, effort: 3 })
        : image.webp({ quality: width <= 960 ? 76 : 82 })).toBuffer();
      if (upload) await upload(root, output, bytes, 'image/' + format);
      else await fs.writeFile(output, bytes, { mode: 0o600 });
    }
  }
  await Promise.all([worker(), worker()]);
}
