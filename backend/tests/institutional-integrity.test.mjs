import test from 'node:test';
import assert from 'node:assert/strict';

import { validateMembershipDates } from '../dist/core/memberships/membership.validation.js';

import {
  deriveHierarchy,
  assertNoHierarchyCycle,
  assertSubtreeCanMove
} from '../dist/core/organisation/organisation.validation.js';

import { CampusModel } from '../dist/core/campuses/campus.model.js';
import { InstitutionConfigModel } from '../dist/core/configuration/institution-config.model.js';

test('membership accepts a valid bounded period', () => {
  assert.doesNotThrow(() => validateMembershipDates(
    '2026-01-01',
    '2026-12-31'
  ));
});

test('membership accepts an open-ended period', () => {
  assert.doesNotThrow(() => validateMembershipDates(
    '2026-01-01',
    undefined
  ));
});

test('membership rejects an end date before the start date', () => {
  assert.throws(
    () => validateMembershipDates('2026-12-31', '2026-01-01'),
    /must be after/
  );
});

test('membership rejects an end date equal to the start date', () => {
  assert.throws(
    () => validateMembershipDates('2026-05-01', '2026-05-01'),
    /must be after/
  );
});

test('membership rejects invalid date values', () => {
  assert.throws(
    () => validateMembershipDates('not-a-date', undefined),
    /start date is invalid/
  );

  assert.throws(
    () => validateMembershipDates('2026-01-01', 'not-a-date'),
    /end date is invalid/
  );
});

test('root organisational unit has an empty path and level zero', () => {
  assert.deepEqual(deriveHierarchy(null), {
    hierarchyPath: [],
    level: 0
  });
});

test('child hierarchy includes all ancestors and increments level', () => {
  const hierarchy = deriveHierarchy({
    _id: 'faculty-id',
    hierarchyPath: ['institution-root'],
    level: 1
  });

  assert.deepEqual(hierarchy, {
    hierarchyPath: ['institution-root', 'faculty-id'],
    level: 2
  });
});

test('organisational hierarchy rejects self-parenting', () => {
  assert.throws(
    () => assertNoHierarchyCycle('unit-a', 'unit-a', []),
    /cannot be its own parent/
  );
});

test('organisational hierarchy rejects descendant as parent', () => {
  assert.throws(
    () => assertNoHierarchyCycle(
      'unit-a',
      'unit-c',
      ['institution-root', 'unit-a', 'unit-b']
    ),
    /hierarchy cycle/
  );
});

test('organisational hierarchy permits a valid parent', () => {
  assert.doesNotThrow(() => assertNoHierarchyCycle(
    'unit-c',
    'unit-a',
    ['institution-root']
  ));
});

test('moving a leaf organisational unit is permitted', () => {
  assert.doesNotThrow(() => assertSubtreeCanMove(0));
});

test('moving a unit with children is blocked', () => {
  assert.throws(
    () => assertSubtreeCanMove(2),
    /subtree restructuring/
  );
});

test('campus schema has a unique partial primary-campus index', () => {
  const indexes = CampusModel.schema.indexes();

  const primaryIndex = indexes.find(([fields, options]) =>
    fields.institutionId === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.isPrimary === true
  );

  assert.ok(primaryIndex, 'Expected unique partial primary campus index');
});

test('configuration schema has a unique partial active-version index', () => {
  const indexes = InstitutionConfigModel.schema.indexes();

  const activeIndex = indexes.find(([fields, options]) =>
    fields.institutionId === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.status === 'active'
  );

  assert.ok(activeIndex, 'Expected one-active-configuration index');
});

test('configuration schema enforces unique institution version pairs', () => {
  const indexes = InstitutionConfigModel.schema.indexes();

  const versionIndex = indexes.find(([fields, options]) =>
    fields.institutionId === 1 &&
    fields.version === 1 &&
    options.unique === true
  );

  assert.ok(versionIndex, 'Expected unique institution/version index');
});
