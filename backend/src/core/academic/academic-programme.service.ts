import { Types } from 'mongoose';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { AcademicDisciplineModel } from './academic-discipline.model.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { GovernanceOfficeModel } from '../governance/governance-office.model.js';
import { GovernanceRecordModel } from '../governance/governance-record.model.js';
import {
  approveGovernanceRecord, createGovernanceRecord, governanceOfficeAccess,
  officeRepository, rejectGovernanceRecord, restoreGovernanceRecordDecision
} from '../governance/governance.service.js';
import { AcademicProgrammeModel } from './academic-programme.model.js';
import { ProgrammeVersionModel } from './programme-version.model.js';
import { ProgrammeSpecialisationModel } from './programme-specialisation.model.js';
import { ProgrammeRequirementModel } from './programme-requirement.model.js';
import { ProgrammeCoordinatorAssignmentModel } from './programme-coordinator-assignment.model.js';
import { ProgrammeApprovalModel } from './programme-approval.model.js';
import { ProgrammeAccreditationModel } from './programme-accreditation.model.js';
import { ProgrammeReviewModel } from './programme-review.model.js';
import { AcademicProgrammePolicyModel } from './academic-programme-policy.model.js';
import {
  DEFAULT_PROGRAMME_TRANSITION_POLICY, PROGRAMME_TRANSITIONS, type ProgrammeStatus
} from './academic-programme.types.js';

type Data = Record<string, any>;
const repository = <T>(model: any, context: TenantContext) => new TenantRepository(model, context);
const programmeRepo = (context: TenantContext) => repository(AcademicProgrammeModel, context);
const versionRepo = (context: TenantContext) => repository(ProgrammeVersionModel, context);
const approvalRepo = (context: TenantContext) => repository(ProgrammeApprovalModel, context);
const policyRepo = (context: TenantContext) => repository(AcademicProgrammePolicyModel, context);
const validId = (value: string) => Types.ObjectId.isValid(value);

function duplicate(error: unknown) { return !!error && typeof error === 'object' && 'code' in error && error.code === 11000; }
function asPlain(value: any): Data { return typeof value?.toObject === 'function' ? value.toObject() : { ...value }; }
function snapshot(programme: any): Data {
  const { _id, institutionId, currentVersionNumber, currentVersionId, approvedVersionId, createdBy,
    updatedBy, createdAt, updatedAt, __v, ...profile } = asPlain(programme);
  return profile;
}

async function academicOwner(context: TenantContext, unitId: string) {
  if (!validId(unitId)) throw new Error('A valid programme organisational unit identifier is required');
  const unit = await repository(OrganisationUnitModel, context).findById(unitId);
  if (!unit) throw new Error('Programme organisational unit not found in this institution');
  const isAcademic = unit.domain === 'academic_administration' || unit.structureType === 'academic' ||
    ['faculty', 'school', 'college', 'institute', 'division', 'academic_department', 'programme_unit', 'centre'].includes(unit.unitType);
  if (!isAcademic) throw new Error('Programmes must belong to an academic organisational unit');
  if (unit.campusId && !await repository(CampusModel, context).findById(String(unit.campusId))) {
    throw new Error('Programme organisational unit campus not found in this institution');
  }
  let faculty = unit;
  const visited = new Set<string>();
  while (faculty.parentUnitId) {
    const id = String(faculty.parentUnitId);
    if (visited.has(id)) throw new Error('Academic organisation hierarchy contains a cycle');
    visited.add(id);
    const parent = await repository(OrganisationUnitModel, context).findById(id);
    if (!parent) break;
    if (parent.domain === 'academic_administration' || parent.structureType === 'academic' ||
        ['faculty', 'school', 'college'].includes(parent.unitType)) faculty = parent;
  }
  return { unit, faculty };
}

async function assertDiscipline(context: TenantContext, disciplineId: unknown, ownerUnitId: string) {
  if (!disciplineId) return null;
  if (!validId(String(disciplineId))) throw new Error('A valid academic discipline identifier is required');
  const discipline = await repository(AcademicDisciplineModel, context).findById(String(disciplineId));
  if (!discipline || discipline.status !== 'active') throw new Error('Active academic discipline not found in this institution');
  if (String(discipline.organisationUnitId) !== ownerUnitId) {
    throw new Error('Programme discipline must belong to its academic organisational unit');
  }
  return discipline;
}

