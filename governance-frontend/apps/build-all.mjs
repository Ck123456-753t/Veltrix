import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';

const root = fileURLToPath(new URL('.', import.meta.url));
const require = createRequire(import.meta.url);
const vitePackage = require.resolve('vite/package.json', { paths: [root, join(root, '..', '..', 'frontend')] });
const viteCli = join(dirname(vitePackage), 'bin', 'vite.js');
const bindingPackage = process.platform === 'linux' && process.arch === 'arm64'
  ? '@rolldown/binding-linux-arm64-gnu/package.json'
  : process.platform === 'android' && process.arch === 'arm64'
    ? '@rolldown/binding-android-arm64/package.json'
    : '';
const bindingRoots = [
  root,
  join(root, '..', '..', 'frontend'),
  join(root, '..', '..', 'academic-organisation-frontend'),
  join(root, '..', '..', 'student-administration-frontend'),
  join(root, '..', '..', '..', 'faculty-school-frontend')
];
const bindingRoot = bindingPackage
  ? bindingRoots.find(candidate => {
      try { require.resolve(bindingPackage, { paths: [candidate] }); return true; }
      catch { return false; }
    })
  : undefined;
if (bindingPackage && !bindingRoot) {
  throw new Error(`Vite requires its ${bindingPackage} optional dependency on this runtime.`);
}
const apps = (await readdir(root, { withFileTypes: true }))
  .filter(item => item.isDirectory())
  .map(item => item.name)
  .sort();
for (const app of apps) {
  const appRoot = join(root, app);
  const viteBin = join(appRoot, 'node_modules', '.bin', 'vite');
  const vitePackageForApp = join(appRoot, 'node_modules', 'vite', 'package.json');
  const appViteCli = existsSync(viteBin)
    ? viteBin
    : existsSync(vitePackageForApp)
      ? join(dirname(vitePackageForApp), 'bin', 'vite.js')
      : viteCli;
  const nodePaths = [
    join(appRoot, 'node_modules'),
    ...(bindingRoot ? [join(bindingRoot, 'node_modules')] : []),
    process.env.NODE_PATH
  ].filter(Boolean).join(':');
  const result = spawnSync(process.execPath, [appViteCli, 'build', '--config', 'vite.config.js'], {
    cwd: appRoot, stdio: 'inherit', env: { ...process.env, NODE_PATH: nodePaths }
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}