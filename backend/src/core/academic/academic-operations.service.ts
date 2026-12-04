import { Types } from 'mongoose';
import { PersonModel } from '../identity/person.model.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { AcademicCourseModel } from './academic-course.model.js';
import { AcademicRankModel } from './academic-rank.model.js';
import { AcademicStaffAppointmentModel } from './academic-staff-appointment.model.js';
import { AcademicCourseOfferingModel } from './academic-course-offering.model.js';
import { AcademicWorkspaceRecordModel } from './academic-workspace-record.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';
import { institutionIdFromContext, volume04StudentAcademicProvider } from './academic-operations.integration.js';

type Data = Record<string, any>;
const repository = (model: any, context: TenantContext) => new TenantRepository(model, context);

function id(value: unknown, label: string): string {
  const result = String(value ?? '');
  if (!Types.ObjectId.isValid(result)) throw new Error(`A valid ${label} identifier is required.`);
  return result;
}

export async function validateAcademicStaff(
  context: TenantContext, personIdValue: unknown, organisationUnitIdValue: unknown,
  campusIdValue?: unknown
) {
  const personId = id(personIdValue, 'person');
  const organisationUnitId = id(organisationUnitIdValue, 'organisation unit');
  const unit = await repository(OrganisationUnitModel, context).findById(organisationUnitId);
  if (!unit || !(unit.domain === 'academic_administration' || unit.structureType === 'academic' ||
      ['faculty', 'school', 'college', 'institute', 'division', 'academic_department', 'programme_unit', 'centre'].includes(unit.unitType))) {
    throw new Error('Academic organisational unit not found in this institution.');
  }
  const unitCampusId = unit.campusId ? String(unit.campusId) : null;
  const campusId = campusIdValue ? id(campusIdValue, 'campus') : unitCampusId;
  if (unitCampusId && campusId !== unitCampusId) throw new Error('Campus does not match the academic organisational unit.');
  if (campusId && !await repository(CampusModel, context).findById(campusId)) {
    throw new Error('Campus does not belong to this institution.');
  }
  const person = await PersonModel.findById(personId).select('_id identityType status').lean().exec();
  if (!person || person.identityType !== 'individual' || person.status !== 'active') {
    throw new Error('An active institutional person is required for academic staff operations.');
  }
  const now = new Date();
  const membership = await MembershipModel.findOne({
    institutionId: context.institutionId, personId: new Types.ObjectId(personId),
    membershipType: 'academic_staff', status: 'active', validFrom: { $lte: now },
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }],
    $and: [{ $or: [
      { scope: 'institution' },
      { scope: 'unit', organisationUnitId: new Types.ObjectId(organisationUnitId), ...(campusId ? { $or: [{ campusId: new Types.ObjectId(campusId) }, { campusId: null }, { campusId: { $exists: false } }] } : {}) },
      ...(campusId ? [{ scope: 'campus', campusId: new Types.ObjectId(campusId) }] : [])
    ] }]
  }).lean().exec();
  if (!membership) throw new Error('Academic staff membership does not cover this institution, campus and organisational unit.');
  return { personId: new Types.ObjectId(personId), organisationUnitId: unit._id, campusId: campusId ? new Types.ObjectId(campusId) : null };
}

