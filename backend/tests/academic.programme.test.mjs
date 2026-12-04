import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { buildApp } from '../dist/app.js';
import { config } from '../dist/config/env.js';
import { AcademicProgrammeModel } from '../dist/core/academic/academic-programme.model.js';
import { AcademicProgrammePolicyModel } from '../dist/core/academic/academic-programme-policy.model.js';
import { ProgrammeApprovalModel } from '../dist/core/academic/programme-approval.model.js';
import { ProgrammeCoordinatorAssignmentModel } from '../dist/core/academic/programme-coordinator-assignment.model.js';
import { ProgrammeVersionModel } from '../dist/core/academic/programme-version.model.js';
import { ProgrammeSpecialisationModel } from '../dist/core/academic/programme-specialisation.model.js';
import { ProgrammeRequirementModel } from '../dist/core/academic/programme-requirement.model.js';
import { ProgrammeAccreditationModel } from '../dist/core/academic/programme-accreditation.model.js';
import { ProgrammeReviewModel } from '../dist/core/academic/programme-review.model.js';
import { GovernanceRecordModel } from '../dist/core/governance/governance-record.model.js';
import { PROGRAMME_TRANSITIONS } from '../dist/core/academic/academic-programme.types.js';
import {
  accreditationUpdateSchema, coordinatorSchema, createProgrammeSchema, programmePolicySchema,
  programmeRevisionSchema, programmeTransitionSchema, reviewSchema, reviewUpdateSchema,
  requirementSchema, specialisationSchema
} from '../dist/core/academic/programme.validation.js';
import { getAcademicProgramme, listAcademicProgrammes, transitionAcademicProgramme } from '../dist/core/academic/academic-programme.service.js';
import { createTenantContext } from '../dist/core/tenancy/tenant-context.js';
import { evaluateMembershipAuthorization } from '../dist/core/authorization/authorization.service.js';

let app;
before(async () => { app = await buildApp(config); });
after(async () => { await app.close(); });

test('programme models enforce tenant ownership, immutable history, and unique indexes', () => {
  const programme = AcademicProgrammeModel.schema;
  assert.equal(programme.path('institutionId').options.required, true);
  assert.equal(programme.path('institutionId').options.immutable, true);
  assert.equal(programme.path('code').options.immutable, true);
  assert.equal(programme.options.strict, 'throw');
  assert.ok(programme.indexes().some(([keys, options]) => keys.institutionId === 1 && keys.code === 1 && options.unique));
  const version = ProgrammeVersionModel.schema;
  assert.equal(version.path('snapshot').options.immutable, true);
  assert.ok(version.indexes().some(([keys, options]) => keys.programmeId === 1 && keys.versionNumber === 1 && options.unique));
  assert.ok(ProgrammeCoordinatorAssignmentModel.schema.indexes().some(([keys, options]) => keys.programmeId === 1 && options.unique && options.partialFilterExpression?.status === 'active'));
  assert.ok(ProgrammeApprovalModel.schema.indexes().some(([keys, options]) => keys.programmeVersionId === 1 && options.unique));
  assert.ok(AcademicProgrammePolicyModel.schema.indexes().some(([keys, options]) => keys.institutionId === 1 && options.unique));
});

test('programme validation rejects malformed profiles, invalid lifecycle transitions and policy edges', () => {
  const valid = {
    organisationUnitId: new Types.ObjectId().toString(), code: 'cs-1', title: 'Computer Science',
    programmeType: 'undergraduate', studyModes: ['full_time'], deliveryLanguages: ['English']
  };
  assert.equal(createProgrammeSchema.safeParse(valid).success, true);
  assert.equal(createProgrammeSchema.safeParse({ ...valid, duration: { minimum: 4, maximum: 2, unit: 'years' } }).success, false);
  assert.equal(createProgrammeSchema.safeParse({ ...valid, institutionId: new Types.ObjectId().toString() }).success, false);
  assert.equal(programmeRevisionSchema.safeParse({}).success, false);
  assert.equal(programmeRevisionSchema.safeParse({ code: 'CHANGE' }).success, false);
  assert.equal(programmeTransitionSchema.safeParse({ to: 'approved' }).success, true);
  assert.equal(programmePolicySchema.safeParse({ transitions: [{ from: 'draft', to: 'active', enabled: true }] }).success, true);
  assert.equal(coordinatorSchema.safeParse({ personId: new Types.ObjectId().toString(), validFrom: '2026-04-02', validUntil: '2026-04-01' }).success, false);
  assert.equal(reviewSchema.safeParse({ reviewType: 'periodic', status: 'bad' }).success, false);
  assert.deepEqual(PROGRAMME_TRANSITIONS.retired, []);
});