async function currentPolicy(context: TenantContext) {
  return await policyRepo(context).findOne({}) ?? null;
}

export async function getProgrammePolicy(context: TenantContext) {
  const policy = await currentPolicy(context);
  if (policy) return policy;
  return {
    transitions: DEFAULT_PROGRAMME_TRANSITION_POLICY,
    approvalOfficeId: null,
    requireAccreditationBeforeActivation: false,
    requireCoordinatorBeforeSubmission: true,
    requireRequirementsBeforeSubmission: false,
    allowedProgrammeTypes: []
  };
}

export async function updateProgrammePolicy(context: TenantContext, actorId: string, input: Data) {
  if (!validId(actorId)) throw new Error('A valid policy updater identifier is required');
  if (input.approvalOfficeId) {
    const office = await repository(GovernanceOfficeModel, context).findById(String(input.approvalOfficeId));
    if (!office || office.status !== 'active') throw new Error('An active governance approval office is required');
  }
  const previous = await currentPolicy(context);
  const transitions = input.transitions ?? previous?.transitions ?? DEFAULT_PROGRAMME_TRANSITION_POLICY;
  for (const edge of transitions) {
    if (edge.from === edge.to) throw new Error('A programme cannot transition to the same status');
    if (edge.enabled && !(PROGRAMME_TRANSITIONS[edge.from as ProgrammeStatus] ?? []).includes(edge.to as ProgrammeStatus)) {
      throw new Error(`The ${edge.from} to ${edge.to} transition is not supported`);
    }
  }
  const fields = {
    transitions,
    approvalOfficeId: input.approvalOfficeId === null ? null : input.approvalOfficeId ?? previous?.approvalOfficeId,
    requireAccreditationBeforeActivation: input.requireAccreditationBeforeActivation ?? previous?.requireAccreditationBeforeActivation ?? false,
    requireCoordinatorBeforeSubmission: input.requireCoordinatorBeforeSubmission ?? previous?.requireCoordinatorBeforeSubmission ?? true,
    requireRequirementsBeforeSubmission: input.requireRequirementsBeforeSubmission ?? previous?.requireRequirementsBeforeSubmission ?? false,
    allowedProgrammeTypes: input.allowedProgrammeTypes ?? previous?.allowedProgrammeTypes ?? [],
    updatedBy: new Types.ObjectId(actorId)
  };
  if (previous) {
    const updated = await policyRepo(context).updateById(String(previous._id), fields);
    if (!updated) throw new Error('Programme policy could not be updated');
    return updated;
  }
  return policyRepo(context).create(fields);
}

async function createVersion(context: TenantContext, actorId: string, programme: any, number: number) {
  const [specialisations, requirements] = await Promise.all([
    repository(ProgrammeSpecialisationModel, context).findMany({ programmeId: programme._id }, 500, 0),
    repository(ProgrammeRequirementModel, context).findMany({ programmeId: programme._id }, 500, 0)
  ]);
  return versionRepo(context).create({
    programmeId: programme._id,
    versionNumber: number,
    snapshot: {
      profile: snapshot(programme),
      specialisations: specialisations.map(asPlain),
      requirements: requirements.map(asPlain)
    },
    status: 'draft',
    createdBy: new Types.ObjectId(actorId)
  });
}

export async function createAcademicProgramme(context: TenantContext, actorId: string, input: Data) {
  if (!validId(actorId)) throw new Error('A valid programme creator identifier is required');
  const { unit, faculty } = await academicOwner(context, String(input.organisationUnitId));
  const discipline = await assertDiscipline(context, input.disciplineId, String(unit._id));
  const policy = await getProgrammePolicy(context);
  if (policy.allowedProgrammeTypes?.length && !policy.allowedProgrammeTypes.includes(input.programmeType)) {
    throw new Error('Programme type is not allowed by institutional policy');
  }
  let programme: any;
  try {
    programme = await programmeRepo(context).create({
      organisationUnitId: unit._id, facultyUnitId: faculty._id,
      campusId: unit.campusId ?? null, disciplineId: discipline?._id ?? null,
      code: input.code, title: input.title, alternativeTitle: input.alternativeTitle,
      programmeType: input.programmeType, awardingInstitution: input.awardingInstitution,
      description: input.description, objectives: input.objectives ?? [],
      admissionRequirementsReference: input.admissionRequirementsReference,
      duration: input.duration, studyModes: input.studyModes, deliveryLanguages: input.deliveryLanguages,
      creditSystem: input.creditSystem, qualificationLevel: input.qualificationLevel,
      effectiveFrom: input.effectiveFrom, status: 'draft', currentVersionNumber: 1,
      createdBy: new Types.ObjectId(actorId)
    });
  } catch (error) {
    if (duplicate(error)) throw new Error('Programme code already exists in this institution');
    throw error;
  }
  try {
    const version = await createVersion(context, actorId, programme, 1);
    programme = await programmeRepo(context).updateById(String(programme._id), {
      currentVersionId: version._id, updatedBy: new Types.ObjectId(actorId)
    });
    return { programme, version };
  } catch (error) {
    await programmeRepo(context).deleteById(String(programme._id));
    throw error;
  }
}

