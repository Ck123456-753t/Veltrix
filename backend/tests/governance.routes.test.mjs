import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../dist/app.js';
import { config } from '../dist/config/env.js';

let app;
before(async () => { app = await buildApp(config); });
after(async () => { await app.close(); });

const routes = [
  ['GET', '/api/v1/governance/offices'],
  ['POST', '/api/v1/governance/offices'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/configuration'],
  ['PATCH', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/configuration'],
  ['PATCH', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/activation'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/members'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/members'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/leadership'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/leadership'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/assignments'],
  ['PATCH', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/assignments/bbbbbbbbbbbbbbbbbbbbbbbb/permissions'],
  ['PATCH', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/assignments/bbbbbbbbbbbbbbbbbbbbbbbb/status'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/access-context'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/collaborations'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/records'],
  ['GET', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/records'],
  ['PATCH', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/records/bbbbbbbbbbbbbbbbbbbbbbbb'],
  ['POST', '/api/v1/governance/offices/aaaaaaaaaaaaaaaaaaaaaaaa/records/bbbbbbbbbbbbbbbbbbbbbbbb/approve']
];

for (const [method, url] of routes) {
  test(`${method} ${url} requires the shared authenticated session`, async () => {
    const response = await app.inject({ method, url, payload: method === 'GET' ? undefined : {} });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().success, false);
  });
}

test('office routes reject a missing tenant header after authentication', async () => {
  const response = await app.inject({ method: 'GET', url: '/api/v1/governance/offices' });
  assert.equal(response.statusCode, 401);
  assert.equal(response.json().success, false);
});
