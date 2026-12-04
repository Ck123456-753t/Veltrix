import { Types } from 'mongoose';

import type { TenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';

import { AcademicCourseModel } from './academic-course.model.js';
import { AcademicCourseVersionModel } from './academic-course-version.model.js';

type Data = Record<string, any>;

const courseRepo = (context: TenantContext) =>
  new TenantRepository(AcademicCourseModel, context);

const versionRepo = (context: TenantContext) =>
  new TenantRepository(AcademicCourseVersionModel, context);

const SNAPSHOT_FIELDS = [
  'code',
  'title',
  'alternativeTitle',
  'description',
  'owningOrganisationUnitId',
  'participatingOrganisationUnitIds',
  'campusIds',
  'disciplineId',
  'creditValue',
  'qualificationLevels',
  'academicLevels',
  'teachingPeriods',
  'classifications',
  'deliveryMethods',
  'contactHours',
  'independentStudyHours',
  'practicalHours',
  'laboratoryHours',
  'fieldworkHours',
  'clinicalHours',
  'prerequisites',
  'coRequisites',
  'learningOutcomes',
  'requiredFacilities',
  'requiredEquipment'
] as const;

function plain(value: any): Data {
  return typeof value?.toObject === 'function'
    ? value.toObject()
    : value;
}

function createSnapshot(source: Data, changes: Data = {}): Data {
  const snapshot: Data = {};

  for (const field of SNAPSHOT_FIELDS) {
    const value = changes[field] !== undefined
      ? changes[field]
      : source[field];

    if (value !== undefined) {
      snapshot[field] = value;
    }
  }

  return snapshot;
}

function assertActor(actorId: string) {
  if (!Types.ObjectId.isValid(actorId)) {
    throw new Error('A valid actor identifier is required.');
  }
}

function assertEffectiveDates(
  effectiveFrom?: Date | null,
  effectiveTo?: Date | null
) {
  if (effectiveFrom && Number.isNaN(effectiveFrom.getTime())) {
    throw new Error('The revision effective start date is invalid.');
  }

  if (effectiveTo && Number.isNaN(effectiveTo.getTime())) {
    throw new Error('The revision effective end date is invalid.');
  }

  if (effectiveFrom && effectiveTo && effectiveTo <= effectiveFrom) {
    throw new Error('The effective end date must be after the start date.');
  }
}

export async function createInitialAcademicCourseVersion(
  context: TenantContext,
  actorId: string,
  courseInput: any
) {
  assertActor(actorId);

  const course = await courseRepo(context).findById(
    String(courseInput._id)
  );

  if (!course) {
    throw new Error('Course not found in this institution.');
  }

  const existing = await versionRepo(context).findOne({
    courseId: course._id,
    versionNumber: 1
  });

  if (existing) {
    return existing;
  }

  const version = await versionRepo(context).create({
    courseId: course._id,
    versionNumber: 1,
    versionTitle: 'Initial course version',
    changeSummary: 'Initial course catalogue record.',
    effectiveFrom: null,
    effectiveTo: null,
    snapshot: createSnapshot(plain(course)),
    status: 'draft',
    createdBy: new Types.ObjectId(actorId)
  });

  try {
    const updated = await courseRepo(context).updateById(
      String(course._id),
      {
        currentVersionNumber: 1,
        currentVersionId: version._id,
        updatedBy: new Types.ObjectId(actorId)
      }
    );

    if (!updated) {
      throw new Error('Initial course version could not be attached.');
    }

    return version;
  } catch (error) {
    await versionRepo(context).deleteById(String(version._id));
    throw error;
  }
}

export async function createAcademicCourseRevision(
  context: TenantContext,
  actorId: string,
  courseId: string,
  input: Data
) {
  assertActor(actorId);

  if (!Types.ObjectId.isValid(courseId)) {
    throw new Error('A valid course identifier is required.');
  }

  const course = await courseRepo(context).findById(courseId);

  if (!course) {
    throw new Error('Course not found in this institution.');
  }

  if (
    course.approvalStatus === 'retired' ||
    course.approvalStatus === 'suspended'
  ) {
    throw new Error(
      'Suspended or retired courses cannot enter the revision process.'
    );
  }

  const currentVersion = course.currentVersionId
    ? await versionRepo(context).findById(
        String(course.currentVersionId)
      )
    : null;

  if (
    currentVersion &&
    ['draft', 'submitted'].includes(currentVersion.status)
  ) {
    throw new Error(
      'An active draft or submitted course revision already exists.'
    );
  }

  const baseVersion = currentVersion ??
    await versionRepo(context).findOne({
      courseId: course._id,
      versionNumber: 1
    });

  const baseSnapshot = baseVersion
    ? plain(baseVersion.snapshot)
    : createSnapshot(plain(course));

  const allowedChanges = createSnapshot(baseSnapshot, input);

  const effectiveFrom = input.effectiveFrom
    ? new Date(input.effectiveFrom)
    : null;

  const effectiveTo = input.effectiveTo
    ? new Date(input.effectiveTo)
    : null;

  assertEffectiveDates(effectiveFrom, effectiveTo);

  const versionNumber = Number(course.currentVersionNumber ?? 1) + 1;

  const version = await versionRepo(context).create({
    courseId: course._id,
    versionNumber,
    versionTitle: String(input.versionTitle ?? '').trim(),
    changeSummary: String(input.changeSummary ?? '').trim(),
    effectiveFrom,
    effectiveTo,
    snapshot: allowedChanges,
    status: 'draft',
    createdBy: new Types.ObjectId(actorId)
  });

  try {
    const updated = await courseRepo(context).updateById(
      courseId,
      {
        currentVersionNumber: versionNumber,
        currentVersionId: version._id,
        updatedBy: new Types.ObjectId(actorId)
      }
    );

    if (!updated) {
      throw new Error('Course revision could not be attached.');
    }

    return {
      course: updated,
      version
    };
  } catch (error) {
    await versionRepo(context).deleteById(String(version._id));
    throw error;
  }
}

export async function getAcademicCourseVersions(
  context: TenantContext,
  courseId: string,
  limit = 100,
  skip = 0
) {
  if (!Types.ObjectId.isValid(courseId)) {
    throw new Error('A valid course identifier is required.');
  }

  const course = await courseRepo(context).findById(courseId);

  if (!course) {
    throw new Error('Course not found in this institution.');
  }

  return versionRepo(context).findMany(
    { courseId: course._id },
    limit,
    skip
  );
}

export async function getAcademicCourseVersion(
  context: TenantContext,
  courseId: string,
  versionId: string
) {
  if (
    !Types.ObjectId.isValid(courseId) ||
    !Types.ObjectId.isValid(versionId)
  ) {
    throw new Error('Valid course and version identifiers are required.');
  }

  const course = await courseRepo(context).findById(courseId);

  if (!course) {
    throw new Error('Course not found in this institution.');
  }

  const version = await versionRepo(context).findOne({
    _id: versionId,
    courseId: course._id
  });

  if (!version) {
    throw new Error('Course version not found in this institution.');
  }

  return version;
}

export async function compareAcademicCourseVersions(
  context: TenantContext,
  courseId: string,
  firstVersionId: string,
  secondVersionId: string
) {
  const first = await getAcademicCourseVersion(
    context,
    courseId,
    firstVersionId
  );

  const second = await getAcademicCourseVersion(
    context,
    courseId,
    secondVersionId
  );

  const before = plain(first.snapshot);
  const after = plain(second.snapshot);

  const fields = new Set([
    ...Object.keys(before),
    ...Object.keys(after)
  ]);

  const differences = [...fields]
    .filter((field) => {
      return JSON.stringify(before[field]) !==
        JSON.stringify(after[field]);
    })
    .map((field) => ({
      field,
      previousValue: before[field] ?? null,
      newValue: after[field] ?? null
    }));

  return {
    courseId,
    firstVersion: {
      id: String(first._id),
      versionNumber: first.versionNumber,
      versionTitle: first.versionTitle
    },
    secondVersion: {
      id: String(second._id),
      versionNumber: second.versionNumber,
      versionTitle: second.versionTitle
    },
    differences
  };
}