export async function getAcademicProgramme(context: TenantContext, programmeId: string) {
  if (!validId(programmeId)) throw new Error('A valid programme identifier is required');
  return programmeRepo(context).findById(programmeId);
}

export async function getAcademicProgrammeById(context: TenantContext, programmeId: string) {
  return getAcademicProgramme(context, programmeId);
}

export async function listAcademicProgrammes(context: TenantContext, filter: Data = {}, limit = 100, skip = 0) {
  const query: Data = {};
  for (const key of ['organisationUnitId', 'campusId', 'disciplineId', 'status', 'programmeType'] as const) {
    if (filter[key] !== undefined) query[key] = ['organisationUnitId', 'campusId', 'disciplineId'].includes(key) && filter[key]
      ? new Types.ObjectId(filter[key]) : filter[key];
  }
  return programmeRepo(context).findMany(query, limit, skip);
}

export async function countAcademicProgrammes(context: TenantContext, filter: Data = {}) {
  const query: Data = {};
  for (const key of ['organisationUnitId', 'campusId', 'disciplineId', 'status', 'programmeType'] as const) {
    if (filter[key] !== undefined) query[key] = ['organisationUnitId', 'campusId', 'disciplineId'].includes(key) && filter[key]
      ? new Types.ObjectId(filter[key]) : filter[key];
  }
  return programmeRepo(context).count(query);
}

export async function getProgrammeVersions(context: TenantContext, programmeId: string, limit = 100, skip = 0) {
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return versionRepo(context).findMany({ programmeId: new Types.ObjectId(programmeId) }, limit, skip);
}

export async function getProgrammeVersion(context: TenantContext, programmeId: string, versionId: string) {
  if (!validId(versionId)) throw new Error('A valid programme version identifier is required');
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return versionRepo(context).findOne({ _id: new Types.ObjectId(versionId), programmeId: new Types.ObjectId(programmeId) });
}

async function refreshEditableVersion(context: TenantContext, actorId: string, programme: any) {
  const next = Number(programme.currentVersionNumber) + 1;
  const version = await createVersion(context, actorId, programme, next);
  try {
    const updated = await programmeRepo(context).updateById(String(programme._id), {
      currentVersionNumber: next, currentVersionId: version._id, updatedBy: new Types.ObjectId(actorId)
    });
    if (!updated) throw new Error('Programme could not be advanced to its new version');
    if (programme.currentVersionId) {
      const current = await versionRepo(context).findById(String(programme.currentVersionId));
      if (current?.status === 'draft') {
        const superseded = await versionRepo(context).updateById(String(programme.currentVersionId), { status: 'superseded' });
        if (!superseded) throw new Error('Previous programme version could not be superseded');
      }
    }
    return { programme: updated, version };
  } catch (error) {
    await programmeRepo(context).updateById(String(programme._id), {
      currentVersionNumber: programme.currentVersionNumber,
      ...(programme.currentVersionId ? { currentVersionId: programme.currentVersionId } : { currentVersionId: undefined }),
      updatedBy: new Types.ObjectId(actorId)
    });
    if (programme.currentVersionId) await versionRepo(context).updateById(String(programme.currentVersionId), { status: 'draft' });
    await versionRepo(context).deleteById(String(version._id));
    throw error;
  }
}

