// The files that go on chain: the realm's sources without tests, and a gnomod.toml
// that names the path they are published under.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'contracts', 'r', 'bountyvault');

/** Writes the package for `pkgPath` into `dir` (emptied first) and describes it. */
export function writePackage(pkgPath, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(SOURCE)) {
    if (f.endsWith('.gno') && !f.endsWith('_test.gno')) copyFileSync(join(SOURCE, f), join(dir, f));
  }
  writeFileSync(join(dir, 'gnomod.toml'), readFileSync(join(SOURCE, 'gnomod.toml'), 'utf8').replace(/module = ".*"/, `module = "${pkgPath}"`));
  return readdirSync(dir).sort().map((name) => ({
    name,
    bytes: statSync(join(dir, name)).size,
    sha256: createHash('sha256').update(readFileSync(join(dir, name))).digest('hex'),
  }));
}
