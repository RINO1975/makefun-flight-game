import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Resolve inputs beside this entrypoint, independently of the caller's working directory.
const source = fileURLToPath(new URL('.', import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
if (destination === resolve(source) || ['game', 'screenshots', 'vendor'].some(name =>
  destination === join(source, name) || destination.startsWith(join(source, name) + sep))) {
  throw new Error('Choose an output directory outside the input asset folders.');
}
const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
mkdirSync(destination, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  // Replace owned output trees so stale captures cannot leak into a later hand-in.
  rmSync(join(destination, directory), { recursive: true, force: true });
  cpSync(join(source, directory), join(destination, directory), { recursive: true });
}
// The official library intentionally refuses an entry until real screenshots are supplied.
rmSync(join(destination, 'dossier.json'), { force: true });
const dossier = buildDossier(destination, limits);
writeFileSync(join(destination, 'dossier.json'), dossier);
console.log(`Nusa Sky Run packaged: ${dossier.byteLength} dossier bytes`);
