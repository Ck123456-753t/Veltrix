import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';

import { AcademicDisciplineModel } from '../dist/core/academic/academic-discipline.model.js';
import { OrganisationUnitModel } from '../dist/core/organisation/organisation-unit.model.js';
import { CampusModel } from '../dist/core/campuses/campus.model.js';
import {
  academicDisciplineRepository,
  createAcademicDiscipline
} from '../dist/core/academic/academic-discipline.service.js';
import { createTenantContext } from '../dist/core/tenancy/tenant-context.js';
import { evaluateMembershipAuthorization } from '../dist/core/authorization/authorization.service.js';
import {
  createAcademicDisciplineSchema,
  updateAcademicDisciplineSchema
} from '../dist/core/academic/academic.validation.js';
import { retireAcademicDiscipline, updateAcademicDiscipline } from '../dist/core/academic/academic-discipline.service.js';
import { buildApp } from '../dist/app.js';
import { config } from '../dist/config/env.js';

let app;

before(async () => {
  app = await buildApp(config);
});

after(async () => {
  await app.close();
});

test('academic discipline model is tenant-owned, immutable, strict, and indexed', () => {
  const schema = AcademicDisciplineModel.schema;
  assert.equal(schema.path('institutionId').options.required, true);
  assert.equal(schema.path('institutionId').options.immutable, true);
  assert.equal(schema.path('organisationUnitId').options.required, true);
  assert.equal(schema.path('organisationUnitId').options.immutable, true);
  assert.equal(schema.path('createdBy').options.required, true);
  assert.equal(schema.path('createdBy').options.immutable, true);
  assert.equal(schema.options.timestamps, true);
  assert.equal(schema.options.strict, 'throw');
  assert.ok(schema.indexes().some(([keys, options]) =>
    keys.institutionId === 1 && keys.code === 1 && options.unique === true
  ));
});

