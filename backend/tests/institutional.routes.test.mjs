import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../dist/app.js';
import { config } from '../dist/config/env.js';

let app;

before(async () => {
  app = await buildApp(config);
});

after(async () => {
  await app.close();
});

const protectedRoutes = [
  ['GET', '/api/institution'],
  ['GET', '/api/institution/campuses'],
  ['POST', '/api/institution/campuses'],
  ['GET', '/api/institution/organisation-units'],
  ['POST', '/api/institution/organisation-units'],
  ['GET', '/api/institution/memberships'],
  ['POST', '/api/institution/memberships'],
  ['GET', '/api/institution/configuration/active'],
  ['POST', '/api/institution/configuration/versions'],
  ['GET', '/api/institution/audit-events']
];

for (const [method, url] of protectedRoutes) {
  test(`${method} ${url} rejects unauthenticated requests`, async () => {
    const response = await app.inject({
      method,
      url,
      payload: method === 'POST' ? {} : undefined
    });

    assert.equal(response.statusCode, 401);
    assert.equal(response.json().success, false);
  });
}

test('institution registration rejects an invalid tenant key', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/institutions/register',
    payload: {
      tenantKey: '!',
      legalName: 'Test University',
      displayName: 'Test University',
      institutionCode: 'TEST',
      institutionType: 'public_university',
      countryCode: 'KE'
    }
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().success, false);
});

test('institution registration does not accept an empty request body', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/institutions/register',
    payload: {}
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().success, false);
});