export async function createAcademicRank(context: TenantContext, actorId: string, input: Data) {
  if (!Types.ObjectId.isValid(actorId)) throw new Error('A valid actor identifier is required.');
  return repository(AcademicRankModel, context).create({ ...input, code: String(input.code).trim().toUpperCase(), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
}

export async function listAcademicRanks(context: TenantContext) {
  return AcademicRankModel.find({ institutionId: context.institutionId }).sort({ sortOrder: 1, name: 1 }).lean().exec();
}

export async function assignAcademicAppointment(context: TenantContext, actorId: string, input: Data) {
  const staff = await validateAcademicStaff(context, input.personId, input.organisationUnitId, input.campusId);
  const validFrom = new Date(input.validFrom);
  const validUntil = input.validUntil ? new Date(input.validUntil) : null;
  if (Number.isNaN(validFrom.getTime()) || (validUntil && (Number.isNaN(validUntil.getTime()) || validUntil <= validFrom))) throw new Error('Appointment dates are invalid.');
  if (input.academicRankId) {
    const rank = await repository(AcademicRankModel, context).findById(id(input.academicRankId, 'academic rank'));
    if (!rank || rank.status !== 'active') throw new Error('Academic rank is inactive or not found in this institution.');
  }
  return repository(AcademicStaffAppointmentModel, context).create({
    personId: staff.personId, organisationUnitId: staff.organisationUnitId, campusId: staff.campusId,
    appointmentTitle: String(input.appointmentTitle).trim(), academicRankId: input.academicRankId ? new Types.ObjectId(input.academicRankId) : null,
    validFrom, validUntil, status: 'active', assignedBy: new Types.ObjectId(actorId)
  });
}

export async function createCourseOffering(context: TenantContext, actorId: string, input: Data) {
  const courseId = id(input.courseId, 'course');
  const course = await repository(AcademicCourseModel, context).findById(courseId);
  if (!course || course.approvalStatus !== 'approved') throw new Error('An approved course in this institution is required for a course offering.');
  const organisationUnitId = id(input.organisationUnitId, 'academic organisational unit');
  const unit = await repository(OrganisationUnitModel, context).findById(organisationUnitId);
  if (!unit || ![String(course.owningOrganisationUnitId), ...(course.participatingOrganisationUnitIds ?? []).map(String)].includes(organisationUnitId)) {
    throw new Error('Course offering unit must own or participate in the approved course.');
  }
  const campusId = input.campusId ? id(input.campusId, 'campus') : unit.campusId ? String(unit.campusId) : null;
  if (campusId && !await repository(CampusModel, context).findById(campusId)) throw new Error('Campus does not belong to this institution.');
  if (campusId && course.campusIds?.length && !course.campusIds.map(String).includes(campusId)) throw new Error('Course is not approved for the selected campus.');
  if (unit.campusId && String(unit.campusId) !== campusId) throw new Error('Campus does not match the academic organisational unit.');
  const effectiveFrom = new Date(input.effectiveFrom); const effectiveUntil = new Date(input.effectiveUntil);
  if (Number.isNaN(effectiveFrom.getTime()) || Number.isNaN(effectiveUntil.getTime()) || effectiveUntil <= effectiveFrom) throw new Error('Course offering effective dates are invalid.');
  return repository(AcademicCourseOfferingModel, context).create({
    courseId: course._id, courseCode: course.code, courseTitle: course.title,
    academicTermCode: input.academicTermCode, campusId: campusId ? new Types.ObjectId(campusId) : null,
    organisationUnitId: unit._id, sectionCode: input.sectionCode ?? 'A', capacity: input.capacity ?? null,
    effectiveFrom, effectiveUntil, status: input.status ?? 'planned', assignments: [],
    createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId)
  });
}

export async function getCourseOffering(context: TenantContext, offeringId: string) {
  return repository(AcademicCourseOfferingModel, context).findById(id(offeringId, 'course offering'));
}

export async function assignOfferingLecturer(context: TenantContext, actorId: string, offeringId: string, input: Data) {
  const offering = await getCourseOffering(context, offeringId);
  if (!offering) return null;
  const staff = await validateAcademicStaff(context, input.personId, offering.organisationUnitId, offering.campusId);
  const validFrom = new Date(input.validFrom ?? offering.effectiveFrom);
  const validUntil = input.validUntil ? new Date(input.validUntil) : new Date(offering.effectiveUntil);
  if (Number.isNaN(validFrom.getTime()) || validFrom < offering.effectiveFrom || validFrom >= offering.effectiveUntil || Number.isNaN(validUntil.getTime()) || validUntil <= validFrom || validUntil > offering.effectiveUntil) {
    throw new Error('Lecturer assignment dates must be valid and within the offering dates.');
  }
  const role = input.assignmentRole as 'lead_lecturer' | 'lecturer' | 'teaching_assistant';
  const guards: Data[] = [
    { assignments: { $not: { $elemMatch: { personId: staff.personId, status: 'active' } } } }
  ];
  if (role === 'lead_lecturer') guards.push({ assignments: { $not: { $elemMatch: { assignmentRole: 'lead_lecturer', status: 'active' } } } });
  const assignment = { personId: staff.personId, assignmentRole: role, workloadHours: input.workloadHours, validFrom, validUntil, status: 'active', assignedBy: new Types.ObjectId(actorId), assignedAt: new Date() };
  const updated = await AcademicCourseOfferingModel.findOneAndUpdate(
    { institutionId: context.institutionId, _id: offering._id, $and: guards },
    { $push: { assignments: assignment }, $set: { updatedBy: new Types.ObjectId(actorId) } },
    { new: true, runValidators: true }
  ).exec();
  if (!updated) throw new Error('Active lecturer assignment conflicts with an existing assignment.');
  return updated;
}

export async function endOfferingLecturerAssignment(context: TenantContext, actorId: string, offeringId: string, assignmentId: string) {
  const offering = await getCourseOffering(context, offeringId);
  if (!offering) return null;
  if (!Types.ObjectId.isValid(assignmentId)) throw new Error('A valid lecturer assignment identifier is required.');
  const endedAt = new Date();
  return AcademicCourseOfferingModel.findOneAndUpdate(
    { institutionId: context.institutionId, _id: offering._id, assignments: { $elemMatch: { _id: new Types.ObjectId(assignmentId), status: 'active' } } },
    { $set: { 'assignments.$.status': 'ended', 'assignments.$.validUntil': endedAt, 'assignments.$.endedBy': new Types.ObjectId(actorId), 'assignments.$.endedAt': endedAt, updatedBy: new Types.ObjectId(actorId) } },
    { new: true, runValidators: true }
  ).exec();
}

export async function listLecturerOfferings(context: TenantContext, personId: string) {
  const now = new Date();
  return AcademicCourseOfferingModel.find({
    institutionId: context.institutionId,
    assignments: { $elemMatch: { personId: new Types.ObjectId(id(personId, 'lecturer')), status: 'active', validFrom: { $lte: now }, $or: [{ validUntil: null }, { validUntil: { $exists: false } }, { validUntil: { $gt: now } }] } }
  }).sort({ effectiveFrom: 1 }).lean().exec();
}

export async function assertAssignedLecturer(context: TenantContext, offeringId: string, lecturerId: string) {
  const offering = await getCourseOffering(context, offeringId);
  if (!offering) return null;
  const now = new Date();
  const assignment = (offering.assignments as any[]).find(entry => String(entry.personId) === lecturerId && entry.status === 'active' && entry.validFrom <= now && (!entry.validUntil || entry.validUntil > now));
  return assignment ? offering : null;
}

const RECORD_TYPES = new Set(['teaching_session', 'attendance', 'assessment', 'advising', 'announcement', 'document', 'correspondence']);
export async function createWorkspaceRecord(context: TenantContext, actorId: string, input: Data) {
  if (!RECORD_TYPES.has(input.recordType)) throw new Error('Academic workspace record type is invalid.');
  const offeringId = input.courseOfferingId ? id(input.courseOfferingId, 'course offering') : null;
  const offering = offeringId ? await getCourseOffering(context, offeringId) : null;
  if (offeringId && !offering) throw new Error('Course offering not found in this institution.');
  let studentId: Types.ObjectId | null = null;
  if (input.studentId) {
    const parsedStudentId = id(input.studentId, 'student');
    const studentProvider = volume04StudentAcademicProvider();
    if (offeringId) {
      await studentProvider.assertStudentRegistered({ institutionId: institutionIdFromContext(context), courseOfferingId: offeringId, studentId: parsedStudentId, actorPersonId: actorId });
    } else if (input.recordType === 'advising' && input.organisationUnitId) {
      await studentProvider.assertStudentInAcademicScope({
        institutionId: institutionIdFromContext(context),
        organisationUnitId: id(input.organisationUnitId, 'academic organisational unit'),
        ...(input.campusId ? { campusId: id(input.campusId, 'campus') } : {}),
        studentId: parsedStudentId, actorPersonId: actorId
      });
    } else {
      throw new Error('A course offering or authorized Volume 04 advising scope is required when referencing a student.');
    }
    studentId = new Types.ObjectId(parsedStudentId);
  }
  const startsAt = input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if ((startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime())) || (startsAt && endsAt && endsAt <= startsAt)) throw new Error('Academic record dates are invalid.');
  return repository(AcademicWorkspaceRecordModel, context).create({
    recordType: input.recordType, courseOfferingId: offering?._id ?? null, studentId,
    lecturerId: new Types.ObjectId(actorId), campusId: offering?.campusId ?? null,
    organisationUnitId: offering?.organisationUnitId ?? new Types.ObjectId(id(input.organisationUnitId, 'academic organisational unit')),
    title: input.title ?? '', startsAt, endsAt, status: input.status ?? 'active', payload: input.payload ?? {},
    createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId)
  });
}

