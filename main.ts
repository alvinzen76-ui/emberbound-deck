// Emberbound Deck — Node 22+ packaging entry point for make.fun submission.
// Uses only the Node standard library and ./vendor/makefun-game.ts (no npm install,
// no transpiler build step; erasable TypeScript runs directly under `node main.ts`).

import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

/**
 * Gate constraints enforced by the make.fun roguelike deckbuilder bounty:
 * - text_max_bytes: 163,840 bytes (160 KiB) of game source text in the dossier
 * - screenshots: up to 4 PNG/JPEG captures, max 262,144 bytes (256 KiB) each
 * - game_max_files: 993 entries under game/ (leaving room in /output's 1000-entry cap
 *   for game/, screenshots/ + 4 images, and dossier.json)
 * - game_max_bytes: 50,331,648 bytes (48 MiB) total across game/
 * - game_path_max_bytes: 1,000 UTF-8 bytes per relative path under game/
 */
const EMBERBOUND_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface CopySummary {
  files: number;
  directories: number;
}

/** Deterministic code-unit string comparator (independent of host locale). */
function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Recursively copies plain files and subdirectories from `srcDir` into `dstDir`
 * in deterministic code-unit order so Emberbound Deck output bundles match
 * across machines. Rejects symbolic links and special files before copying.
 */
function copySortedTree(srcDir: string, dstDir: string, skipDotfiles: boolean): CopySummary {
  const rootStat = lstatSync(srcDir);
  if (!rootStat.isDirectory()) {
    throw new Error(`Expected directory at ${srcDir}`);
  }

  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    compareCodeUnits(a.name, b.name),
  );

  const summary: CopySummary = { files: 0, directories: 0 };

  for (const entry of entries) {
    if (skipDotfiles && entry.name.startsWith('.')) continue;

    const srcPath = join(srcDir, entry.name);
    const dstPath = join(dstDir, entry.name);
    const stat = lstatSync(srcPath);

    if (stat.isDirectory()) {
      summary.directories += 1;
      const nested = copySortedTree(srcPath, dstPath, skipDotfiles);
      summary.files += nested.files;
      summary.directories += nested.directories;
    } else if (stat.isFile()) {
      copyFileSync(srcPath, dstPath);
      summary.files += 1;
    } else {
      throw new DossierError(
        `Emberbound Deck bundle cannot include special file or symlink: ${srcPath}`,
      );
    }
  }

  return summary;
}

/** Builds a human-readable refusal report when buildDossier rejects the bundle. */
function formatRefusalReport(err: DossierError, outDir: string, caps: DossierCaps): string {
  const lines = [
    '============================================================',
    'EMBERBOUND DECK — DOSSIER REFUSAL REPORT',
    '============================================================',
    `Status        : REFUSED`,
    `Output Dir    : ${outDir}`,
    `Failed Limit  : ${err.limit ?? 'bundle-validation'}`,
    `Reason        : ${err.message}`,
    'Active Caps   :',
    `  - text_max_bytes      : ${caps.text_max_bytes}`,
    `  - screenshots.max     : ${caps.screenshots?.max ?? 'none'}`,
    `  - screenshots.max_bytes: ${caps.screenshots?.max_bytes ?? 'none'}`,
    `  - game_max_files      : ${caps.game_max_files ?? 'none'}`,
    `  - game_max_bytes      : ${caps.game_max_bytes ?? 'none'}`,
    `  - game_path_max_bytes : ${caps.game_path_max_bytes ?? 'none'}`,
    '============================================================',
  ];
  return lines.join('\n');
}

function resolveOutputDir(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  return resolve(configured && configured.length > 0 ? configured : '/output');
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = resolveOutputDir();

  const srcGameDir = join(repoRoot, 'game');
  const srcShotsDir = join(repoRoot, 'screenshots');
  const dstGameDir = join(outDir, 'game');
  const dstShotsDir = join(outDir, 'screenshots');
  const dossierPath = join(outDir, 'dossier.json');

  mkdirSync(outDir, { recursive: true });

  // Stage deterministic copies of Emberbound Deck's static canvas client (game/)
  // and Spire screenshots (screenshots/) when writing to an external output dir.
  if (outDir !== repoRoot) {
    rmSync(dstGameDir, { recursive: true, force: true });
    rmSync(dstShotsDir, { recursive: true, force: true });
    rmSync(dossierPath, { force: true });

    const gameStats = copySortedTree(srcGameDir, dstGameDir, false);
    const shotStats = copySortedTree(srcShotsDir, dstShotsDir, true);
    console.log(
      `Staged Emberbound Deck to ${outDir} (${gameStats.files} game files, ${shotStats.files} screenshots).`,
    );
  }

  try {
    const dossierBytes = buildDossier(outDir, EMBERBOUND_CAPS);
    writeFileSync(dossierPath, dossierBytes);
    console.log(`Wrote ${dossierPath} (${dossierBytes.byteLength} bytes).`);
  } catch (err: unknown) {
    if (err instanceof DossierError) {
      rmSync(dossierPath, { force: true });
      console.error(formatRefusalReport(err, outDir, EMBERBOUND_CAPS));
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
