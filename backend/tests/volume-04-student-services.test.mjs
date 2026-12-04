import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose, { Types } from 'mongoose';
import { registerTypeScriptSourceLoader } from './helpers/typescript-source-loader.mjs';
import { connectVolume04TestDatabase, VOLUME04_TEST_DATABASE_NAME } from './helpers/volume04-test-database.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const backendRoot = resolve(here, '..');
registerTypeScriptSourceLoader(resolve(backendRoot, 'src'));

const { buildApp } = await import('../src/app.ts');
const { config } = await import('../src/config/env.ts');
const { StudentProfileModel } = await import('../src/core/student-services/student-profile.model.ts');
const { StudentDocumentModel } = await import('../src/core/student-services/student-document.model.ts');
const { StudentNotificationModel } = await import('../src/core/student-services/student-notification.model.ts');
const { StudentWorkflowModel } = await import('../src/core/student-services/student-workflow.model.ts');
const { StudentPreferenceModel } = await import('../src/core/student-services/student-preference.model.ts');
const { StudentAdministrationRecordModel } = await import('../src/core/student-services/student-administration-record.model.ts');
const accommodation = await import('../src/core/student-services/accommodation.model.ts');
const facilities = await import('../src/core/student-services/facilities.model.ts');
const attachment = await import('../src/core/student-services/attachment.model.ts');
const graduate = await import('../src/core/student-services/graduate.model.ts');
const shared = await import('../src/core/student-services/student-service.shared.ts');
const { PersonModel } = await import('../src/core/identity/person.model.ts');
const { CredentialModel } = await import('../src/core/authentication/credential.model.ts');
const { SessionModel } = await import('../src/core/sessions/session.model.ts');
const { MembershipModel } = await import('../src/core/memberships/membership.model.ts');
const { InstitutionModel } = await import('../src/core/institutions/institution.model.ts');
const { CampusModel } = await import('../src/core/campuses/campus.model.ts');
const { AuditLogModel } = await import('../src/core/audit/audit-log.model.ts');

let app;
let tenantA;
let tenantB;
let campusA;
let campusB;
let registrar;
let student;
let otherStudent;
let registrarMembership;
let studentMembership;
let registrarToken;
let studentToken;
let otherStudentToken;
let profile;