export async function listWorkspaceRecords(context: TenantContext, filter: Data = {}, limit = 100, skip = 0) {
  const query: Data = {};
  for (const key of ['recordType', 'courseOfferingId', 'studentId', 'lecturerId']) if (filter[key]) query[key] = filter[key];
  return AcademicWorkspaceRecordModel.find({ institutionId: context.institutionId, ...query }).sort({ createdAt: -1 }).skip(skip).limit(Math.min(200, limit)).lean().exec();
}

export async function listVolume04ClassList(context: TenantContext, offeringId: string, actorPersonId: string) {
  const offering = await assertAssignedLecturer(context, offeringId, actorPersonId);
  if (!offering) throw new Error('An active lecturer assignment to this course offering is required.');
  return volume04StudentAcademicProvider().listRegisteredStudents({ institutionId: institutionIdFromContext(context), courseOfferingId: String(offering._id), actorPersonId });
}

export async function getVolume04Progression(
  context: TenantContext,
  studentIdValue: string,
  actorPersonId: string,
  academicScope: { organisationUnitId: string; campusId?: string }
) {
  const provider = volume04StudentAcademicProvider();
  if (!provider.getAuthorizedProgression) throw new Error('Volume 04 academic progression API is not configured.');
  const studentId = id(studentIdValue, 'student');
  await provider.assertStudentInAcademicScope({
    institutionId: institutionIdFromContext(context),
    organisationUnitId: id(academicScope.organisationUnitId, 'academic organisational unit'),
    ...(academicScope.campusId ? { campusId: id(academicScope.campusId, 'campus') } : {}),
    studentId,
    actorPersonId
  });
  return provider.getAuthorizedProgression({ institutionId: institutionIdFromContext(context), studentId, actorPersonId });
}

