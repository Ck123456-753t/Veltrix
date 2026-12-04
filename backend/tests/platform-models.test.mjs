import test from 'node:test';
import assert from 'node:assert/strict';

import { PlatformAccountModel } from '../dist/core/platform/platform-account.model.js';
import { PlatformSessionModel } from '../dist/core/platform/platform-session.model.js';

test('platform account requires a separate owner or operator role', () => {
  const rolePath = PlatformAccountModel.schema.path('role');

  assert.deepEqual(rolePath.options.enum, ['owner', 'operator']);
  assert.equal(rolePath.options.immutable, true);
});

test('platform account enforces unique email addresses', () => {
  const indexes = PlatformAccountModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.email === 1 && options.unique === true
  ));
});

test('platform account permits only one owner', () => {
  const indexes = PlatformAccountModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.role === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.role === 'owner'
  ));
});

test('platform account does not accept university membership fields', () => {
  assert.throws(
    () => new PlatformAccountModel({
      displayName: 'Platform Owner',
      email: 'owner@example.com',
      passwordHash: 'test-hash',
      role: 'owner',
      institutionId: '000000000000000000000001'
    }),
    /institutionId/
  );
});

test('platform session uses its own token collection and account reference', () => {
  assert.equal(
    PlatformSessionModel.schema.path('accountId').options.ref,
    'PlatformAccount'
  );

  assert.equal(
    PlatformSessionModel.schema.path('tokenHash').options.select,
    false
  );
});

test('platform session has unique token hashes and expiry index', () => {
  const indexes = PlatformSessionModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.tokenHash === 1 && options.unique === true
  ));

  assert.ok(indexes.some(([fields, options]) =>
    fields.expiresAt === 1 && options.expireAfterSeconds === 0
  ));
});

test('platform owner permission set includes all declared platform permissions', async () => {
  const { PLATFORM_PERMISSIONS } = await import(
    '../dist/core/platform/platform-account.model.js'
  );

  const owner = new PlatformAccountModel({
    displayName: 'Platform Owner',
    email: 'owner@example.com',
    passwordHash: 'test-hash',
    role: 'owner',
    permissions: [...PLATFORM_PERMISSIONS]
  });

  assert.equal(owner.permissions.length, PLATFORM_PERMISSIONS.length);
  assert.ok(owner.permissions.includes('platform.institutions.approve'));
  assert.ok(owner.permissions.includes('platform.operators.manage'));
});

test('platform operator does not receive owner permissions by default', () => {
  const operator = new PlatformAccountModel({
    displayName: 'Platform Operator',
    email: 'operator@example.com',
    passwordHash: 'test-hash',
    role: 'operator'
  });

  assert.deepEqual(operator.permissions, []);
});

test('platform audit log supports global events without an institution', async () => {
  const { PlatformAuditLogModel } = await import(
    '../dist/core/platform/platform-audit.model.js'
  );

  const event = new PlatformAuditLogModel({
    actorId: '000000000000000000000001',
    action: 'platform.owner.bootstrap',
    resourceType: 'platform_account',
    resourceId: '000000000000000000000001',
    outcome: 'success'
  });

  assert.equal(event.action, 'platform.owner.bootstrap');
  assert.equal(event.outcome, 'success');
  assert.equal(event.institutionId, undefined);
  assert.ok(event.occurredAt instanceof Date);
});

test('platform audit log rejects unsupported outcomes', async () => {
  const { PlatformAuditLogModel } = await import(
    '../dist/core/platform/platform-audit.model.js'
  );

  const event = new PlatformAuditLogModel({
    actorId: '000000000000000000000001',
    action: 'platform.test',
    resourceType: 'platform',
    outcome: 'unknown'
  });

  const error = event.validateSync();
  assert.ok(error);
  assert.match(error.message, /outcome/);
});

test('platform audit log rejects tenant-specific membership fields', async () => {
  const { PlatformAuditLogModel } = await import(
    '../dist/core/platform/platform-audit.model.js'
  );

  assert.throws(
    () => new PlatformAuditLogModel({
      actorId: '000000000000000000000001',
      action: 'platform.test',
      resourceType: 'platform',
      outcome: 'success',
      membershipId: '000000000000000000000002'
    }),
    /membershipId/
  );
});

test('platform audit log indexes actor and institution timelines', async () => {
  const { PlatformAuditLogModel } = await import(
    '../dist/core/platform/platform-audit.model.js'
  );

  const indexes = PlatformAuditLogModel.schema.indexes();

  assert.ok(indexes.some(([fields]) =>
    fields.actorId === 1 && fields.occurredAt === -1
  ));

  assert.ok(indexes.some(([fields]) =>
    fields.institutionId === 1 && fields.occurredAt === -1
  ));
});
