import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertGovernanceAssignmentPermissions,
  evaluateGovernanceOfficeAuthorization
} from '../dist/core/governance/governance.authorization.js';
import { evaluateMembershipAuthorization } from '../dist/core/authorization/authorization.service.js';
import { GOVERNANCE_OFFICE_TYPES } from '../dist/core/governance/governance.types.js';
import { GovernanceOfficeModel } from '../dist/core/governance/governance-office.model.js';
import { GovernanceAssignmentModel } from '../dist/core/governance/governance-assignment.model.js';
import { GovernanceRecordModel } from '../dist/core/governance/governance-record.model.js';
import { GovernanceCollaborationModel } from '../dist/core/governance/governance-collaboration.model.js';
import { GovernanceReferenceSequenceModel } from '../dist/core/governance/governance-reference-sequence.model.js';
import { createTenantContext } from '../dist/core/tenancy/tenant-context.js';
import { officeRepository } from '../dist/core/governance/governance.service.js';
import { canChangeGovernanceRegistryRole } from '../dist/core/memberships/membership.validation.js';

const now = new Date('2026-12-02T12:00:00.000Z');
const assignment = (overrides = {}) => ({
  assignmentType: 'membership',
  permissions: ['office.read'],
  status: 'active',
  validFrom: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides
});

test('governance registry has all ten independently addressable office types', () => {
  assert.equal(GOVERNANCE_OFFICE_TYPES.length, 10);
  assert.equal(new Set(GOVERNANCE_OFFICE_TYPES).size, 10);
  assert.ok(GOVERNANCE_OFFICE_TYPES.includes('university_council'));
  assert.ok(GOVERNANCE_OFFICE_TYPES.includes('university_senate'));
});

test('office membership grants only its explicitly assigned read permission', () => {
  assert.deepEqual(evaluateGovernanceOfficeAuthorization([assignment()], 'office.read', now), {
    allowed: true, reason: 'authorized'
  });
  assert.deepEqual(evaluateGovernanceOfficeAuthorization([assignment()], 'office.create', now), {
    allowed: false, reason: 'office_permission_denied'
  });
});

test('institution-wide administrator status cannot substitute for an office assignment', () => {
  assert.deepEqual(evaluateGovernanceOfficeAuthorization([], 'office.read', now), {
    allowed: false, reason: 'office_membership_required'
  });
});

test('institution administrators do not implicitly manage the governance registry', () => {
  const memberships = [{
    _id: { toString: () => 'cccccccccccccccccccccccc' },
    scope: 'institution',
    roles: ['institution_admin']
  }];
  for (const permission of ['governance.office.read', 'governance.office.manage']) {
    const result = evaluateMembershipAuthorization(memberships, {
      institutionId: '111111111111111111111111',
      personId: '222222222222222222222222',
      permission
    });
    assert.equal(result.allowed, false);
  }
  const registryAdmin = evaluateMembershipAuthorization([{
    _id: { toString: () => 'dddddddddddddddddddddddd' }, scope: 'institution', roles: ['governance_registry_admin']
  }], {
    institutionId: '111111111111111111111111', personId: '222222222222222222222222', permission: 'governance.office.manage'
  });
  assert.equal(registryAdmin.allowed, true);
});

test('institutional membership management cannot grant or revoke governance registry administration', () => {
  assert.equal(canChangeGovernanceRegistryRole([], ['governance_registry_admin'], false), false);
  assert.equal(canChangeGovernanceRegistryRole(['governance_registry_admin'], [], false), false);
  assert.equal(canChangeGovernanceRegistryRole(['registrar'], ['registrar'], false), true);
  assert.equal(canChangeGovernanceRegistryRole([], ['governance_registry_admin'], true), true);
});

test('office leadership requires explicit permissions and does not imply administration', () => {
  const result = evaluateGovernanceOfficeAuthorization([
    assignment({ assignmentType: 'leadership', permissions: ['office.read', 'office.approve'] })
  ], 'office.admin', now);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'office_permission_denied');
  assert.equal(evaluateGovernanceOfficeAuthorization([
    assignment({ assignmentType: 'leadership', permissions: ['office.read', 'office.approve'] })
  ], 'office.approve', now).allowed, true);
});

test('membership and leadership assignments cannot grant office administration or member management', () => {
  for (const permission of ['office.admin', 'office.manage', 'office.manage_members', 'office.delegate', 'office.collaborate']) {
    assert.throws(
      () => assertGovernanceAssignmentPermissions('membership', [permission]),
      /cannot grant/
    );
  }
  for (const assignmentType of ['leadership', 'delegation']) {
    for (const permission of ['office.admin', 'office.manage', 'office.manage_members', 'office.delegate']) {
      assert.throws(
        () => assertGovernanceAssignmentPermissions(assignmentType, [permission]),
        /cannot grant/
      );
    }
  }
  assert.doesNotThrow(() => assertGovernanceAssignmentPermissions('membership', ['office.read', 'office.create']));
  assert.doesNotThrow(() => assertGovernanceAssignmentPermissions('leadership', ['office.read', 'office.approve']));
});

