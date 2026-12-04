import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateMembershipAuthorization
} from '../dist/core/authorization/authorization.service.js';

const institutionId = '111111111111111111111111';
const personId = '222222222222222222222222';
const campusA = '333333333333333333333333';
const campusB = '444444444444444444444444';
const unitA = '555555555555555555555555';
const unitB = '666666666666666666666666';

const objectId = (id) => ({ toString: () => id });

const request = (overrides = {}) => ({
  institutionId,
  personId,
  permission: 'academic.read',
  ...overrides
});

const membership = (overrides = {}) => ({
  _id: objectId('aaaaaaaaaaaaaaaaaaaaaaaa'),
  scope: 'unit',
  campusId: objectId(campusA),
  organisationUnitId: objectId(unitA),
  roles: ['lecturer'],
  ...overrides
});

test('allows a role permission inside its assigned unit', () => {
  const result = evaluateMembershipAuthorization(
    [membership()],
    request({ organisationUnitId: unitA })
  );

  assert.equal(result.allowed, true);
  assert.equal(result.reason, 'authorized');
  assert.equal(result.matchedRole, 'lecturer');
});

test('denies access to another unit', () => {
  const result = evaluateMembershipAuthorization(
    [membership()],
    request({ organisationUnitId: unitB })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'scope_mismatch');
});

test('denies a unit membership when the requested campus does not match', () => {
  const result = evaluateMembershipAuthorization(
    [membership()],
    request({
      organisationUnitId: unitA,
      campusId: campusB
    })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'scope_mismatch');
});

test('allows a unit membership when both unit and campus match', () => {
  const result = evaluateMembershipAuthorization(
    [membership()],
    request({
      organisationUnitId: unitA,
      campusId: campusA
    })
  );

  assert.equal(result.allowed, true);
  assert.equal(result.reason, 'authorized');
});

test('denies access to another campus', () => {
  const result = evaluateMembershipAuthorization(
    [membership({ scope: 'campus' })],
    request({ campusId: campusB })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'scope_mismatch');
});

test('institution scope covers a campus request', () => {
  const result = evaluateMembershipAuthorization(
    [membership({ scope: 'institution', campusId: null, organisationUnitId: null })],
    request({ campusId: campusB })
  );

  assert.equal(result.allowed, true);
});

test('denies a permission not granted by the role', () => {
  const result = evaluateMembershipAuthorization(
    [membership({ roles: ['student'] })],
    request({
      permission: 'finance.manage',
      organisationUnitId: unitA
    })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'permission_not_granted');
});

test('denies record scope without a resource grant', () => {
  const result = evaluateMembershipAuthorization(
    [membership({ scope: 'record' })],
    request({ organisationUnitId: unitA })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'scope_mismatch');
});

test('denies when there are no memberships', () => {
  const result = evaluateMembershipAuthorization([], request());

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'no_active_membership');
});

test('does not grant permissions for unknown roles', () => {
  const result = evaluateMembershipAuthorization(
    [membership({ roles: ['super_admin'] })],
    request({ organisationUnitId: unitA })
  );

  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'permission_not_granted');
});