export async function reviseAcademicProgramme(context: TenantContext, actorId: string, programmeId: string, changes: Data) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (programme.status === 'retired' || programme.status === 'pending_approval') {
    throw new Error('Retired or currently submitted programmes cannot be revised');
  }
  if (!validId(actorId)) throw new Error('A valid programme updater identifier is required');
  const nextStatus: ProgrammeStatus | undefined = ['approved', 'active', 'suspended'].includes(programme.status)
    ? 'under_review' : programme.status === 'rejected' ? 'draft' : undefined;
  if (nextStatus) await assertTransition(context, programme, nextStatus, actorId);
  const merged = { ...asPlain(programme), ...changes };
  if (programme.status === 'approved' || programme.status === 'active' || programme.status === 'suspended') {
    Object.assign(merged, asPlain(programme).approvedProfile ?? snapshot(programme));
  }
  if (nextStatus) merged.status = nextStatus;
  Object.assign(merged, changes);
  const { unit } = await academicOwner(context, String(programme.organisationUnitId));
  await assertDiscipline(context, merged.disciplineId, String(unit._id));
  const nextVersionNumber = Number(programme.currentVersionNumber) + 1;
  const [specialisations, requirements] = await Promise.all([
    repository(ProgrammeSpecialisationModel, context).findMany({ programmeId: programme._id }, 500, 0),
    repository(ProgrammeRequirementModel, context).findMany({ programmeId: programme._id }, 500, 0)
  ]);
  const version = await versionRepo(context).create({
    programmeId: programme._id, versionNumber: nextVersionNumber,
    snapshot: { profile: snapshot(merged), specialisations: specialisations.map(asPlain), requirements: requirements.map(asPlain) },
    status: 'draft', createdBy: new Types.ObjectId(actorId)
  });
  const previousCurrentVersion = programme.currentVersionId
    ? await versionRepo(context).findById(String(programme.currentVersionId)) : null;
  try {
  if (programme.currentVersionId) {
    const current = await versionRepo(context).findById(String(programme.currentVersionId));
    if (current?.status === 'draft') {
      const superseded = await versionRepo(context).updateById(String(programme.currentVersionId), { status: 'superseded' });
      if (!superseded) throw new Error('Previous programme version could not be superseded');
    }
  }
  const updated = await programmeRepo(context).updateById(programmeId, {
    ...changes,
    currentVersionNumber: nextVersionNumber, currentVersionId: version._id,
    ...(nextStatus ? { status: nextStatus } : {}),
    updatedBy: new Types.ObjectId(actorId)
  });
  if (!updated) throw new Error('Programme could not be revised');
  return { programme: updated, version };
  } catch (error) {
    if (previousCurrentVersion?.status === 'draft') await versionRepo(context).updateById(String(previousCurrentVersion._id), { status: 'draft' });
    await versionRepo(context).deleteById(String(version._id));
    throw error;
  }
}

async function assertTransition(context: TenantContext, programme: any, target: ProgrammeStatus, actorId: string) {
  if (!validId(actorId)) throw new Error('A valid programme transition actor identifier is required');
  const policy = await getProgrammePolicy(context);
  const configured = (policy.transitions as Data[]).some(edge => edge.from === programme.status && edge.to === target && edge.enabled);
  if (!configured) throw new Error(`Programme transition from ${programme.status} to ${target} is disabled by institutional policy`);
  if (target === 'proposed' && programme.status !== 'draft' && programme.status !== 'rejected') {
    throw new Error('Only a draft or rejected programme can be proposed');
  }
  if (target === 'under_review' && programme.status !== 'proposed' && programme.status !== 'approved' &&
      programme.status !== 'active' && programme.status !== 'suspended') {
    throw new Error('Only a proposed or previously approved programme can enter review');
  }
  if (target === 'active') {
    if (programme.status !== 'approved' && programme.status !== 'suspended') throw new Error('Only approved or suspended programmes can be activated');
    if (policy.requireAccreditationBeforeActivation) {
      const accreditation = await repository(ProgrammeAccreditationModel, context).findOne({ programmeId: programme._id, status: 'accredited' });
      if (!accreditation || (accreditation.expiryDate && accreditation.expiryDate <= new Date())) {
        throw new Error('Current accreditation is required by institutional policy before activation');
      }
    }
  }
  if (target === 'suspended' && !['approved', 'active'].includes(programme.status)) {
    throw new Error('Only approved or active programmes can be suspended');
  }
  if (target === 'retired' && programme.status === 'retired') throw new Error('Programme is already retired');
  if (target === 'retired' && programme.status === 'pending_approval') {
    throw new Error('A programme pending governance approval cannot be retired');
  }
  if (target === 'draft' && programme.status !== 'proposed' && programme.status !== 'rejected') {
    throw new Error('Only a proposed or rejected programme can return to draft');
  }
  if (target === 'pending_approval') {
    if (!['draft', 'proposed', 'under_review', 'approved', 'active', 'suspended'].includes(programme.status)) {
      throw new Error(`Programme in ${programme.status} status cannot be submitted for approval`);
    }
    if (policy.requireCoordinatorBeforeSubmission) {
      const coordinator = await repository(ProgrammeCoordinatorAssignmentModel, context).findOne({ programmeId: programme._id, status: 'active' });
      if (!coordinator) throw new Error('An active programme coordinator is required before submission');
    }
    if (policy.requireRequirementsBeforeSubmission &&
        !await repository(ProgrammeRequirementModel, context).findOne({ programmeId: programme._id })) {
      throw new Error('Programme requirements are required before submission');
    }
  }
}