test('academic discipline repository cannot retrieve a record owned by another tenant', async () => {
  const institutionA = '111111111111111111111111';
  const institutionB = '999999999999999999999999';
  const originalFindOne = AcademicDisciplineModel.findOne;
  let observedFilter;
  try {
    AcademicDisciplineModel.findOne = filter => {
      observedFilter = filter;
      return {
        exec: async () => filter.institutionId.toString() === institutionB
          ? { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', institutionId: institutionB }
          : null
      };
    };

    const record = await academicDisciplineRepository(createTenantContext(institutionA))
      .findById('aaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(observedFilter.institutionId.toString(), institutionA);
    assert.equal(record, null);
  } finally {
    AcademicDisciplineModel.findOne = originalFindOne;
  }
});

test('discipline creation derives tenant and campus ownership from its academic unit', async () => {
  const institutionId = '111111111111111111111111';
  const organisationUnitId = '333333333333333333333333';
  const campusId = '555555555555555555555555';
  const actorId = '222222222222222222222222';
  const originalUnitFindOne = OrganisationUnitModel.findOne;
  const originalCampusFindOne = CampusModel.findOne;
  const originalCreate = AcademicDisciplineModel.create;
  let observedUnitFilter;
  let observedDocument;
  try {
    OrganisationUnitModel.findOne = filter => {
      observedUnitFilter = filter;
      return { exec: async () => ({
        _id: new Types.ObjectId(organisationUnitId),
        institutionId: new Types.ObjectId(institutionId),
        campusId: new Types.ObjectId(campusId),
        domain: 'academic_administration',
        unitType: 'academic_department'
      }) };
    };
    CampusModel.findOne = filter => ({
      exec: async () => filter.institutionId.toString() === institutionId
        ? { _id: new Types.ObjectId(campusId), institutionId: new Types.ObjectId(institutionId) }
        : null
    });
    AcademicDisciplineModel.create = async document => {
      observedDocument = document;
      return document;
    };
    const created = await createAcademicDiscipline(
      createTenantContext(institutionId), actorId, {
        organisationUnitId, code: 'BIO', name: 'Biology'
      }
    );
    assert.equal(observedUnitFilter.institutionId.toString(), institutionId);
    assert.equal(observedDocument.institutionId.toString(), institutionId);
    assert.equal(created.organisationUnitId.toString(), organisationUnitId);
    assert.equal(created.campusId.toString(), campusId);
  } finally {
    OrganisationUnitModel.findOne = originalUnitFindOne;
    CampusModel.findOne = originalCampusFindOne;
    AcademicDisciplineModel.create = originalCreate;
  }
});

test('academic discipline permissions respect role, permission, and assigned unit scope', () => {
  const baseRequest = {
    institutionId: '111111111111111111111111',
    personId: '222222222222222222222222'
  };
  const unitA = '333333333333333333333333';
  const unitB = '444444444444444444444444';
  const objectId = value => ({ toString: () => value });
  const membership = (role, scope = 'unit', organisationUnitId = unitA) => ({
    _id: objectId('aaaaaaaaaaaaaaaaaaaaaaaa'),
    scope,
    campusId: null,
    organisationUnitId: objectId(organisationUnitId),
    roles: [role]
  });

  assert.equal(evaluateMembershipAuthorization([membership('lecturer')], {
    ...baseRequest, permission: 'academic.discipline.read', organisationUnitId: unitA
  }).allowed, true);
  assert.equal(evaluateMembershipAuthorization([membership('lecturer')], {
    ...baseRequest, permission: 'academic.discipline.manage', organisationUnitId: unitA
  }).allowed, false);
  assert.equal(evaluateMembershipAuthorization([membership('department_head')], {
    ...baseRequest, permission: 'academic.discipline.manage', organisationUnitId: unitA
  }).allowed, true);
  assert.equal(evaluateMembershipAuthorization([membership('department_head')], {
    ...baseRequest, permission: 'academic.discipline.manage', organisationUnitId: unitB
  }).reason, 'scope_mismatch');
  assert.equal(evaluateMembershipAuthorization([membership('student')], {
    ...baseRequest, permission: 'academic.discipline.read', organisationUnitId: unitA
  }).allowed, false);
});

test('discipline request validation canonicalizes codes and rejects injected fields', () => {
  const parsed = createAcademicDisciplineSchema.parse({
    organisationUnitId: new Types.ObjectId().toString(),
    code: ' bio-sci ',
    name: 'Biological Sciences',
    aliases: ['Biology']
  });
  assert.equal(parsed.code, 'BIO-SCI');
  assert.deepEqual(parsed.aliases, ['Biology']);
  assert.equal(createAcademicDisciplineSchema.safeParse({
    organisationUnitId: new Types.ObjectId().toString(),
    code: 'BIO',
    name: 'Biology',
    institutionId: new Types.ObjectId().toString()
  }).success, false);
});

test('discipline update validation rejects empty and invalid date-range changes', () => {
  assert.equal(updateAcademicDisciplineSchema.safeParse({}).success, false);
  assert.equal(updateAcademicDisciplineSchema.safeParse({
    effectiveFrom: '2026-06-01T00:00:00.000Z',
    effectiveTo: '2026-01-01T00:00:00.000Z'
  }).success, false);
  assert.equal(updateAcademicDisciplineSchema.safeParse({ status: 'retired' }).success, false);
});

test('retirement cannot be used to bypass the audited retirement transition', async () => {
  const context = createTenantContext('111111111111111111111111');
  const disciplineId = new Types.ObjectId().toString();
  const actorId = new Types.ObjectId().toString();
  const originalFindOne = AcademicDisciplineModel.findOne;
  let updateCalled = false;
  try {
    AcademicDisciplineModel.findOne = () => ({
      exec: async () => ({
        _id: new Types.ObjectId(disciplineId),
        institutionId: context.institutionId,
        organisationUnitId: new Types.ObjectId('333333333333333333333333'),
        status: 'active',
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z')
      })
    });
    const originalUpdate = AcademicDisciplineModel.findOneAndUpdate;
    AcademicDisciplineModel.findOneAndUpdate = () => {
      updateCalled = true;
      return { exec: async () => null };
    };
    try {
      await assert.rejects(
        updateAcademicDiscipline(context, actorId, disciplineId, { status: 'retired' }),
        /retired through the retire operation/
      );
      assert.equal(updateCalled, false);
    } finally {
      AcademicDisciplineModel.findOneAndUpdate = originalUpdate;
    }
  } finally {
    AcademicDisciplineModel.findOne = originalFindOne;
  }
});

test('academic discipline endpoints require the shared authenticated session', async () => {
  const institutionId = new Types.ObjectId().toString();
  const endpoints = [
    ['GET', `/api/v1/institutions/${institutionId}/academic-disciplines`],
    ['GET', `/api/v1/institutions/${institutionId}/academic-disciplines/${new Types.ObjectId()}`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-disciplines`],
    ['PATCH', `/api/v1/institutions/${institutionId}/academic-disciplines/${new Types.ObjectId()}`],
    ['POST', `/api/v1/institutions/${institutionId}/academic-disciplines/${new Types.ObjectId()}/retire`]
  ];

  for (const [method, url] of endpoints) {
    const response = await app.inject({
      method,
      url,
      headers: { 'x-institution-id': institutionId },
      payload: method === 'GET' ? undefined : {}
    });
    assert.equal(response.statusCode, 401, `${method} ${url}`);
  }
});

test('academic discipline endpoints reject mismatched tenant path and header', async () => {
  const institutionId = new Types.ObjectId().toString();
  const otherInstitutionId = new Types.ObjectId().toString();
  const response = await app.inject({
    method: 'GET',
    url: `/api/v1/institutions/${institutionId}/academic-disciplines`,
    headers: {
      cookie: 'veltrix_session=invalid-session-token',
      'x-institution-id': otherInstitutionId
    }
  });
  assert.equal(response.statusCode, 401);
});