async function closeTestResources() {
  try {
    await app?.close();
  } finally {
    app = undefined;
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
}

before(async () => {
  const { databaseName } = await connectVolume04TestDatabase({
    uri: config.MONGODB_URI,
    applicationDatabaseName: config.MONGODB_DB_NAME,
  });
  console.info(`Volume 04 tests using isolated database: ${VOLUME04_TEST_DATABASE_NAME}`);
  if (databaseName !== VOLUME04_TEST_DATABASE_NAME) {
    throw new Error(`Connected database did not match the required isolated target ${VOLUME04_TEST_DATABASE_NAME}; no fixtures were created.`);
  }

  try {
    if (mongoose.connection.name !== databaseName) {
      throw new Error(`Connected database did not match the required isolated target ${VOLUME04_TEST_DATABASE_NAME}; no fixtures were created.`);
    }

    const database = mongoose.connection.db;
    if (!database || database.databaseName !== databaseName) {
      throw new Error(`Connected database did not match the required isolated target ${VOLUME04_TEST_DATABASE_NAME}; no fixtures were created.`);
    }
    const collections = await database.collections();
    await Promise.all(collections
      .filter(collection => !collection.collectionName.startsWith('system.'))
      .map(collection => collection.deleteMany({})));

    [tenantA, tenantB] = await Promise.all([
      InstitutionModel.create({ tenantKey: 'volume04-a', legalName: 'Volume 04 Test A', displayName: 'Volume 04 Test A', institutionCode: 'V04A', institutionType: 'public_university', countryCode: 'US', status: 'active' }),
      InstitutionModel.create({ tenantKey: 'volume04-b', legalName: 'Volume 04 Test B', displayName: 'Volume 04 Test B', institutionCode: 'V04B', institutionType: 'public_university', countryCode: 'US', status: 'active' }),
    ]);
    [campusA, campusB] = await Promise.all([
      CampusModel.create({ institutionId: tenantA._id, name: 'Test Campus', code: 'TEST', campusType: 'main', countryCode: 'US', status: 'active' }),
      CampusModel.create({ institutionId: tenantA._id, name: 'Second Test Campus', code: 'TEST-2', campusType: 'satellite', countryCode: 'US', status: 'active' }),
    ]);
    const [registrarPerson, studentPerson, otherStudentPerson] = await Promise.all([
      PersonModel.create({ displayName: 'Volume 04 Registrar', status: 'active' }),
      PersonModel.create({ displayName: 'Volume 04 Student', status: 'active' }),
      PersonModel.create({ displayName: 'Volume 04 Other Student', status: 'active' }),
    ]);
    registrar = registrarPerson;
    student = studentPerson;
    otherStudent = otherStudentPerson;
    const [registrarCredential, studentCredential, otherStudentCredential] = await Promise.all([
      CredentialModel.create({ personId: registrar._id, identifierType: 'email', identifierNormalized: 'registrar-v04@example.test', identifierDisplay: 'registrar-v04@example.test', credentialStatus: 'active', passwordHash: 'not-used-in-test' }),
      CredentialModel.create({ personId: student._id, identifierType: 'email', identifierNormalized: 'student-v04@example.test', identifierDisplay: 'student-v04@example.test', credentialStatus: 'active', passwordHash: 'not-used-in-test' }),
      CredentialModel.create({ personId: otherStudent._id, identifierType: 'email', identifierNormalized: 'student2-v04@example.test', identifierDisplay: 'student2-v04@example.test', credentialStatus: 'active', passwordHash: 'not-used-in-test' }),
    ]);
    registrarToken = randomBytes(32).toString('base64url');
    studentToken = randomBytes(32).toString('base64url');
    otherStudentToken = randomBytes(32).toString('base64url');
    await Promise.all([
      SessionModel.create({ personId: registrar._id, credentialId: registrarCredential._id, tokenHash: createHash('sha256').update(registrarToken).digest('hex'), expiresAt: new Date(Date.now() + 60_000) }),
      SessionModel.create({ personId: student._id, credentialId: studentCredential._id, tokenHash: createHash('sha256').update(studentToken).digest('hex'), expiresAt: new Date(Date.now() + 60_000) }),
      SessionModel.create({ personId: otherStudent._id, credentialId: otherStudentCredential._id, tokenHash: createHash('sha256').update(otherStudentToken).digest('hex'), expiresAt: new Date(Date.now() + 60_000) }),
    ]);
    [registrarMembership, studentMembership] = await Promise.all([
      MembershipModel.create({ institutionId: tenantA._id, personId: registrar._id, membershipType: 'administrative_staff', roles: ['registrar'], scope: 'institution', status: 'active', validFrom: new Date(Date.now() - 60_000) }),
      MembershipModel.create({ institutionId: tenantA._id, personId: student._id, membershipType: 'student', roles: ['student'], campusId: campusA._id, scope: 'campus', status: 'active', validFrom: new Date(Date.now() - 60_000) }),
      MembershipModel.create({ institutionId: tenantA._id, personId: otherStudent._id, membershipType: 'student', roles: ['student'], campusId: campusA._id, scope: 'campus', status: 'active', validFrom: new Date(Date.now() - 60_000) }),
    ]);
    profile = await StudentProfileModel.create({ institutionId: tenantA._id, personId: student._id, registrationNumber: 'V04-001', campusId: campusA._id, academicStatus: 'final_year', createdBy: registrar._id, updatedBy: registrar._id });
    await StudentProfileModel.create({ institutionId: tenantB._id, personId: registrar._id, registrationNumber: 'OTHER-001', academicStatus: 'active', createdBy: registrar._id, updatedBy: registrar._id });
    await Promise.all([
      StudentProfileModel.init(), StudentDocumentModel.init(), StudentNotificationModel.init(), StudentWorkflowModel.init(),
      StudentPreferenceModel.init(), accommodation.AccommodationApplicationModel.init(), accommodation.RoomAllocationModel.init(),
      facilities.FacilityModel.init(), attachment.AttachmentApplicationModel.init(), graduate.GraduationTransitionModel.init(),
      StudentAdministrationRecordModel.init(),
    ]);
    app = await buildApp({ ...config, NODE_ENV: 'test', LOG_LEVEL: 'silent', APP_ORIGINS: [] });
    await app.ready();
  } catch (error) {
    try {
      await closeTestResources();
    } catch {
      // Preserve the setup failure while ensuring both application and database cleanup were attempted.
    }
    throw error;
  }
});
after(closeTestResources);

const idA = '111111111111111111111111';
const idB = '999999999999999999999999';
const requestHeaders = (personToken, institutionId = String(tenantA?._id ?? '')) => ({
  cookie: `veltrix_session=${personToken}`,
  'x-institution-id': institutionId,
});

test('the actual Fastify application registers every Volume 04 student-service route', () => {
  const routes = [
    ['GET', '/api/v1/student/profile'], ['PATCH', '/api/v1/student/profile'],
    ['GET', '/api/v1/student/registrations'], ['POST', '/api/v1/student/registrations'],
    ['GET', '/api/v1/student/workflows'], ['GET', '/api/v1/student/dashboard'],
    ['GET', '/api/v1/student/preferences'], ['PATCH', '/api/v1/student/preferences'],
    ['GET', '/api/v1/student/notifications'], ['PATCH', '/api/v1/student/notifications/:notificationId/read'],
    ['POST', '/api/v1/student/documents'], ['GET', '/api/v1/student/documents'],
    ['GET', '/api/v1/student/documents/:documentId/content'],
    ['GET', '/api/v1/student/accommodation'], ['POST', '/api/v1/student/accommodation/applications'],
    ['GET', '/api/v1/student/facilities'], ['GET', '/api/v1/student/facility-requests'],
    ['GET', '/api/v1/student/attachment'], ['GET', '/api/v1/student/attachment/opportunities'],
    ['POST', '/api/v1/student/attachment/opportunities/:opportunityId/applications'],
    ['GET', '/api/v1/student/graduate'], ['POST', '/api/v1/student/graduate/transition'],
    ['GET', '/api/v1/institutions/:institutionId/student-profiles'],
    ['GET', '/api/v1/institutions/:institutionId/student-registers/:resourceType'],
    ['GET', '/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId'],
    ['POST', '/api/v1/institutions/:institutionId/student-registers/:resourceType'],
    ['PATCH', '/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId/decision'],
    ['GET', '/api/v1/institutions/:institutionId/student-reports'],
    ['GET', '/api/v1/institutions/:institutionId/student-reports/:reportType'],
    ['POST', '/api/v1/student/administrative-requests'],
    ['GET', '/api/v1/student/administrative-records'],
    ['POST', '/api/v1/student/graduation-clearance'],
    ['GET', '/api/v1/institutions/:institutionId/student-admin-documents/:recordId/content'],
    ['PATCH', '/api/v1/institutions/:institutionId/student-admin-documents/:recordId/verification'],
    ['POST', '/api/v1/institutions/:institutionId/student-profiles'],
    ['POST', '/api/v1/institutions/:institutionId/student/accommodation/residences'],
    ['POST', '/api/v1/institutions/:institutionId/student/facilities'],
    ['POST', '/api/v1/institutions/:institutionId/student/attachment/opportunities'],
    ['POST', '/api/v1/institutions/:institutionId/student/graduate/opportunities'],
  ];
  for (const [method, url] of routes) assert.equal(app.hasRoute({ method, url }), true, `${method} ${url}`);
});

test('all student service read and mutation routes require an authenticated session', async () => {
  const routes = [
    ['GET', '/api/v1/student/profile'], ['GET', '/api/v1/student/registrations'],
    ['GET', '/api/v1/student/dashboard'], ['GET', '/api/v1/student/accommodation'],
    ['GET', '/api/v1/student/facilities'], ['GET', '/api/v1/student/attachment'],
    ['GET', '/api/v1/student/graduate'], ['GET', '/api/v1/student/documents'],
    ['GET', '/api/v1/student/notifications'],
  ];
  for (const [method, url] of routes) {
    const response = await app.inject({ method, url });
    assert.equal(response.statusCode, 401, `${method} ${url}: ${response.body}`);
  }
});

test('student and administrative routes reject unauthenticated requests even with a supplied institution header', async () => {
  for (const url of ['/api/v1/student/profile', '/api/v1/student/accommodation', '/api/v1/student/facilities', '/api/v1/student/attachment', '/api/v1/student/graduate']) {
    const response = await app.inject({ method: 'GET', url, headers: { 'x-institution-id': idA } });
    assert.equal(response.statusCode, 401, `${url}: a tenant header cannot grant authentication`);
  }
  assert.equal(shared.csrfValid({ method: 'POST', headers: {}, cookies: {} }, []).valueOf(), false);
});

test('student document validation enforces allowlisted MIME, safe filename, valid base64, size and matching signature', () => {
  const pdfBytes = Buffer.from('%PDF-1.7\nvolume 04 test');
  const good = shared.decodeStudentDocument({ base64: pdfBytes.toString('base64'), originalName: 'proof.pdf', contentType: 'application/pdf' });
  assert.equal(good.sizeBytes, pdfBytes.length);
  assert.equal(good.content.toString(), pdfBytes.toString());
  assert.equal(good.sha256.length, 64);
  for (const originalName of ['../proof.pdf', 'folder\\proof.pdf', '', 'x'.repeat(181)]) {
    assert.throws(() => shared.decodeStudentDocument({ base64: pdfBytes.toString('base64'), originalName, contentType: 'application/pdf' }), /filename/);
  }
  assert.throws(() => shared.decodeStudentDocument({ base64: 'bm90IGEgcGRm', originalName: 'proof.pdf', contentType: 'application/pdf' }), /does not match/);
  assert.throws(() => shared.decodeStudentDocument({ base64: '!!!!', originalName: 'proof.pdf', contentType: 'application/pdf' }), /base64/);
  assert.throws(() => shared.decodeStudentDocument({ base64: 'aGVsbG8=', originalName: 'proof.pdf', contentType: 'text/plain' }), /type/);
});

test('student document schema keeps bytes excluded from default projections and records tenant/owner immutably', () => {
  const schema = StudentDocumentModel.schema;
  assert.equal(schema.path('content').options.select, false);
  for (const field of ['institutionId', 'ownerPersonId', 'ownerStudentId', 'uploadedBy']) assert.equal(schema.path(field).options.immutable, true);
  assert.equal(schema.path('institutionId').options.required, true);
  assert.ok(schema.indexes().some(([fields]) => fields.institutionId === 1 && fields.ownerPersonId === 1));
});

test('student profile has institution-unique identifiers and cannot be reassigned to another owner', () => {
  const schema = StudentProfileModel.schema;
  assert.equal(schema.path('institutionId').options.immutable, true);
  assert.equal(schema.path('personId').options.immutable, true);
  assert.ok(schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.registrationNumber === 1 && options.unique));
  assert.ok(schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.personId === 1 && options.unique));
  assert.throws(() => new StudentProfileModel({ institutionId: idA, personId: idB, registrationNumber: 'S-1', createdBy: idB, updatedBy: idB, unexpected: true }), /unexpected|not in schema/i);
});

