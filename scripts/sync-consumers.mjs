#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CONFIG = path.join(os.homedir(), '.config', 'gojona', 'consumers.json');
const DEP_SECTIONS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];

function fail(message) {
  console.error(`[sync-consumers] Error: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  let check = false;
  let install = false;
  let forceInstall = false;
  let version = null;
  let configPath = process.env.GOJONA_CONSUMERS_CONFIG ?? DEFAULT_CONFIG;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') check = true;
    else if (arg === '--install') install = true;
    else if (arg === '--force-install') {
      install = true;
      forceInstall = true;
    } else if (arg === '--version')
      version = argv[++i] ?? fail('--version requires a SemVer value');
    else if (arg.startsWith('--version=')) version = arg.slice('--version='.length);
    else if (arg === '--config') configPath = argv[++i] ?? fail('--config requires a path');
    else if (arg.startsWith('--config=')) configPath = arg.slice('--config='.length);
    else if (arg === '-h' || arg === '--help') {
      console.log(
        'Usage: node scripts/sync-consumers.mjs [--version X.Y.Z] [--config PATH] [--check] [--install] [--force-install]',
      );
      process.exit(0);
    } else fail(`Unknown option: ${arg}`);
  }
  return { check, install, forceInstall, version, configPath: path.resolve(configPath) };
}

function resolveTargetVersion(explicitVersion) {
  if (explicitVersion) return explicitVersion;
  const rootPkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  return rootPkg.version;
}

function updateManifest(pkgFile, targetRange, dryRun) {
  const raw = fs.readFileSync(pkgFile, 'utf8');
  const pkg = JSON.parse(raw);
  const changed = [];
  for (const section of DEP_SECTIONS) {
    const deps = pkg[section];
    if (!deps || typeof deps !== 'object') continue;
    for (const [name, current] of Object.entries(deps)) {
      if (!name.startsWith('@gojona/')) continue;
      if (current !== targetRange) {
        changed.push(`${name}: ${current} -> ${targetRange}`);
        deps[name] = targetRange;
      }
    }
  }
  if (changed.length > 0 && !dryRun) {
    fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }
  return changed;
}

const opts = parseArgs(process.argv.slice(2));
if (!fs.existsSync(opts.configPath)) {
  fail(
    `Consumer registry not found at ${opts.configPath}. Create {"consumers":[{"name":"app","dir":"/path/to/app","packages":["webui"]}]}`,
  );
}

const registry = JSON.parse(fs.readFileSync(opts.configPath, 'utf8'));
const consumers = Array.isArray(registry.consumers) ? registry.consumers : [];
const targetVersion = resolveTargetVersion(opts.version);
const targetRange = `^${targetVersion}`;
let driftCount = 0;

for (const consumer of consumers) {
  const baseDir = path.resolve(consumer.dir);
  const subdirs = Array.isArray(consumer.packages) ? consumer.packages : ['.'];
  const localTag = consumer.localOnly ? ' [local-only]' : '';
  for (const sub of subdirs) {
    const pkgDir = path.join(baseDir, sub);
    const pkgFile = path.join(pkgDir, 'package.json');
    if (!fs.existsSync(pkgFile)) {
      console.warn(`[sync-consumers] WARN missing ${pkgFile}`);
      continue;
    }
    const changed = updateManifest(pkgFile, targetRange, opts.check);
    const label = `${consumer.name}/${sub}${localTag}`;
    if (changed.length === 0) {
      console.log(`[sync-consumers] OK   ${label} (already ${targetRange})`);
      if (opts.check || !opts.forceInstall) continue;
    } else {
      driftCount += changed.length;
      console.log(
        `[sync-consumers] ${opts.check ? 'DRIFT' : 'SYNC '} ${label}: ${changed.join(', ')}`,
      );
    }
    if (!opts.check && opts.install) {
      const res = spawnSync('pnpm', ['install', '--no-frozen-lockfile'], {
        cwd: pkgDir,
        stdio: 'inherit',
      });
      if (res.status !== 0) {
        fail(`pnpm install failed in ${pkgDir} with status ${res.status}`);
      }
    }
  }
}

if (opts.check && driftCount > 0) {
  fail(`Detected ${driftCount} out-of-date @gojona/* dependency specifier(s)`);
}