export async function transitionAcademicProgramme(
  context: TenantContext, actorId: string, programmeId: string, target: ProgrammeStatus, comment?: string
) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  await assertTransition(context, programme, target, actorId);
  if (target === 'pending_approval') throw new Error('Use the programme submission workflow to request approval');
  if (target === 'approved' || target === 'rejected') throw new Error('Programme approval decisions must come from the linked governance workflow');
  if (target === 'retired' && programme.status === 'retired') throw new Error('Programme is already retired');
  const updated = await programmeRepo(context).updateById(programmeId, {
    status: target, updatedBy: new Types.ObjectId(actorId)
  });
  if (!updated) throw new Error('Programme lifecycle transition could not be saved');
  return updated;
}

export async function submitAcademicProgramme(context: TenantContext, actorId: string, programmeId: string, officeId: string) {
  if (!validId(officeId)) throw new Error('A valid governance approval office identifier is required');
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (!validId(actorId)) throw new Error('A valid programme submission actor identifier is required');
  await assertTransition(context, programme, 'pending_approval', actorId);
  const policy = await getProgrammePolicy(context);
  if (policy.approvalOfficeId && String(policy.approvalOfficeId) !== officeId) {
    throw new Error('Submission office does not match institutional programme approval policy');
  }
  const office = await officeRepository(context).findById(officeId);
  if (!office || office.status !== 'active') throw new Error('Active governance approval office not found in this institution');
  const currentVersion = programme.currentVersionId
    ? await versionRepo(context).findById(String(programme.currentVersionId)) : null;
  if (!currentVersion || currentVersion.status !== 'draft') throw new Error('A new editable programme version is required for submission');
  const existing = await approvalRepo(context).findOne({ programmeVersionId: currentVersion._id });
  if (existing && existing.status !== 'rejected') throw new Error('Programme version has already been submitted for approval');
  const access = await governanceOfficeAccess(context, actorId, officeId, 'office.create');
  if (!access.allowed) throw new Error('The submitting officer lacks governance office record-creation permission');
  const governanceRecord = await createGovernanceRecord(context, actorId, officeId, {
    category: 'committee',
    title: `Programme approval: ${programme.code} — ${programme.title}`,
    description: `Institutional programme proposal ${programme.code}, version ${currentVersion.versionNumber}.`,
    classification: 'internal', status: 'pending_approval'
  });
  const originals = { programmeStatus: programme.status, versionStatus: currentVersion.status };
  let approval: any;
  try {
    approval = await approvalRepo(context).create({
      programmeId: programme._id, programmeVersionId: currentVersion._id,
      governanceOfficeId: office._id, governanceRecordId: governanceRecord._id,
      status: 'pending_approval', previousProgrammeStatus: programme.status,
      submittedBy: new Types.ObjectId(actorId), submittedAt: new Date()
    });
    const version = await versionRepo(context).updateById(String(currentVersion._id), {
      status: 'submitted', governanceRecordId: governanceRecord._id, updatedBy: new Types.ObjectId(actorId)
    });
    const updated = await programmeRepo(context).updateById(programmeId, {
      status: 'pending_approval', updatedBy: new Types.ObjectId(actorId)
    });
    if (!version || !updated) throw new Error('Programme submission could not update all linked records');
    return { programme: updated, version, approval, governanceRecord };
  } catch (error) {
    if (approval) await approvalRepo(context).deleteById(String(approval._id));
    const refreshedVersion = await versionRepo(context).findById(String(currentVersion._id));
    if (refreshedVersion?.status === 'submitted') {
      await versionRepo(context).updateById(String(currentVersion._id), {
        status: 'draft', governanceRecordId: undefined, updatedBy: new Types.ObjectId(actorId)
      });
    }
    await repository(GovernanceRecordModel, context).deleteById(String(governanceRecord._id));
    await programmeRepo(context).updateById(programmeId, {
      status: originals.programmeStatus, updatedBy: new Types.ObjectId(actorId)
    });
    throw error;
  }
}