test('student notifications are institution scoped and support private recipients and campus broadcasts', () => {
  const schema = StudentNotificationModel.schema;
  assert.equal(schema.path('institutionId').options.required, true);
  assert.ok(schema.indexes().some(([fields]) => fields.institutionId === 1 && fields.recipientPersonId === 1));
  assert.ok(schema.indexes().some(([fields]) => fields.institutionId === 1 && fields.campusId === 1 && fields.audience === 1));
  assert.ok(schema.path('recipientPersonId'));
  assert.ok(schema.path('readBy'));
});

test('accommodation schemas scope residence, application, bed, allocation and enforce one active bed/student allocation', () => {
  for (const model of [accommodation.AccommodationResidenceModel, accommodation.AccommodationBlockModel, accommodation.AccommodationRoomModel, accommodation.AccommodationBedModel, accommodation.AccommodationApplicationModel, accommodation.RoomAllocationModel]) {
    assert.equal(model.schema.path('institutionId').options.required, true, model.modelName);
    assert.equal(model.schema.path('institutionId').options.immutable, true, model.modelName);
  }
  assert.ok(accommodation.RoomAllocationModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.bedId === 1 && options.unique && options.partialFilterExpression?.status === 'active'));
  assert.ok(accommodation.RoomAllocationModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.studentId === 1 && options.unique && options.partialFilterExpression?.status === 'active'));
  assert.ok(accommodation.AccommodationApplicationModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.studentId === 1 && fields.termCode === 1 && options.unique));
});