test('programme listing and retrieval enforce tenant filters', async () => {
  const institutionA = '111111111111111111111111';
  const institutionB = '999999999999999999999999';
  const original = AcademicProgrammeModel.findOne;
  let seen;
  try {
    AcademicProgrammeModel.findOne = filter => {
      seen = filter;
      return { exec: async () => filter.institutionId.toString() === institutionB ? { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa' } : null };
    };
    assert.equal(await getAcademicProgramme(createTenantContext(institutionA), 'aaaaaaaaaaaaaaaaaaaaaaaa'), null);
    assert.equal(seen.institutionId.toString(), institutionA);
  } finally { AcademicProgrammeModel.findOne = original; }

  const originalFind = AcademicProgrammeModel.find;
  let listFilter;
  let chain;
  try {
    AcademicProgrammeModel.find = filter => {
      listFilter = filter;
      chain = { sort() { return this; }, skip() { return this; }, limit() { return this; }, exec: async () => [] };
      return chain;
    };
    await listAcademicProgrammes(createTenantContext(institutionA), { status: 'draft' });
    assert.equal(listFilter.institutionId.toString(), institutionA);
    assert.equal(listFilter.status, 'draft');
  } finally { AcademicProgrammeModel.find = originalFind; }
});

test('lifecycle service refuses an unconfigured and unauthorised state mutation before writes', async () => {
  const context = createTenantContext('111111111111111111111111');
  const id = new Types.ObjectId().toString();
  const actor = new Types.ObjectId().toString();
  const originalFind = AcademicProgrammeModel.findOne;
  const originalPolicyFind = AcademicProgrammePolicyModel.findOne;
  const originalUpdate = AcademicProgrammeModel.findOneAndUpdate;
  let writes = 0;
  try {
    AcademicProgrammeModel.findOne = () => ({ exec: async () => ({ _id: new Types.ObjectId(id), institutionId: context.institutionId, status: 'draft' }) });
    AcademicProgrammePolicyModel.findOne = () => ({ exec: async () => ({ transitions: [], requireAccreditationBeforeActivation: false }) });
    AcademicProgrammeModel.findOneAndUpdate = () => { writes++; return { exec: async () => null }; };
    await assert.rejects(transitionAcademicProgramme(context, actor, id, 'active'), /disabled by institutional policy/);
    assert.equal(writes, 0);
  } finally {
    AcademicProgrammeModel.findOne = originalFind;
    AcademicProgrammePolicyModel.findOne = originalPolicyFind;
    AcademicProgrammeModel.findOneAndUpdate = originalUpdate;
  }
});

test('programme permissions are scope-bound and do not grant records across tenants or units', () => {
  const personA = new Types.ObjectId().toString();
  const member = { _id: new Types.ObjectId().toString(), scope: 'institution', roles: ['registrar'] };
  assert.equal(evaluateMembershipAuthorization([member], { institutionId: '111111111111111111111111', personId: personA, permission: 'academic.programme.manage' }).allowed, true);
  assert.equal(evaluateMembershipAuthorization([member], { institutionId: '111111111111111111111111', personId: personA, permission: 'academic.programme.policy.manage' }).allowed, true);
  const unitMember = { ...member, scope: 'unit', organisationUnitId: new Types.ObjectId('222222222222222222222222') };
  assert.equal(evaluateMembershipAuthorization([unitMember], { institutionId: '111111111111111111111111', personId: personA, permission: 'academic.programme.read', organisationUnitId: '333333333333333333333333' }).allowed, false);
  assert.equal(evaluateMembershipAuthorization([], { institutionId: '111111111111111111111111', personId: personA, permission: 'academic.programme.read' }).allowed, false);
});

test('programme routes are registered and require authenticated shared session and tenant agreement', async () => {
  const institutionId = new Types.ObjectId().toString();
  const id = new Types.ObjectId().toString();
  for (const [method, path] of [
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes`],
    ['PATCH', `/api/v1/institutions/${institutionId}/academic-programmes/${id}`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/submit`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/transition`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/versions`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/specialisations`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/requirements`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/coordinators`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/suspend`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/activate`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/retire`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/accreditations/${new Types.ObjectId()}`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/${id}/reviews/${new Types.ObjectId()}`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-programmes/policy`]
  ]) {
    const response = await app.inject({ method, url: path, headers: { 'x-institution-id': institutionId }, payload: method === 'GET' ? undefined : {} });
    assert.equal(response.statusCode, 401, `${method} ${path}`);
  }
  const mismatch = await app.inject({ method: 'GET', url: `/api/v1/institutions/${institutionId}/academic-programmes`, headers: { cookie: 'veltrix_session=invalid-session-token', 'x-institution-id': new Types.ObjectId().toString() } });
  assert.equal(mismatch.statusCode, 401);
});

test('all Phase 2 supporting models are tenant-owned, strict, timestamped, and query-indexed', () => {
  for (const model of [ProgrammeSpecialisationModel, ProgrammeRequirementModel, ProgrammeAccreditationModel, ProgrammeReviewModel]) {
    const schema = model.schema;
    assert.equal(schema.path('institutionId').options.required, true, model.modelName);
    assert.equal(schema.path('institutionId').options.immutable, true, model.modelName);
    assert.equal(schema.path('programmeId').options.required, true, model.modelName);
    assert.equal(schema.path('createdBy').options.required, true, model.modelName);
    assert.equal(schema.options.timestamps, true, model.modelName);
    assert.equal(schema.options.strict, 'throw', model.modelName);
    assert.ok(schema.indexes().some(([keys]) => keys.institutionId === 1 && keys.programmeId === 1), model.modelName);
  }
  assert.equal(GovernanceRecordModel.schema.path('decisionComment').options.maxlength, 4000);
});

test('supporting record validators normalize identifiers and guard date/review completion rules', () => {
  assert.equal(specialisationSchema.parse({ code: 'cs-ai', name: 'Artificial Intelligence' }).code, 'CS-AI');
  assert.equal(requirementSchema.safeParse({ requirementType: 'credit', description: 'Earn 120 credits', institutionId: new Types.ObjectId().toString() }).success, false);
  assert.equal(reviewSchema.safeParse({ reviewType: 'periodic', status: 'completed' }).success, false);
  assert.equal(reviewUpdateSchema.safeParse({ status: 'completed' }).success, false);
  assert.equal(accreditationUpdateSchema.safeParse({ approvalDate: '2026-05-02', expiryDate: '2026-05-01' }).success, false);
  assert.equal(programmePolicySchema.safeParse({ transitions: [
    { from: 'draft', to: 'proposed', enabled: true }, { from: 'draft', to: 'proposed', enabled: false }
  ] }).success, false);
});

test('rejected programme submissions keep linked history and only supported resubmission transitions are enabled', () => {
  assert.deepEqual(PROGRAMME_TRANSITIONS.pending_approval, []);
  assert.ok(PROGRAMME_TRANSITIONS.rejected.includes('draft'));
  assert.ok(PROGRAMME_TRANSITIONS.rejected.includes('proposed'));
  assert.equal(ProgrammeApprovalModel.schema.path('governanceRecordId').options.immutable, true);
  assert.equal(ProgrammeVersionModel.schema.path('governanceRecordId').options.immutable, true);
});