export async function decideAcademicProgramme(
  context: TenantContext, actorId: string, programmeId: string, approvalId: string,
  decision: 'approved' | 'rejected', comment?: string
) {
  if (!validId(actorId)) throw new Error('A valid programme decision actor identifier is required');
  if (!validId(programmeId)) throw new Error('A valid programme identifier is required');
  if (!validId(approvalId)) throw new Error('A valid programme approval identifier is required');
  const approval = await approvalRepo(context).findById(approvalId);
  if (!approval) return null;
  if (String(approval.programmeId) !== programmeId) return null;
  if (approval.status !== 'pending_approval') throw new Error('Programme approval has already been decided');
  const officePermission = await governanceOfficeAccess(context, actorId, String(approval.governanceOfficeId), 'office.approve');
  if (!officePermission.allowed) throw new Error('The decision maker lacks governance office approval permission');
  const [programme, version] = await Promise.all([
    getAcademicProgramme(context, String(approval.programmeId)),
    versionRepo(context).findById(String(approval.programmeVersionId))
  ]);
  if (!programme || !version) throw new Error('Programme approval references unavailable academic records');
  if (String(programme.currentVersionId) !== String(version._id)) throw new Error('Only the current programme version can receive an approval decision');
  if (version.status !== 'submitted') throw new Error('Only a submitted programme version can receive a decision');
  const linkedRecord = await repository(GovernanceRecordModel, context)
    .findOne({ _id: approval.governanceRecordId, officeId: approval.governanceOfficeId });
  if (!linkedRecord || linkedRecord.status !== 'pending_approval') {
    throw new Error('Linked governance record is missing or no longer pending approval');
  }
  const governanceRecord = decision === 'approved'
    ? await approveGovernanceRecord(context, actorId, String(approval.governanceOfficeId), String(approval.governanceRecordId))
    : await rejectGovernanceRecord(context, actorId, String(approval.governanceOfficeId), String(approval.governanceRecordId), comment);
  if (!governanceRecord) throw new Error('Linked governance approval record not found');
  const decidedAt = new Date();
  const rollbackDecision = async () => {
    await approvalRepo(context).updateById(approvalId, { status: 'pending_approval', decidedBy: null, decidedAt: null, decisionComment: null });
    await versionRepo(context).updateById(String(version._id), { status: 'submitted', updatedBy: new Types.ObjectId(actorId) });
    await programmeRepo(context).updateById(String(programme._id), { status: 'pending_approval', updatedBy: new Types.ObjectId(actorId) });
    await restoreGovernanceRecordDecision(context, actorId, String(approval.governanceOfficeId), String(approval.governanceRecordId));
  };
  if (decision === 'approved') {
    const approvedProfile = (version.snapshot as Data)?.profile;
    try {
    const reviewedVersion = await versionRepo(context).updateById(String(version._id), {
      status: 'approved', approvedAt: decidedAt, updatedBy: new Types.ObjectId(actorId)
    });
    const approvedProgramme = await programmeRepo(context).updateById(String(programme._id), {
      status: approval.previousProgrammeStatus === 'active' ? 'active' : 'approved',
      approvedVersionId: version._id,
      approvedProfile,
      ...(approvedProfile ? {
        title: approvedProfile.title,
        alternativeTitle: approvedProfile.alternativeTitle,
        programmeType: approvedProfile.programmeType,
        awardingInstitution: approvedProfile.awardingInstitution,
        description: approvedProfile.description,
        objectives: approvedProfile.objectives,
        admissionRequirementsReference: approvedProfile.admissionRequirementsReference,
        duration: approvedProfile.duration,
        studyModes: approvedProfile.studyModes,
        deliveryLanguages: approvedProfile.deliveryLanguages,
        creditSystem: approvedProfile.creditSystem,
        qualificationLevel: approvedProfile.qualificationLevel,
        effectiveFrom: approvedProfile.effectiveFrom
      } : {}),
      updatedBy: new Types.ObjectId(actorId)
    });
    const approvedApproval = await approvalRepo(context).updateById(approvalId, {
      status: 'approved', decidedBy: new Types.ObjectId(actorId), decidedAt, decisionComment: comment
    });
    return { approval: approvedApproval, programme: approvedProgramme, version: reviewedVersion, governanceRecord };
    } catch (error) {
      await rollbackDecision();
      throw error;
    }
  }
  const rejectionProgrammeStatus = ['approved', 'active', 'suspended'].includes(approval.previousProgrammeStatus)
    ? approval.previousProgrammeStatus : 'rejected';
  try {
    const updatedApproval = await approvalRepo(context).updateById(approvalId, {
      status: decision, decidedBy: new Types.ObjectId(actorId), decidedAt, decisionComment: comment
    });
    const updatedVersion = await versionRepo(context).updateById(String(version._id), {
      status: decision, updatedBy: new Types.ObjectId(actorId)
    });
    const updatedProgramme = await programmeRepo(context).updateById(String(programme._id), {
      status: rejectionProgrammeStatus,
      updatedBy: new Types.ObjectId(actorId)
    });
    return { approval: updatedApproval, programme: updatedProgramme, version: updatedVersion, governanceRecord };
  } catch (error) {
    await rollbackDecision();
    throw error;
  }
}