test('facility schemas enforce tenant ownership and active check-in uniqueness', () => {
  for (const model of [facilities.FacilityCategoryModel, facilities.FacilityModel, facilities.FacilityAccessPolicyModel, facilities.FacilityOperatingScheduleModel, facilities.FacilityAnnouncementModel, facilities.FacilityRequestModel, facilities.FacilityUsageModel]) {
    assert.equal(model.schema.path('institutionId').options.required, true, model.modelName);
    assert.equal(model.schema.path('institutionId').options.immutable, true, model.modelName);
  }
  assert.ok(facilities.FacilityUsageModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.facilityId === 1 && fields.studentId === 1 && options.unique));
  const schedule = new facilities.FacilityOperatingScheduleModel({ institutionId: idA, campusId: idB, facilityId: idB, timezone: 'UTC', periods: [{ day: 7, opens: '26:00', closes: '08:00' }], updatedBy: idB });
  assert.ok(schedule.validateSync());
});

test('attachment schemas tenant-scope applications, placements, logbooks, supervisors and assessments', () => {
  for (const model of [attachment.HostOrganisationModel, attachment.AttachmentOpportunityModel, attachment.AttachmentEligibilityModel, attachment.AttachmentApplicationModel, attachment.AttachmentPlacementModel, attachment.AttachmentSupervisorModel, attachment.AttachmentLogbookModel, attachment.AttachmentProgressModel, attachment.AttachmentAssessmentModel]) {
    assert.equal(model.schema.path('institutionId').options.required, true, model.modelName);
  }
  assert.ok(attachment.AttachmentApplicationModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.opportunityId === 1 && fields.studentId === 1 && options.unique));
  assert.ok(attachment.AttachmentLogbookModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.placementId === 1 && fields.weekStarting === 1 && options.unique));
  assert.ok(attachment.AttachmentAssessmentModel.schema.path('assessorPersonId'));
  assert.ok(attachment.AttachmentAssessmentModel.schema.path('studentId'));
});

test('graduate transition, profile, alumni, opportunity and outcome models are institution-owned and unique where required', () => {
  for (const model of [graduate.GraduationTransitionModel, graduate.GraduateProfileModel, graduate.AlumniProfileModel, graduate.CareerOpportunityModel, graduate.GraduateOpportunityApplicationModel, graduate.GraduateOutcomeModel]) {
    assert.equal(model.schema.path('institutionId').options.required, true, model.modelName);
  }
  assert.ok(graduate.GraduationTransitionModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.studentId === 1 && options.unique));
  assert.ok(graduate.AlumniProfileModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.studentId === 1 && options.unique));
});

test('workflow transition checks role, transition rule and tenant-scoped compare-and-set filter', async () => {
  const original = StudentWorkflowModel.findOneAndUpdate;
  let filter;
  try {
    StudentWorkflowModel.findOneAndUpdate = (query) => { filter = query; return { exec: async () => ({ currentStatus: 'eligible' }) }; };
    const access = { context: { institutionId: new Types.ObjectId(idA) }, personId: idB, roles: ['accommodation_officer'], matchedRole: 'accommodation_officer' };
    const result = await shared.transitionStudentWorkflow({ access, resourceType: 'accommodation_application', resourceId: idB, from: 'submitted', to: 'eligible', action: 'eligibility', actorRole: 'accommodation_officer' });
    assert.equal(result.currentStatus, 'eligible');
    assert.equal(String(filter.institutionId), idA);
    assert.equal(filter.resourceId, idB);
    assert.equal(filter.currentStatus, 'submitted');
    await assert.rejects(shared.transitionStudentWorkflow({ access, resourceType: 'accommodation_application', resourceId: idB, from: 'submitted', to: 'allocated', action: 'allocate', actorRole: 'student' }), /not authorized/);
  } finally { StudentWorkflowModel.findOneAndUpdate = original; }
});

test('notifyStudent assigns recipient and institutional audience without crossing tenant boundaries', async () => {
  const original = StudentNotificationModel.create;
  let created;
  try {
    StudentNotificationModel.create = async (value) => { created = value; return value; };
    await shared.notifyStudent({ institutionId: idA, recipientPersonId: idB, category: 'attachment', title: 'Update', message: 'An update is ready.' });
    assert.equal(String(created.institutionId), idA);
    assert.equal(String(created.recipientPersonId), idB);
    assert.equal(created.audience, 'recipient');
    await shared.notifyStudent({ institutionId: idA, campusId: idB, category: 'announcement', title: 'Campus update', message: 'A campus update is available.' });
    assert.equal(String(created.institutionId), idA);
    assert.equal(String(created.campusId), idB);
    assert.equal(created.audience, 'institution');
    assert.equal(created.recipientPersonId, undefined);
  } finally { StudentNotificationModel.create = original; }
});

test('workflows retain unique tenant/resource identity and chronological action history', () => {
  assert.ok(StudentWorkflowModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.resourceType === 1 && fields.resourceId === 1 && options.unique));
  assert.ok(StudentWorkflowModel.schema.path('history'));
  assert.equal(StudentWorkflowModel.schema.path('institutionId').options.immutable, true);
});

