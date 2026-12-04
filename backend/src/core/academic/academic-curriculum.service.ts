import { Types } from 'mongoose';
import type { TenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { AcademicProgrammeModel } from './academic-programme.model.js';
import { AcademicCurriculumModel } from './academic-curriculum.model.js';
import { AcademicCurriculumVersionModel } from './academic-curriculum-version.model.js';

type Data = Record<string, any>;

const curriculumRepo = (context: TenantContext) =>
  new TenantRepository(AcademicCurriculumModel, context);

const versionRepo = (context: TenantContext) =>
  new TenantRepository(AcademicCurriculumVersionModel, context);

const programmeRepo = (context: TenantContext) =>
  new TenantRepository(AcademicProgrammeModel, context);

function snapshot(input: Data) {
  return {
    versionTitle: input.versionTitle,
    changeSummary: input.changeSummary ?? '',
    effectiveFrom: input.effectiveFrom ?? null,
    effectiveTo: input.effectiveTo ?? null,
    applicableCohorts: input.applicableCohorts ?? [],
    structure: input.structure,
    supportingDocuments: input.supportingDocuments ?? []
  };
}

async function createVersion(
  context: TenantContext,
  actorId: string,
  curriculum: any,
  versionNumber: number,
  input: Data
) {
  return versionRepo(context).create({
    curriculumId: curriculum._id,
    programmeId: curriculum.programmeId,
    versionNumber,
    ...snapshot(input),
    status: 'draft',
    createdBy: new Types.ObjectId(actorId)
  });
}

export async function createAcademicCurriculum(
  context: TenantContext,
  actorId: string,
  input: Data
) {
  if (!Types.ObjectId.isValid(input.programmeId)) {
    throw new Error('A valid academic programme identifier is required.');
  }

  const programme = await programmeRepo(context).findById(input.programmeId);
  if (!programme) {
    throw new Error('Academic programme not found in this institution.');
  }

  if (programme.status === 'retired') {
    throw new Error('A curriculum cannot be created for a retired programme.');
  }

  const curriculum = await curriculumRepo(context).create({
    programmeId: programme._id,
    organisationUnitId: programme.organisationUnitId,
    campusId: programme.campusId ?? null,
    code: input.code,
    title: input.title,
    description: input.description ?? '',
    status: 'draft',
    currentVersionNumber: 1,
    createdBy: new Types.ObjectId(actorId),
    updatedBy: new Types.ObjectId(actorId)
  });

  try {
    const version = await createVersion(context, actorId, curriculum, 1, input);

    const updated = await curriculumRepo(context).updateById(
      String(curriculum._id),
      { currentVersionId: version._id }
    );

    if (!updated) {
      throw new Error('Curriculum version could not be attached to its record.');
    }

    return { curriculum: updated, version };
  } catch (error) {
    await curriculumRepo(context).deleteById(String(curriculum._id));
    throw error;
  }
}

export async function getAcademicCurriculum(
  context: TenantContext,
  curriculumId: string
) {
  if (!Types.ObjectId.isValid(curriculumId)) return null;
  return curriculumRepo(context).findById(curriculumId);
}

export async function listAcademicCurricula(
  context: TenantContext,
  filter: Data = {},
  limit = 100,
  skip = 0
) {
  const safeFilter: Data = {};

  for (const key of ['programmeId', 'organisationUnitId', 'campusId', 'status']) {
    if (filter[key] !== undefined) safeFilter[key] = filter[key];
  }

  return curriculumRepo(context).findMany(
    safeFilter,
    Math.min(Math.max(limit, 1), 500),
    Math.max(skip, 0)
  );
}

export async function countAcademicCurricula(
  context: TenantContext,
  filter: Data = {}
) {
  const safeFilter: Data = {};

  for (const key of ['programmeId', 'organisationUnitId', 'campusId', 'status']) {
    if (filter[key] !== undefined) safeFilter[key] = filter[key];
  }

  return curriculumRepo(context).count(safeFilter);
}

export async function getAcademicCurriculumVersions(
  context: TenantContext,
  curriculumId: string,
  limit = 100,
  skip = 0
) {
  if (!Types.ObjectId.isValid(curriculumId)) return [];

  const curriculum = await curriculumRepo(context).findById(curriculumId);
  if (!curriculum) return null;

  return versionRepo(context).findMany(
    { curriculumId: curriculum._id },
    Math.min(Math.max(limit, 1), 500),
    Math.max(skip, 0)
  );
}

export async function getAcademicCurriculumVersion(
  context: TenantContext,
  curriculumId: string,
  versionId: string
) {
  if (
    !Types.ObjectId.isValid(curriculumId) ||
    !Types.ObjectId.isValid(versionId)
  ) return null;

  const curriculum = await curriculumRepo(context).findById(curriculumId);
  if (!curriculum) return null;

  return versionRepo(context).findOne({
    _id: versionId,
    curriculumId: curriculum._id
  });
}

export async function reviseAcademicCurriculum(
  context: TenantContext,
  actorId: string,
  curriculumId: string,
  input: Data
) {
  if (!Types.ObjectId.isValid(curriculumId)) return null;

  const curriculum = await curriculumRepo(context).findById(curriculumId);
  if (!curriculum) return null;

  if (!['draft', 'rejected'].includes(curriculum.status)) {
    throw new Error('Only draft or rejected curricula can be revised directly.');
  }

  const nextVersionNumber = curriculum.currentVersionNumber + 1;

  const version = await createVersion(
    context,
    actorId,
    curriculum,
    nextVersionNumber,
    input
  );

  const updated = await curriculumRepo(context).updateById(
    curriculumId,
    {
      currentVersionNumber: nextVersionNumber,
      currentVersionId: version._id,
      status: 'draft',
      updatedBy: new Types.ObjectId(actorId)
    }
  );

  if (!updated) {
    throw new Error('Curriculum could not be updated.');
  }

  return { curriculum: updated, version };
}