async function programmeChild(context: TenantContext, model: any, programmeId: string, id: string) {
  return repository(model, context).findOne({ _id: new Types.ObjectId(id), programmeId: new Types.ObjectId(programmeId) });
}

async function editable(context: TenantContext, programme: any) {
  if (!programme || programme.status === 'pending_approval' || programme.status === 'retired') {
    throw new Error('Programme supporting records may only be changed while the programme is editable');
  }
  const version = programme.currentVersionId
    ? await versionRepo(context).findById(String(programme.currentVersionId)) : null;
  if (!version || version.status !== 'draft') {
    throw new Error('Create a new programme revision before changing supporting records');
  }
}

export async function listProgrammeChildren(context: TenantContext, model: any, programmeId: string, limit = 100, skip = 0) {
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return repository(model, context).findMany({ programmeId: new Types.ObjectId(programmeId) }, limit, skip);
}

export async function getProgrammeChild(context: TenantContext, model: any, programmeId: string, id: string) {
  if (!validId(id)) throw new Error('A valid programme supporting-record identifier is required');
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return programmeChild(context, model, programmeId, id);
}

export async function createProgrammeChild(context: TenantContext, actorId: string, programmeId: string, model: any, input: Data, versioned = true) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (versioned) await editable(context, programme);
  else if (programme.status === 'retired') throw new Error('Records cannot be added to a retired programme');
  if (!validId(actorId)) throw new Error('A valid programme child-record creator identifier is required');
  const child = await repository(model, context).create({ programmeId: programme._id, ...input, createdBy: new Types.ObjectId(actorId) });
  try {
    if (versioned) await refreshEditableVersion(context, actorId, programme);
    return child;
  } catch (error) {
    await repository(model, context).deleteById(String(child._id));
    throw error;
  }
}

export async function updateProgrammeChild(context: TenantContext, actorId: string, programmeId: string, id: string, model: any, changes: Data, versioned = true) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (versioned) await editable(context, programme);
  else if (programme.status === 'retired') throw new Error('Records cannot be updated for a retired programme');
  if (!validId(actorId)) throw new Error('A valid programme child-record updater identifier is required');
  const child = await programmeChild(context, model, programmeId, id);
  if (!child) return null;
  if (model === ProgrammeAccreditationModel && changes.expiryDate && (changes.approvalDate ?? child.approvalDate) &&
      new Date(changes.expiryDate) <= new Date(changes.approvalDate ?? child.approvalDate)) {
    throw new Error('Accreditation expiry date must be after approval date');
  }
  if (model === ProgrammeReviewModel) {
    const next = { ...asPlain(child), ...changes };
    if (next.status === 'completed' && !next.completedAt) next.completedAt = new Date();
    if (next.status === 'completed' && !next.findings?.length && !next.recommendations?.length) {
      throw new Error('A completed programme review requires findings or recommendations');
    }
    changes = next;
  }
  const updated = await repository(model, context).updateById(id, { ...changes, updatedBy: new Types.ObjectId(actorId) });
  try {
    if (versioned) await refreshEditableVersion(context, actorId, programme);
    return updated;
  } catch (error) {
    const previous = asPlain(child);
    delete previous._id; delete previous.institutionId; delete previous.createdAt; delete previous.updatedAt; delete previous.__v;
    await repository(model, context).updateById(id, previous);
    throw error;
  }
}

