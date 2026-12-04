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

test('health endpoint remains available', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/api/health'
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().status, 'operational');
});

test('identity endpoint rejects requests without a session', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/api/auth/me'
  });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().success, false);
});

test('login rejects invalid input without creating a session', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {}
  });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().success, false);
  assert.equal(response.headers['set-cookie'], undefined);
});

test('logout clears the session cookie even without an active session', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/logout'
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().authenticated, false);

  const cookie = response.headers['set-cookie'];

  assert.ok(cookie);
  assert.match(cookie, /veltrix_session=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Path=\/api/i);
});

test('security headers are present', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/api/health'
  });

  assert.ok(response.headers['x-content-type-options']);
  assert.ok(response.headers['x-frame-options']);
});

test('verification confirmation rejects a missing token', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/verification/confirm',
    payload: {}
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().success, false);
});

test('verification confirmation rejects a malformed token', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/verification/confirm',
    payload: {
      token: 'short'
    }
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().success, false);
});
