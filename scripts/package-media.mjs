import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// OpenNext filters node_modules/sharp and node_modules/@img out of server
// functions. Give the app's dedicated npm alias its own native package scope.
// Keep all platform binaries next to their matching libvips package.
function version(root) {
  return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
}
const modules = path.resolve('node_modules');
const engine = path.join(modules, 'cafe-image-engine');
const source = path.join(modules, 'sharp');
const native = path.join(modules, '@cafe-native');
if (!existsSync(engine) || version(source) !== version(engine)) {
  throw new Error('Keep the application and Next.js Sharp versions aligned.');
}
cpSync(path.join(modules, '@img'), native, { recursive: true });

// Only the private build alias changes. Always read pristine files from sharp
// so repeated builds produce identical results. Preserve upstream license files.
for (const file of readdirSync(path.join(source, 'dist'))) {
  if (!/\.[cm]js$/.test(file)) continue;
  const code = readFileSync(path.join(source, 'dist', file), 'utf8');
  if (code.includes('@img/')) {
    writeFileSync(path.join(engine, 'dist', file), code.replaceAll('@img/', '@cafe-native/'));
  }
}

const { default: sharp } = await import('cafe-image-engine');
await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } }).webp().toBuffer();
console.log('Verified server image processing for', process.platform, process.arch);