test('student routes fail closed without a session even when an institution header is supplied', async () => {
  const routes = ['/api/v1/student/profile', '/api/v1/student/documents', '/api/v1/student/notifications', '/api/v1/student/accommodation', '/api/v1/student/facilities', '/api/v1/student/attachment', '/api/v1/student/graduate'];
  for (const url of routes) {
    const response = await app.inject({ method: 'GET', url, headers: { 'x-institution-id': idA } });
    assert.equal(response.statusCode, 401, `${url}: no session is accepted without server-side membership validation`);
  }
  const pathMismatch = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${idB}/student/graduate/transitions/${idA}/eligibility`, headers: { 'x-institution-id': idA }, payload: { status: 'eligible', decision: 'test' } });
  assert.ok([400, 401, 403, 404].includes(pathMismatch.statusCode));
});

test('institution student directory requires authentication, institution and student.read permission', async () => {
  const url = `/api/v1/institutions/${idA}/student-profiles`;
  const anonymous = await app.inject({ method: 'GET', url, headers: { 'x-institution-id': idA } });
  assert.equal(anonymous.statusCode, 401);
  const mismatch = await app.inject({ method: 'GET', url, headers: { 'x-institution-id': idB } });
  assert.equal(mismatch.statusCode, 401);
  const invalidQuery = await app.inject({ method: 'GET', url, headers: { 'x-institution-id': idA }, query: { limit: '1000' } });
  assert.ok([400, 401].includes(invalidQuery.statusCode));
});

test('student directory is paginated, institution isolated, campus scoped, and returns only its DTO fields', async () => {
  const response = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-profiles?limit=1`, headers: requestHeaders(registrarToken) });
  assert.equal(response.statusCode, 200, response.body);
  const payload = response.json();
  assert.equal(payload.pagination.total, 1);
  assert.equal(payload.items.length, 1);
  assert.equal(payload.items[0].studentNumber, 'V04-001');
  assert.equal(payload.items[0].displayName, 'Volume 04 Student');
  assert.equal(payload.items[0].id, String(profile._id));
  assert.equal('personId' in payload.items[0], false);
  assert.equal('institutionId' in payload.items[0], false);
  const foreignHeader = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantB._id}/student-profiles`, headers: requestHeaders(registrarToken, String(tenantA._id)) });
  assert.equal(foreignHeader.statusCode, 404);
  const studentForbidden = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-profiles`, headers: requestHeaders(studentToken) });
  assert.equal(studentForbidden.statusCode, 403);
});

test('student profile and preferences access remain bound to the authenticated student owner', async () => {
  const headers = requestHeaders(studentToken);
  const profileResponse = await app.inject({ method: 'GET', url: '/api/v1/student/profile', headers });
  assert.equal(profileResponse.statusCode, 200, profileResponse.body);
  assert.equal(profileResponse.json().item.registrationNumber, 'V04-001');
  const prefResponse = await app.inject({ method: 'PATCH', url: '/api/v1/student/preferences', headers: { ...headers, cookie: `veltrix_session=${studentToken}; veltrix_csrf=${'x'.repeat(48)}`, 'x-csrf-token': 'x'.repeat(48) }, payload: { theme: 'dark', textScale: 'large', highContrast: true } });
  assert.equal(prefResponse.statusCode, 200, prefResponse.body);
  const prefs = await StudentPreferenceModel.findOne({ institutionId: tenantA._id, personId: student._id }).lean();
  assert.equal(prefs.theme, 'dark');
  assert.equal(prefs.highContrast, true);
  const noStudentGrant = await app.inject({ method: 'GET', url: '/api/v1/student/profile', headers: requestHeaders(registrarToken) });
  assert.equal(noStudentGrant.statusCode, 403);
});

test('student documents persist bytes privately, list metadata only, and prevent cross-owner/tenant download', async () => {
  const bytes = Buffer.from('%PDF-1.7\nVolume 04 isolated document');
  const headers = { ...requestHeaders(studentToken), cookie: `veltrix_session=${studentToken}; veltrix_csrf=${'d'.repeat(48)}`, 'x-csrf-token': 'd'.repeat(48) };
  const uploaded = await app.inject({ method: 'POST', url: '/api/v1/student/documents', headers, payload: { resourceType: 'student_profile', resourceId: String(profile._id), category: 'identification', originalName: 'identity.pdf', contentType: 'application/pdf', base64: bytes.toString('base64') } });
  assert.equal(uploaded.statusCode, 201, uploaded.body);
  const documentId = uploaded.json().item.id;
  const stored = await StudentDocumentModel.findById(documentId).select('+content').lean();
  assert.equal(stored.content.toString(), bytes.toString());
  assert.equal(stored.sha256, createHash('sha256').update(bytes).digest('hex'));
  const list = await app.inject({ method: 'GET', url: '/api/v1/student/documents', headers: requestHeaders(studentToken) });
  assert.equal(list.statusCode, 200, list.body);
  assert.equal('content' in list.json().items[0], false);
  const download = await app.inject({ method: 'GET', url: `/api/v1/student/documents/${documentId}/content`, headers: requestHeaders(studentToken) });
  assert.equal(download.statusCode, 200, download.body);
  assert.equal(download.body, bytes.toString());
  assert.equal(download.headers['content-type'], 'application/pdf');
  const foreign = await app.inject({ method: 'GET', url: `/api/v1/student/documents/${documentId}/content`, headers: requestHeaders(otherStudentToken) });
  assert.equal(foreign.statusCode, 404);
  const forged = await StudentDocumentModel.create({ institutionId: tenantB._id, ownerPersonId: student._id, ownerStudentId: profile._id, resourceType: 'student_profile', resourceId: 'foreign', category: 'other', originalName: 'other.pdf', contentType: 'application/pdf', sizeBytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), content: bytes, uploadedBy: registrar._id });
  const crossTenant = await app.inject({ method: 'GET', url: `/api/v1/student/documents/${forged._id}/content`, headers: requestHeaders(studentToken) });
  assert.equal(crossTenant.statusCode, 404);
});

