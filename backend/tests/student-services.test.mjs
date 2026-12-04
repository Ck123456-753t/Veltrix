import test from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { StudentProfileModel } from '../dist/core/student-services/student-profile.model.js';
import { StudentDocumentModel } from '../dist/core/student-services/student-document.model.js';
import { StudentWorkflowModel } from '../dist/core/student-services/student-workflow.model.js';
import { StudentNotificationModel } from '../dist/core/student-services/student-notification.model.js';
import { StudentPreferenceModel } from '../dist/core/student-services/student-preference.model.js';
import { AccommodationApplicationModel, AccommodationBedModel, RoomAllocationModel } from '../dist/core/student-services/accommodation.model.js';
import { FacilityModel, FacilityCategoryModel } from '../dist/core/student-services/facilities.model.js';
import { AttachmentApplicationModel, AttachmentAssessmentModel, AttachmentOpportunityModel, AttachmentPlacementModel } from '../dist/core/student-services/attachment.model.js';
import { GraduationTransitionModel, GraduateProfileModel, AlumniProfileModel } from '../dist/core/student-services/graduate.model.js';
import { decodeStudentDocument, transitionStudentWorkflow } from '../dist/core/student-services/student-service.shared.js';

test('student profile is institution scoped with unique registration and owner indexes', () => {
  const schema = StudentProfileModel.schema;
  assert.equal(schema.path('institutionId').options.required, true);
  assert.equal(schema.path('institutionId').options.immutable, true);
  assert.ok(schema.indexes().some(([fields, opts]) => fields.institutionId === 1 && fields.registrationNumber === 1 && opts.unique));
  assert.ok(schema.indexes().some(([fields, opts]) => fields.institutionId === 1 && fields.personId === 1 && opts.unique));
});

test('student document bytes are validated, capped and signature checked', () => {
  const pdf = Buffer.from('%PDF-test data').toString('base64');
  const good = decodeStudentDocument({ base64: pdf, originalName: 'proof.pdf', contentType: 'application/pdf' });
  assert.equal(good.content.toString('ascii'), '%PDF-test data');
  assert.equal(good.sizeBytes, 14);
  assert.throws(() => decodeStudentDocument({ base64: Buffer.from('not pdf').toString('base64'), originalName: 'x.pdf', contentType: 'application/pdf' }), /does not match/);
  assert.throws(() => decodeStudentDocument({ base64: pdf, originalName: '../secret.pdf', contentType: 'application/pdf' }), /filename/);
});

test('workflow permits only enumerated state transitions and actor roles', async () => {
  const original = StudentWorkflowModel.findOneAndUpdate;
  let filter;
  try {
    StudentWorkflowModel.findOneAndUpdate = (query) => { filter = query; return { exec: async () => ({ currentStatus: 'eligible' }) }; };
    const access = {
      context: { institutionId: new Types.ObjectId('111111111111111111111111') },
      institutionId: '111111111111111111111111',
      personId: '222222222222222222222222',
      membershipId: '444444444444444444444444',
      roles: ['accommodation_officer'],
      membershipType: 'administrative_staff',
      matchedRole: 'accommodation_officer',
    };
    const result = await transitionStudentWorkflow({ access, resourceType: 'accommodation_application', resourceId: '333333333333333333333333', from: 'submitted', to: 'eligible', action: 'eligibility', actorRole: 'accommodation_officer' });
    assert.equal(result.currentStatus, 'eligible');
    assert.equal(filter.currentStatus, 'submitted');
    await assert.rejects(transitionStudentWorkflow({ access, resourceType: 'accommodation_application', resourceId: '333333333333333333333333', from: 'submitted', to: 'allocated', action: 'allocate', actorRole: 'student' }), /not authorized/);
    await assert.rejects(transitionStudentWorkflow({ access, resourceType: 'accommodation_application', resourceId: '333333333333333333333333', from: 'submitted', to: 'eligible', action: 'approve', actorRole: 'accommodation_officer' }), /not authorized/);
  } finally { StudentWorkflowModel.findOneAndUpdate = original; }
});

test('service models carry tenant and resource ownership/index constraints', () => {
  for (const model of [StudentDocumentModel, StudentNotificationModel, AccommodationApplicationModel, AccommodationBedModel, RoomAllocationModel, FacilityModel, FacilityCategoryModel, AttachmentOpportunityModel, AttachmentApplicationModel, AttachmentPlacementModel, AttachmentAssessmentModel, GraduationTransitionModel, GraduateProfileModel, AlumniProfileModel, StudentPreferenceModel]) {
    assert.ok(model.schema.path('institutionId'), `${model.modelName} has institution scope`);
    assert.equal(model.schema.path('institutionId').options.required, true, `${model.modelName} requires institution`);
  }
  assert.ok(RoomAllocationModel.schema.indexes().some(([fields, opts]) => fields.institutionId === 1 && fields.bedId === 1 && opts.unique));
  assert.ok(AttachmentApplicationModel.schema.indexes().some(([fields, opts]) => fields.institutionId === 1 && fields.opportunityId === 1 && fields.studentId === 1 && opts.unique));
  assert.ok(GraduationTransitionModel.schema.indexes().some(([fields, opts]) => fields.institutionId === 1 && fields.studentId === 1 && opts.unique));
});

test('student notification and document content are not publicly exposed by schema defaults', () => {
  assert.equal(StudentDocumentModel.schema.path('content').options.select, false);
  assert.equal(StudentNotificationModel.schema.path('recipientPersonId').options.index, true);
});

test('student applications and assessments have a student person distinct from assessor identity', () => {
  assert.ok(AttachmentAssessmentModel.schema.path('assessorPersonId'));
  assert.ok(AttachmentAssessmentModel.schema.path('studentId'));
  assert.equal(AttachmentApplicationModel.schema.path('studentId').options.immutable, true);
  assert.equal(AccommodationApplicationModel.schema.path('studentId').options.immutable, true);
});