export async function getStudentAcademicRecords(context: TenantContext, studentIdValue: string, actorPersonId: string) {
  const provider = volume04StudentAcademicProvider();
  const studentId = id(studentIdValue, 'student');
  await provider.assertStudentActor({ institutionId: institutionIdFromContext(context), studentId, actorPersonId });
  const registered = await provider.listRegisteredOfferingsForStudent({ institutionId: institutionIdFromContext(context), studentId });
  const offeringIds = registered.map(item => id(item.courseOfferingId, 'course offering')).map(value => new Types.ObjectId(value));
  const items = offeringIds.length ? await AcademicWorkspaceRecordModel.find({
    institutionId: context.institutionId, studentId: new Types.ObjectId(studentId), courseOfferingId: { $in: offeringIds },
    recordType: { $in: ['teaching_session', 'attendance', 'assessment', 'announcement'] }
  }).sort({ startsAt: 1, createdAt: -1 }).limit(500).lean().exec() : [];
  return items.map(item => ({ ...item, institutionId: undefined, studentId: undefined, lecturerId: undefined, createdBy: undefined, updatedBy: undefined }));
}

export async function offeringWorkload(context: TenantContext, personId: string) {
  const offerings = await listLecturerOfferings(context, personId);
  return offerings.map(offering => {
    const now = new Date();
    const assignments = (offering.assignments as any[]).filter(item => String(item.personId) === personId && item.status === 'active' && item.validFrom <= now && (!item.validUntil || item.validUntil > now));
    return { offeringId: String(offering._id), courseCode: offering.courseCode, courseTitle: offering.courseTitle, academicTermCode: offering.academicTermCode, assignedHours: assignments.reduce((sum, item) => sum + Number(item.workloadHours || 0), 0), assignments };
  });
}