test('recipient notifications are private while campus-wide announcements remain tenant and campus scoped', async () => {
  await shared.notifyStudent({ institutionId: String(tenantA._id), recipientPersonId: String(student._id), category: 'attachment', title: 'Private update', message: 'Your placement update is ready.' });
  await shared.notifyStudent({ institutionId: String(tenantA._id), campusId: String(campusA._id), category: 'announcement', title: 'Campus update', message: 'Campus facilities update.' });
  const response = await app.inject({ method: 'GET', url: '/api/v1/student/notifications', headers: requestHeaders(studentToken) });
  assert.equal(response.statusCode, 200, response.body);
  const titles = response.json().items.map(item => item.title);
  assert.ok(titles.includes('Private update'));
  assert.ok(titles.includes('Campus update'));
  assert.equal(titles.includes('Foreign tenant notice'), false);
  const foreignNotice = await StudentNotificationModel.create({ institutionId: tenantB._id, recipientPersonId: student._id, audience: 'recipient', category: 'system', title: 'Foreign tenant notice', message: 'Must never leak.' });
  assert.ok(foreignNotice);
  const second = await app.inject({ method: 'GET', url: '/api/v1/student/notifications', headers: requestHeaders(studentToken) });
  assert.equal(second.json().items.some(item => item.title === 'Foreign tenant notice'), false);
});

test('student registration, accommodation, attachment and graduate transitions persist in isolated tenant', async () => {
  const studentHeaders = { ...requestHeaders(studentToken), cookie: `veltrix_session=${studentToken}; veltrix_csrf=${'s'.repeat(48)}`, 'x-csrf-token': 's'.repeat(48) };
  const registration = await app.inject({ method: 'POST', url: '/api/v1/student/registrations', headers: studentHeaders, payload: { registrationType: 'semester', academicYear: '2026/2027', semester: 'Semester 1' } });
  assert.equal(registration.statusCode, 201, registration.body);
  assert.equal(registration.json().item.institutionId, String(tenantA._id));
  assert.ok(await StudentWorkflowModel.findOne({ institutionId: tenantA._id, resourceType: 'student_registration', resourceId: registration.json().item._id }));

  const residence = await accommodation.AccommodationResidenceModel.create({ institutionId: tenantA._id, campusId: campusA._id, code: 'R1', name: 'Test Residence', createdBy: registrar._id });
  const accommodationApply = await app.inject({ method: 'POST', url: '/api/v1/student/accommodation/applications', headers: studentHeaders, payload: { termCode: '2026/2027', preferences: [String(residence._id)] } });
  assert.equal(accommodationApply.statusCode, 201, accommodationApply.body);
  assert.equal(String(accommodationApply.json().item.studentId), String(profile._id));
  assert.ok(await StudentWorkflowModel.findOne({ institutionId: tenantA._id, resourceType: 'accommodation_application', resourceId: String(accommodationApply.json().item._id) }));

  const host = await attachment.HostOrganisationModel.create({ institutionId: tenantA._id, name: 'Test Host', createdBy: registrar._id, status: 'active' });
  const opportunity = await attachment.AttachmentOpportunityModel.create({ institutionId: tenantA._id, campusId: campusA._id, hostOrganisationId: host._id, title: 'Test placement', description: 'A test placement opportunity.', startsAt: new Date(Date.now() + 86_400_000), endsAt: new Date(Date.now() + 172_800_000), deadline: new Date(Date.now() + 43_200_000), capacity: 1, status: 'published', createdBy: registrar._id });
  const attachmentApply = await app.inject({ method: 'POST', url: `/api/v1/student/attachment/opportunities/${opportunity._id}/applications`, headers: studentHeaders, payload: { statement: 'I would like to apply.' } });
  assert.equal(attachmentApply.statusCode, 201, attachmentApply.body);
  assert.equal(String(attachmentApply.json().item.studentId), String(profile._id));

  const graduateStart = await app.inject({ method: 'POST', url: '/api/v1/student/graduate/transition', headers: studentHeaders, payload: {} });
  assert.equal(graduateStart.statusCode, 201, graduateStart.body);
  assert.equal(String(graduateStart.json().item.studentId), String(profile._id));
  assert.ok(await graduate.GraduationTransitionModel.findOne({ institutionId: tenantA._id, studentId: profile._id }));
  assert.equal(await accommodation.AccommodationApplicationModel.countDocuments({ institutionId: tenantB._id }).exec(), 0);
});

test('student-administration model enforces institution ownership, audit history, safe content projections and replay protection', () => {
  const schema = StudentAdministrationRecordModel.schema;
  for (const field of ['institutionId', 'personId', 'resourceType', 'reference', 'createdBy']) assert.equal(schema.path(field).options.immutable, true, field);
  assert.equal(schema.path('content').options.select, false);
  assert.ok(schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.reference === 1 && options.unique));
  assert.ok(schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.personId === 1 && fields.idempotencyKey === 1 && options.unique));
  assert.ok(schema.path('history'));
});

