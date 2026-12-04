import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { registerTypeScriptSourceLoader } from './helpers/typescript-source-loader.mjs';

const backendRoot = resolve(new URL('..', import.meta.url).pathname);
registerTypeScriptSourceLoader(resolve(backendRoot, 'src'));

const { buildApp } = await import('../src/app.ts');
const { config } = await import('../src/config/env.ts');

test('Volume 04 register creation and record decisions use distinct registered routes', async () => {
  const app = await buildApp({ ...config, NODE_ENV: 'test', LOG_LEVEL: 'silent' });

  try {
    await app.ready();

    assert.equal(app.hasRoute({
      method: 'POST',
      url: '/api/v1/institutions/:institutionId/student-registers/:resourceType',
    }), true, 'administrative register creation must remain POST on the collection route');
    assert.equal(app.hasRoute({
      method: 'PATCH',
      url: '/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId/decision',
    }), true, 'record decisions must use PATCH on the record decision route');
    assert.equal(app.hasRoute({
      method: 'POST',
      url: '/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId/decision',
    }), false, 'the decision route must not shadow or duplicate the create route');
  } finally {
    await app.close();
  }
});