export async function deleteProgrammeChild(context: TenantContext, actorId: string, programmeId: string, id: string, model: any, versioned = true) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (versioned) await editable(context, programme);
  else if (programme.status === 'retired') throw new Error('Records cannot be deleted from a retired programme');
  if (!validId(actorId)) throw new Error('A valid programme child-record updater identifier is required');
  const child = await programmeChild(context, model, programmeId, id);
  if (!child) return null;
  await repository(model, context).deleteById(id);
  if (versioned) await refreshEditableVersion(context, actorId, programme);
  return child;
}

export async function assignProgrammeCoordinator(context: TenantContext, actorId: string, programmeId: string, input: Data) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (programme.status === 'retired') throw new Error('A coordinator cannot be assigned to a retired programme');
  if (!validId(actorId)) throw new Error('A valid coordinator assigner identifier is required');
  if (!validId(String(input.personId))) throw new Error('A valid coordinator person identifier is required');
  const membership = await repository(MembershipModel, context).findOne({
    personId: new Types.ObjectId(input.personId), status: 'active', validFrom: { $lte: new Date() },
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: new Date() } }]
  });
  if (!membership) throw new Error('Programme coordinator must be an active member of this institution');
  const assignments = repository(ProgrammeCoordinatorAssignmentModel, context);
  const current = await assignments.findOne({ programmeId: programme._id, status: 'active' });
  if (input.validUntil && new Date(input.validUntil) <= new Date(input.validFrom ?? Date.now())) {
    throw new Error('Coordinator assignment end must be after its start');
  }
  // End the current assignment before inserting because the partial unique
  // index intentionally permits only one active coordinator per programme.
  // Restore it if insertion fails so failed reassignment does not lose history.
  if (current) await assignments.updateById(String(current._id), {
    status: 'ended', endedBy: new Types.ObjectId(actorId), endedAt: new Date()
  });
  try {
    return await assignments.create({
      programmeId: programme._id, personId: new Types.ObjectId(input.personId),
      title: input.title ?? 'Programme Coordinator', validFrom: input.validFrom ?? new Date(),
      ...(input.validUntil ? { validUntil: input.validUntil } : {}),
      status: 'active', assignedBy: new Types.ObjectId(actorId)
    });
  } catch (error) {
    if (current) await assignments.updateById(String(current._id), {
      status: 'active', endedBy: null, endedAt: null
    });
    if (duplicate(error)) throw new Error('Another active programme coordinator assignment already exists');
    throw error;
  }
}

export async function listProgrammeCoordinators(context: TenantContext, programmeId: string) {
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return repository(ProgrammeCoordinatorAssignmentModel, context).findMany(
    { programmeId: new Types.ObjectId(programmeId) }, 500, 0
  );
}

export async function endProgrammeCoordinator(context: TenantContext, actorId: string, programmeId: string, assignmentId: string) {
  const programme = await getAcademicProgramme(context, programmeId);
  if (!programme) return null;
  if (!validId(actorId) || !validId(assignmentId)) throw new Error('Valid coordinator and actor identifiers are required');
  const assignment = await repository(ProgrammeCoordinatorAssignmentModel, context).findOne({
    _id: new Types.ObjectId(assignmentId), programmeId: programme._id, status: 'active'
  });
  if (!assignment) return null;
  return repository(ProgrammeCoordinatorAssignmentModel, context).updateById(assignmentId, {
    status: 'ended', endedBy: new Types.ObjectId(actorId), endedAt: new Date()
  });
}

export async function listProgrammeApprovals(context: TenantContext, programmeId: string) {
  if (!await getAcademicProgramme(context, programmeId)) return null;
  return approvalRepo(context).findMany({ programmeId: new Types.ObjectId(programmeId) }, 500, 0);
}