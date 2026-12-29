import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cadDir = path.join(rootDir, 'cad-app');

const run = (cmd, cwd = rootDir) => {
  console.log(`\n> ${cmd} (in ${path.basename(cwd)})`);
  execSync(cmd, { cwd, stdio: 'inherit' });
};

run('npm run build', rootDir);

if (!fs.existsSync(path.join(cadDir, 'node_modules'))) {
  run('npm install', cadDir);
}

run('npm run build -- --base=/cad/ --outDir ../dist/cad --emptyOutDir', cadDir);

const studioSrc = path.join(rootDir, 'desktop', 'shell');
const studioDest = path.join(rootDir, 'dist', 'studio');
fs.cpSync(studioSrc, studioDest, { recursive: true });
const studioHtmlPath = path.join(studioDest, 'index.html');
if (fs.existsSync(studioHtmlPath)) {
  const html = fs.readFileSync(studioHtmlPath, 'utf-8').replace(/src="\.\/([^"]+)"/g, 'src="/studio/$1"');
  fs.writeFileSync(studioHtmlPath, html, 'utf-8');
}

console.log('\nUnified Cloudflare Pages bundle ready at ./dist');
console.log('  /        -> 3D Smart Home Customer App (Offline PWA + Auto Local/Remote Hub)');
console.log('  /cad/    -> 2D CAD Studio & Customer Projects Manager');
console.log('  /studio/ -> Full 7-Step AURA Installer Studio (Cloudflare D1)');
console.log('  /api/*   -> Cloudflare Pages Functions + D1 (or local server/index.js)');
