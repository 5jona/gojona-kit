import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createThemeBootstrapScript,
  createViteConfig,
  DEFAULT_KIT_ROOT,
  DEFAULT_THEME_ID,
  THEME_IDS,
  themeBootstrapPlugin,
} from '../index.mjs';

test('themeBootstrapPlugin injects script immediately after color-scheme meta before stylesheets', () => {
  const plugin = themeBootstrapPlugin('native-glass');
  const html = [
    '<!doctype html>',
    '<html>',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="color-scheme" content="light dark" />',
    '  <link rel="stylesheet" href="./assets/app.css" />',
    '  <script type="module" src="./assets/app.js"></script>',
    '</head>',
    '<body><div id="root"></div></body>',
    '</html>',
  ].join('\n');

  const out = plugin.transformIndexHtml.handler(html);
  assert.equal(typeof out, 'string');

  const metaIdx = out.indexOf('name="color-scheme"');
  const bootstrapIdx = out.indexOf('gojona:color-scheme');
  const cssIdx = out.indexOf('rel="stylesheet"');
  const moduleIdx = out.indexOf('type="module"');

  assert.ok(metaIdx !== -1, 'color-scheme meta should remain');
  assert.ok(bootstrapIdx > metaIdx, 'bootstrap script must execute after color-scheme meta');
  assert.ok(bootstrapIdx < cssIdx, 'bootstrap script must precede stylesheets');
  assert.ok(bootstrapIdx < moduleIdx, 'bootstrap script must precede module scripts');
  assert.ok(out.includes("dataset.surface='native-glass'"));
});

test('themeBootstrapPlugin adds color-scheme meta before script when missing', () => {
  const plugin = themeBootstrapPlugin('standalone');
  const html = '<html><head><title>Test</title></head><body></body></html>';

  const out = plugin.transformIndexHtml.handler(html);
  assert.equal(typeof out, 'string');
  assert.ok(out.indexOf('name="color-scheme"') < out.indexOf('gojona:color-scheme'));
  assert.ok(!out.includes('dataset.surface'));
});

test('themeBootstrapPlugin is idempotent when bootstrap script is already present', () => {
  const plugin = themeBootstrapPlugin('standalone');
  const script = createThemeBootstrapScript('standalone');
  const html = `<head><meta name="color-scheme" content="light dark" /><script>${script}</script></head>`;
  assert.equal(plugin.transformIndexHtml.handler(html), html);
});

test('createViteConfig derives DEFAULT_KIT_ROOT automatically, resolves absolute fs.allow, and deduplicates react/react-dom', () => {
  const expectedKitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  assert.equal(DEFAULT_KIT_ROOT, expectedKitRoot);

  const prevEnv = process.env.GOJONA_KIT_ROOT;
  try {
    delete process.env.GOJONA_KIT_ROOT;
    const defaultCfg = createViteConfig();
    assert.ok(defaultCfg.server?.fs?.allow?.includes(expectedKitRoot));
    assert.ok(defaultCfg.server?.fs?.allow?.every((p) => path.isAbsolute(p)));
    assert.deepEqual(defaultCfg.resolve?.dedupe, ['react', 'react-dom']);

    process.env.GOJONA_KIT_ROOT = '/tmp/custom-env-kit-root';
    const envCfg = createViteConfig();
    assert.ok(envCfg.server?.fs?.allow?.includes('/tmp/custom-env-kit-root'));

    const explicitCfg = createViteConfig({
      kitRoot: '/tmp/explicit-kit-root',
      resolve: { dedupe: ['custom-pkg'] },
    });
    assert.ok(explicitCfg.server?.fs?.allow?.includes('/tmp/explicit-kit-root'));
    assert.ok(!explicitCfg.server?.fs?.allow?.includes('/tmp/custom-env-kit-root'));
    assert.deepEqual(explicitCfg.resolve?.dedupe, ['react', 'react-dom', 'custom-pkg']);
  } finally {
    if (prevEnv !== undefined) {
      process.env.GOJONA_KIT_ROOT = prevEnv;
    } else {
      delete process.env.GOJONA_KIT_ROOT;
    }
  }
});

test('THEME_IDS and DEFAULT_THEME_ID drive createThemeBootstrapScript as single source of truth and set dataset.colorScheme', () => {
  const script = createThemeBootstrapScript('standalone');
  for (const id of THEME_IDS) {
    assert.ok(script.includes(`t==='${id}'`), `script must include allowlisted theme ${id}`);
  }
  assert.ok(script.includes(`:'${DEFAULT_THEME_ID}'`));
  assert.ok(script.includes('document.documentElement.dataset.colorScheme='));
});