test('administrative workflows create handovers, transfers, progression, completion, holds, requests and student tracking with audit', async () => {
  const headers = { ...requestHeaders(registrarToken), cookie: `veltrix_session=${registrarToken}; veltrix_csrf=${'r'.repeat(48)}`, 'x-csrf-token': 'r'.repeat(48) };
  const create = async (type, payload) => app.inject({ method: 'POST', url: `/api/v1/institutions/${tenantA._id}/student-registers/${type}`, headers, payload });
  const applicant = await PersonModel.create({ displayName: 'Volume 04 Applicant', status: 'active' });
  const applicantProfile = await StudentProfileModel.create({ institutionId: tenantA._id, personId: applicant._id, registrationNumber: 'V04-APP-001', campusId: campusA._id, academicStatus: 'applicant', createdBy: registrar._id, updatedBy: registrar._id });
  const handover = await create('admission-handovers', { studentId: String(applicantProfile._id), sourceReference: 'OFFER-2026-001', intake: '2026-FALL' });
  assert.equal(handover.statusCode, 201, handover.body);
  const handoverId = handover.json().item.id;
  const badTransition = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/admission-handovers/${handoverId}/decision`, headers, payload: { action: 'clear' } });
  assert.equal(badTransition.statusCode, 409);
  const accepted = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/admission-handovers/${handoverId}/decision`, headers, payload: { action: 'accept', comment: 'Offer verified in Admissions.' } });
  assert.equal(accepted.statusCode, 200, accepted.body);
  assert.equal((await StudentProfileModel.findById(applicantProfile._id).lean()).academicStatus, 'active');

  const transfer = await create('campus-transfers', { studentNumber: 'V04-001', toCampusId: String(campusB._id), reason: 'Relocation supported by approved request.' });
  assert.equal(transfer.statusCode, 201, transfer.body);
  const transferResult = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/campus-transfers/${transfer.json().item.id}/decision`, headers, payload: { action: 'approve', comment: 'Approved.' } });
  assert.equal(transferResult.statusCode, 200, transferResult.body);
  assert.equal(String((await StudentProfileModel.findById(profile._id).lean()).campusId), String(campusB._id));
  await StudentProfileModel.updateOne({ _id: profile._id }, { $set: { campusId: campusA._id } });

  const progression = await create('progression-reviews', { studentNumber: 'V04-001', academicPeriod: '2026/2027', category: 'annual-review' });
  assert.equal(progression.statusCode, 201, progression.body);
  const completion = await create('completion-reviews', { studentNumber: 'V04-001', requirements: [{ key: 'credits', office: 'registrar', status: 'cleared' }] });
  assert.equal(completion.statusCode, 201, completion.body);
  const hold = await create('student-holds', { studentNumber: 'V04-001', category: 'library', reason: 'Outstanding material recorded by responsible office.' });
  assert.equal(hold.statusCode, 201, hold.body);
  const holdClear = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/student-holds/${hold.json().item.id}/decision`, headers, payload: { action: 'clear', comment: 'Clearance received.' } });
  assert.equal(holdClear.statusCode, 200, holdClear.body);

  const studentHeaders = { ...requestHeaders(studentToken), cookie: `veltrix_session=${studentToken}; veltrix_csrf=${'u'.repeat(48)}`, 'x-csrf-token': 'u'.repeat(48) };
  const requestPayload = { category: 'other', description: 'Please update my administrative contact record.', idempotencyKey: 'contact-change-2026-001' };
  const request1 = await app.inject({ method: 'POST', url: '/api/v1/student/administrative-requests', headers: studentHeaders, payload: requestPayload });
  assert.equal(request1.statusCode, 201, request1.body);
  const requestReplay = await app.inject({ method: 'POST', url: '/api/v1/student/administrative-requests', headers: studentHeaders, payload: requestPayload });
  assert.equal(requestReplay.statusCode, 200, requestReplay.body);
  assert.equal(requestReplay.json().duplicate, true);
  const tracked = await app.inject({ method: 'GET', url: '/api/v1/student/administrative-records', headers: requestHeaders(studentToken) });
  assert.equal(tracked.statusCode, 200, tracked.body);
  assert.ok(tracked.json().items.some(item => item.id === request1.json().item.id));
  const audit = await AuditLogModel.findOne({ institutionId: tenantA._id, resourceId: request1.json().item.id, action: 'student.administrative_request.submitted' }).lean();
  assert.ok(audit, 'submission creates a permanent audit event');
});

