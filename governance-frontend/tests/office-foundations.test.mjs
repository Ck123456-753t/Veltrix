import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('ten independently runnable offices have distinct entries and shared auth/API foundations', async () => {
  const appsRoot = join(root, 'apps');
  const names = (await readdir(appsRoot, { withFileTypes: true }))
    .filter(item => item.isDirectory()).map(item => item.name).sort();
  assert.equal(names.length, 10);
  const types = new Set();
  for (const name of names) {
    const appRoot = join(appsRoot, name);
    const pkg = JSON.parse(await readFile(join(appRoot, 'package.json'), 'utf8'));
    const html = await readFile(join(appRoot, 'index.html'), 'utf8');
    const main = await readFile(join(appRoot, 'src/main.jsx'), 'utf8');
    const config = await readFile(join(appRoot, 'src/office.config.js'), 'utf8');
    const viteConfig = await readFile(join(appRoot, 'vite.config.js'), 'utf8');
    assert.ok(pkg.name.startsWith('@veltrix/governance-'));
    assert.match(html, /office-root/);
    assert.match(main, /shared\/office-app\.js/);
    assert.match(main, /shared\/styles\.css/);
    assert.match(viteConfig, /process\.cwd\(\)/);
    assert.match(viteConfig, /resolve\(process\.cwd\(\), '\.\.', '\.\.', '\.\.'\)/);
    const [, officeType] = config.match(/officeType:'([^']+)'/) || [];
    assert.ok(officeType, `${name} needs its own office identity`);
    types.add(officeType);
  }
  assert.equal(types.size, 10);
  const api = await readFile(join(root, 'shared/api.js'), 'utf8');
  const shell = await readFile(join(root, 'shared/office-app.js'), 'utf8');
  assert.match(api, /\/session/);
  assert.match(api, /credentials: 'include'/);
  assert.match(api, /X-CSRF-Token/);
  assert.match(shell, /accessContext/);
  assert.match(shell, /No .* office is registered/);
});

test('office build runner resolves the shared Vite CLI without using a private package export', async () => {
  const runner = await readFile(join(root, 'apps/build-all.mjs'), 'utf8');
  assert.match(runner, /require\.resolve\('vite\/package\.json'/);
  assert.match(runner, /join\(dirname\(vitePackage\), 'bin', 'vite\.js'\)/);
  assert.match(runner, /binding-linux-arm64-gnu/);
  assert.match(runner, /binding-android-arm64/);
  assert.match(runner, /process\.env\.NODE_PATH/);
});

test('governance sidebar uses navigation links and keeps route elements in the route switch', async () => {
  const app = await readFile(join(root, 'src/App.jsx'), 'utf8');
  const sidebarStart = app.indexOf('<nav>');
  const sidebarEnd = app.indexOf('</nav>', sidebarStart);
  const sidebar = app.slice(sidebarStart, sidebarEnd);

  assert.match(app, /import \{ Navigate, NavLink, Route, Routes, Link \}/);
  assert.doesNotMatch(sidebar, /<Route\b/);
  assert.match(sidebar, /<NavLink\b/);
  assert.match(app, /path="\/integrations"\s+element=\{<GovernanceIntegrationsPage \/>\}/);
  assert.match(app, /path="\/security"\s+element=\{<GovernanceSecurityPage \/>\}/);
});