test('createViteConfig configures devHmr and GOJONA_DEBUG / sourcemap options', () => {
  const prevDebug = process.env.GOJONA_DEBUG;
  try {
    delete process.env.GOJONA_DEBUG;
    const baseCfg = createViteConfig({ port: 5199 });
    assert.equal(baseCfg.server?.hmr, undefined);
    assert.equal(baseCfg.build?.sourcemap, undefined);

    // Boolean devHmr defaults to loopback WS on configured port
    const boolHmrCfg = createViteConfig({ port: 5199, devHmr: true });
    assert.deepEqual(boolHmrCfg.server?.hmr, {
      host: '127.0.0.1',
      port: 5199,
      protocol: 'ws',
    });

    // Object devHmr overrides host/port/protocol/clientPort
    const customHmrCfg = createViteConfig({
      port: 5199,
      devHmr: { host: '127.0.0.1', port: 5201, protocol: 'wss', clientPort: 443 },
    });
    assert.deepEqual(customHmrCfg.server?.hmr, {
      host: '127.0.0.1',
      port: 5201,
      protocol: 'wss',
      clientPort: 443,
    });

    // GOJONA_DEBUG=1 enables production sourcemap automatically
    process.env.GOJONA_DEBUG = '1';
    const debugCfg = createViteConfig();
    assert.equal(debugCfg.build?.sourcemap, true);

    // Explicit sourcemap option overrides GOJONA_DEBUG
    const explicitFalseCfg = createViteConfig({ sourcemap: false });
    assert.equal(explicitFalseCfg.build?.sourcemap, false);
  } finally {
    if (prevDebug !== undefined) {
      process.env.GOJONA_DEBUG = prevDebug;
    } else {
      delete process.env.GOJONA_DEBUG;
    }
  }
});

test('createViteConfig supports toggling react, tailwindcss, and themeBootstrap plugins', () => {
  const flattenPluginNames = (plugins) =>
    (plugins ?? [])
      .flat(Number.POSITIVE_INFINITY)
      .filter((p) => p && typeof p === 'object' && 'name' in p)
      .map((p) => p.name);

  const defaultNames = flattenPluginNames(createViteConfig().plugins);
  assert.ok(defaultNames.includes('gojona:theme-bootstrap'));
  assert.ok(defaultNames.some((name) => name.includes('react')));
  assert.ok(defaultNames.some((name) => name.includes('tailwindcss')));

  const bareCfg = createViteConfig({
    react: false,
    tailwindcss: false,
    themeBootstrap: false,
  });
  assert.deepEqual(bareCfg.plugins, []);

  const thinShellNames = flattenPluginNames(
    createViteConfig({
      react: false,
      tailwindcss: false,
      themeBootstrap: true,
    }).plugins,
  );
  assert.deepEqual(thinShellNames, ['gojona:theme-bootstrap']);
});

test('biome.base.json excludes vendored third-party directories', () => {
  const biomeBasePath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../biome.base.json',
  );
  const config = JSON.parse(fs.readFileSync(biomeBasePath, 'utf8'));
  assert.ok(config.files.includes.includes('!**/vendor'));
});

test('register-ts resolves /core subpaths directly to workspace TypeScript sources', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  const resolved = execFileSync(
    process.execPath,
    [
      '--import',
      path.join(repoRoot, 'packages/config/register-ts.mjs'),
      '-e',
      [
        'console.log(JSON.stringify({',
        "  bridgeCore: import.meta.resolve('@gojona/bridge/core'),",
        "  sdkCore: import.meta.resolve('@gojona/sideveil-sdk/core'),",
        "  uiTokens: import.meta.resolve('@gojona/ui/theme-tokens'),",
        "  configThemes: import.meta.resolve('@gojona/config/themes'),",
        '}));',
      ].join('\n'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  const urls = JSON.parse(resolved);
  assert.ok(urls.bridgeCore.endsWith('/packages/bridge/src/core.ts'));
  assert.ok(urls.sdkCore.endsWith('/packages/sdk/src/core.ts'));
  assert.ok(urls.uiTokens.endsWith('/packages/ui/src/theme/tokens.ts'));
  assert.ok(urls.configThemes.endsWith('/packages/config/themes.mjs'));
});