test('administrative registers are institution and campus scoped, filtered and paginated; decisions are compare-and-set', async () => {
  const headers = { ...requestHeaders(registrarToken), cookie: `veltrix_session=${registrarToken}; veltrix_csrf=${'c'.repeat(48)}`, 'x-csrf-token': 'c'.repeat(48) };
  const createResponse = await app.inject({ method: 'POST', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments`, headers, payload: { studentNumber: 'V04-001', startsAt: '2027-01-01', endsAt: '2027-06-01', reason: 'Approved leave period requested for health reasons.' } });
  assert.equal(createResponse.statusCode, 201, createResponse.body);
  const id = createResponse.json().item.id;
  const crossTenant = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantB._id}/student-registers/deferments`, headers: requestHeaders(registrarToken, String(tenantB._id)) });
  assert.equal(crossTenant.statusCode, 403);
  const wrongHeader = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantB._id}/student-registers/deferments`, headers });
  assert.equal(wrongHeader.statusCode, 404);
  const list = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments?limit=1&skip=0&status=submitted`, headers: requestHeaders(registrarToken) });
  assert.equal(list.statusCode, 200, list.body);
  assert.equal(list.json().pagination.total, 1);
  const decisions = await Promise.all(['approve', 'reject'].map(action => app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments/${id}/decision`, headers, payload: { action, comment: `Concurrent ${action} attempt.` } })));
  assert.equal(decisions.filter(response => response.statusCode === 200).length, 1);
  assert.equal(decisions.filter(response => [409, 404].includes(response.statusCode)).length, 1);
});

test('campus-scoped staff cannot read another campus and student roles cannot read staff registers', async () => {
  const scopedOfficer = await PersonModel.create({ displayName: 'Campus Registrar', status: 'active' });
  const credential = await CredentialModel.create({ personId: scopedOfficer._id, identifierType: 'email', identifierNormalized: 'campus-registrar-v04@example.test', identifierDisplay: 'campus-registrar-v04@example.test', credentialStatus: 'active', passwordHash: 'not-used-in-test' });
  const token = randomBytes(32).toString('base64url');
  await SessionModel.create({ personId: scopedOfficer._id, credentialId: credential._id, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 60_000) });
  await MembershipModel.create({ institutionId: tenantA._id, personId: scopedOfficer._id, membershipType: 'administrative_staff', roles: ['registrar'], scope: 'campus', campusId: campusA._id, status: 'active', validFrom: new Date(Date.now() - 60_000) });
  const campusHeaders = requestHeaders(token);
  const allowed = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments?campusId=${campusA._id}`, headers: campusHeaders });
  assert.equal(allowed.statusCode, 200, allowed.body);
  const denied = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments?campusId=${campusB._id}`, headers: campusHeaders });
  assert.equal(denied.statusCode, 403);
  const studentDenied = await app.inject({ method: 'GET', url: `/api/v1/institutions/${tenantA._id}/student-registers/deferments`, headers: requestHeaders(studentToken) });
  assert.equal(studentDenied.statusCode, 403);
});

test('document request approval, private issuance, authorized verification and owner-only audited downloads', async () => {
  const studentHeaders = { ...requestHeaders(studentToken), cookie: `veltrix_session=${studentToken}; veltrix_csrf=${'q'.repeat(48)}`, 'x-csrf-token': 'q'.repeat(48) };
  const request = await app.inject({ method: 'POST', url: '/api/v1/student/administrative-requests', headers: studentHeaders, payload: { category: 'document-request', description: 'Please issue my official enrolment confirmation letter.' } });
  assert.equal(request.statusCode, 201, request.body);
  const requestId = request.json().item.id;
  const staffHeaders = { ...requestHeaders(registrarToken), cookie: `veltrix_session=${registrarToken}; veltrix_csrf=${'w'.repeat(48)}`, 'x-csrf-token': 'w'.repeat(48) };
  const issuedRequest = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/document-requests/${requestId}/decision`, headers: staffHeaders, payload: { action: 'approve', comment: 'Request validated.' } });
  assert.equal(issuedRequest.statusCode, 200, issuedRequest.body);
  const bytes = Buffer.from('%PDF-1.7\nV04 issued document');
  const issue = await app.inject({ method: 'POST', url: `/api/v1/institutions/${tenantA._id}/student-registers/document-issuance`, headers: staffHeaders, payload: { studentNumber: 'V04-001', requestRecordId: requestId, category: 'enrolment-confirmation', fileName: 'enrolment.pdf', contentType: 'application/pdf', base64: bytes.toString('base64') } });
  assert.equal(issue.statusCode, 201, issue.body);
  assert.equal(Object.hasOwn(issue.json().item, 'content'), false);
  const issueId = issue.json().item.id;
  const approve = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/document-issuance/${issueId}/decision`, headers: staffHeaders, payload: { action: 'approve', comment: 'Official issue approved.' } });
  assert.equal(approve.statusCode, 200, approve.body);
  const issueDecision = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-registers/document-issuance/${issueId}/decision`, headers: staffHeaders, payload: { action: 'issue', comment: 'Issued by registry.' } });
  assert.equal(issueDecision.statusCode, 200, issueDecision.body);
  const studentDownload = await app.inject({ method: 'GET', url: `/api/v1/student/administrative-records/${issueId}/content`, headers: requestHeaders(studentToken) });
  assert.equal(studentDownload.statusCode, 200, studentDownload.body);
  assert.equal(studentDownload.body, bytes.toString());
  const otherOwner = await app.inject({ method: 'GET', url: `/api/v1/student/administrative-records/${issueId}/content`, headers: requestHeaders(otherStudentToken) });
  assert.equal(otherOwner.statusCode, 404);
  const verify = await app.inject({ method: 'PATCH', url: `/api/v1/institutions/${tenantA._id}/student-admin-documents/${issueId}/verification`, headers: staffHeaders, payload: { status: 'verified', comment: 'Signature and issuer verified.' } });
  assert.equal(verify.statusCode, 200, verify.body);
  const audit = await AuditLogModel.find({ institutionId: tenantA._id, resourceId: issueId }).lean();
  assert.ok(audit.some(item => item.action === 'student.document_issuance.downloaded_by_student'));
  assert.ok(audit.some(item => item.action === 'student.document_issuance.verified'));
});

test('student preferences schema is unique per institution and person', () => {
  assert.ok(StudentPreferenceModel.schema.indexes().some(([fields, options]) => fields.institutionId === 1 && fields.personId === 1 && options.unique));
});