test('suspended, future, expired and expired-delegation assignments do not authorize', () => {
  const cases = [
    assignment({ status: 'suspended' }),
    assignment({ validFrom: new Date('2027-01-01T00:00:00.000Z') }),
    assignment({ validUntil: new Date('2026-12-01T00:00:00.000Z') }),
    assignment({ assignmentType: 'delegation', delegationExpiresAt: new Date('2026-12-01T00:00:00.000Z') })
  ];
  for (const item of cases) {
    assert.equal(evaluateGovernanceOfficeAuthorization([item], 'office.read', now).allowed, false);
  }
});

test('governance office and record unique indexes include the institutional tenant', () => {
  const officeIndexes = GovernanceOfficeModel.schema.indexes();
  assert.ok(officeIndexes.some(([keys, options]) => keys.institutionId === 1 && keys.officeType === 1 && options.unique));
  assert.ok(officeIndexes.some(([keys, options]) => keys.institutionId === 1 && keys.code === 1 && options.unique));
  const recordIndexes = GovernanceRecordModel.schema.indexes();
  assert.ok(recordIndexes.some(([keys, options]) => keys.institutionId === 1 && keys.officeId === 1 && keys.referenceNumber === 1 && options.unique));
});

test('governance assignment uniqueness is tenant and office scoped and permits history', () => {
  const indexes = GovernanceAssignmentModel.schema.indexes();
  assert.ok(indexes.some(([keys, options]) =>
    keys.institutionId === 1 && keys.officeId === 1 && keys.personId === 1 &&
    options.unique === true && options.partialFilterExpression?.status === 'active'
  ));
});

test('collaborations and reference sequences enforce tenant-scoped uniqueness', () => {
  const collaborationIndexes = GovernanceCollaborationModel.schema.indexes();
  assert.ok(collaborationIndexes.some(([keys, options]) =>
    keys.institutionId === 1 && keys.sourceOfficeId === 1 && keys.targetOfficeId === 1 && options.unique === true
  ));
  const sequenceIndexes = GovernanceReferenceSequenceModel.schema.indexes();
  assert.ok(sequenceIndexes.some(([keys, options]) =>
    keys.institutionId === 1 && keys.officeId === 1 && keys.year === 1 && options.unique === true
  ));
});

test('governance data models require immutable institution ownership and timestamps', () => {
  for (const model of [GovernanceOfficeModel, GovernanceAssignmentModel, GovernanceRecordModel]) {
    const institution = model.schema.path('institutionId');
    assert.ok(institution, `${model.modelName} requires institutionId`);
    assert.equal(institution.options.required, true);
    assert.equal(institution.options.immutable, true);
    assert.equal(model.schema.options.timestamps, true);
  }
});

test('governance office reads and creates always use the caller tenant, not request ownership', async () => {
  const institutionA = '111111111111111111111111';
  const institutionB = '999999999999999999999999';
  const repository = officeRepository(createTenantContext(institutionA));
  const originalFindOne = GovernanceOfficeModel.findOne;
  const originalCreate = GovernanceOfficeModel.create;
  let observedFilter;
  let observedDocument;
  try {
    GovernanceOfficeModel.findOne = filter => {
      observedFilter = filter;
      // Simulate a record that exists, but only under the foreign tenant.
      return { exec: async () =>
        filter.institutionId.toString() === institutionB
          ? { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', institutionId: institutionB }
          : null
      };
    };
    GovernanceOfficeModel.create = async document => {
      observedDocument = document;
      return document;
    };
    const foreignOffice = await repository.findById('aaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(observedFilter.institutionId.toString(), institutionA);
    assert.equal(observedFilter.institutionId.toString() === institutionB, false);
    assert.equal(foreignOffice, null, 'a foreign-tenant office must not be retrievable in this context');
    await repository.create({ officeType: 'university_council', name: 'Council' });
    assert.equal(observedDocument.institutionId.toString(), institutionA);
    await assert.rejects(repository.create({ institutionId: institutionB }), /Protected or invalid write field/);
  } finally {
    GovernanceOfficeModel.findOne = originalFindOne;
    GovernanceOfficeModel.create = originalCreate;
  }
});

test('governance office requires its institution and creator and rejects unknown fields', async () => {
  const office = new GovernanceOfficeModel({ officeType: 'university_council', name: 'Council', code: 'COUNCIL' });
  await assert.rejects(office.validate(), error => {
    assert.ok(error.errors.institutionId || error.errors.createdBy);
    return true;
  });
  assert.throws(() => new GovernanceOfficeModel({
    institutionId: 'aaaaaaaaaaaaaaaaaaaaaaaa', officeType: 'university_council', name: 'Council',
    code: 'COUNCIL', createdBy: 'bbbbbbbbbbbbbbbbbbbbbbbb', unexpected: true,
    configuration: { branding: {}, navigation: [], operationalScope: [], settings: {}, referencePrefix: 'COUNCIL' }
  }), error => error.name === 'StrictModeError' || /unexpected|strict/i.test(error.message));
});

test('governance records require an office, tenant, reference and creator', async () => {
  const record = new GovernanceRecordModel({ title: 'Council decision' });
  await assert.rejects(record.validate(), error => {
    assert.ok(error.errors.institutionId || error.errors.officeId || error.errors.referenceNumber || error.errors.createdBy);
    return true;
  });
});