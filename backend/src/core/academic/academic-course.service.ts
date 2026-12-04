import { Types } from 'mongoose';

import type { TenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';

import { AcademicCourseModel } from './academic-course.model.js';
import { createInitialAcademicCourseVersion } from './academic-course-version.service.js';
import { AcademicDisciplineModel } from './academic-discipline.model.js';

import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';

type CourseData = Record<string, any>;

const courseRepo = (context: TenantContext) =>
  new TenantRepository(AcademicCourseModel, context);

const unitRepo = (context: TenantContext) =>
  new TenantRepository(OrganisationUnitModel, context);

const campusRepo = (context: TenantContext) =>
  new TenantRepository(CampusModel, context);

const disciplineRepo = (context: TenantContext) =>
  new TenantRepository(AcademicDisciplineModel, context);

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000;
}

function validId(value: unknown, label: string): string {
  const id = String(value ?? '');
  if (!Types.ObjectId.isValid(id)) {
    throw new Error(`A valid ${label} identifier is required.`);
  }
  return id;
}

function academicUnit(unit: any): boolean {
  return unit.domain === 'academic_administration' ||
    unit.structureType === 'academic' ||
    [
      'faculty',
      'school',
      'college',
      'institute',
      'division',
      'academic_department',
      'programme_unit',
      'centre'
    ].includes(unit.unitType);
}

async function requireAcademicUnit(
  context: TenantContext,
  unitId: string
) {
  const id = validId(unitId, 'academic organisation unit');
  const unit = await unitRepo(context).findById(id);

  if (!unit) {
    throw new Error('Academic organisation unit not found in this institution.');
  }

  if (!academicUnit(unit)) {
    throw new Error('Courses must belong to an academic organisation unit.');
  }

  if (unit.campusId) {
    const campus = await campusRepo(context).findById(
      String(unit.campusId)
    );

    if (!campus) {
      throw new Error(
        'Academic organisation unit campus does not belong to this institution.'
      );
    }
  }

  return unit;
}

async function validateParticipatingUnits(
  context: TenantContext,
  ids: unknown[],
  ownerId: string
) {
  const uniqueIds = [...new Set(ids.map((id) => validId(
    id,
    'participating organisation unit'
  )))];

  for (const id of uniqueIds) {
    if (id === ownerId) {
      throw new Error(
        'The owning organisation unit must not be repeated as a participating unit.'
      );
    }

    await requireAcademicUnit(context, id);
  }

  return uniqueIds.map((id) => new Types.ObjectId(id));
}

async function validateCampuses(
  context: TenantContext,
  ids: unknown[]
) {
  const uniqueIds = [...new Set(ids.map((id) => validId(id, 'campus')))];

  for (const id of uniqueIds) {
    const campus = await campusRepo(context).findById(id);

    if (!campus) {
      throw new Error('A selected campus does not belong to this institution.');
    }
  }

  return uniqueIds.map((id) => new Types.ObjectId(id));
}

async function validateDiscipline(
  context: TenantContext,
  disciplineId: unknown,
  permittedUnitIds: string[]
) {
  if (
    disciplineId === null ||
    disciplineId === undefined ||
    disciplineId === ''
  ) {
    return null;
  }

  const id = validId(disciplineId, 'academic discipline');
  const discipline = await disciplineRepo(context).findById(id);

  if (!discipline) {
    throw new Error('Academic discipline not found in this institution.');
  }

  if (!permittedUnitIds.includes(String(discipline.organisationUnitId))) {
    throw new Error(
      'The course discipline must belong to its owning or participating academic unit.'
    );
  }

  if (discipline.status !== 'active') {
    throw new Error('An inactive or retired discipline cannot be assigned.');
  }

  return new Types.ObjectId(id);
}

async function validateDependencies(
  context: TenantContext,
  prerequisites: unknown[] = [],
  coRequisites: unknown[] = [],
  currentCourseId?: string
) {
  const prerequisiteIds = [
    ...new Set(prerequisites.map((id) => validId(id, 'prerequisite course')))
  ];

  const coRequisiteIds = [
    ...new Set(coRequisites.map((id) => validId(id, 'co-requisite course')))
  ];

  const allIds = [...prerequisiteIds, ...coRequisiteIds];

  if (currentCourseId && allIds.includes(currentCourseId)) {
    throw new Error('A course cannot reference itself as a dependency.');
  }

  if (prerequisiteIds.some((id) => coRequisiteIds.includes(id))) {
    throw new Error(
      'A course cannot be both a prerequisite and a co-requisite.'
    );
  }

  const repository = courseRepo(context);

  for (const id of allIds) {
    const dependency = await repository.findById(id);

    if (!dependency) {
      throw new Error(
        `Referenced course ${id} was not found in this institution.`
      );
    }

    if (dependency.approvalStatus === 'retired') {
      throw new Error('Retired courses cannot be used as dependencies.');
    }
  }

  // Prevent prerequisite cycles.
  if (currentCourseId) {
    const visited = new Set<string>();

    async function inspect(courseId: string): Promise<void> {
      if (courseId === currentCourseId) {
        throw new Error(
          'This change would create a circular course prerequisite.'
        );
      }

      if (visited.has(courseId)) return;
      visited.add(courseId);

      const course = await repository.findById(courseId);
      if (!course) {
        throw new Error(
          'The existing prerequisite hierarchy contains a missing course.'
        );
      }

      for (const prerequisiteId of course.prerequisites ?? []) {
        await inspect(String(prerequisiteId));
      }
    }

    for (const id of prerequisiteIds) {
      await inspect(id);
    }
  }

  return {
    prerequisites: prerequisiteIds.map((id) => new Types.ObjectId(id)),
    coRequisites: coRequisiteIds.map((id) => new Types.ObjectId(id))
  };
}

async function prepareCourseRelations(
  context: TenantContext,
  input: CourseData,
  existing?: any
) {
  const ownerId = validId(
    input.owningOrganisationUnitId ??
      existing?.owningOrganisationUnitId,
    'owning organisation unit'
  );

  const owner = await requireAcademicUnit(context, ownerId);

  const participatingIds = input.participatingOrganisationUnitIds ??
    (existing?.participatingOrganisationUnitIds ?? []).map(String);

  const participatingUnits = await validateParticipatingUnits(
    context,
    participatingIds,
    ownerId
  );

  const campusIds = input.campusIds ??
    (existing?.campusIds ?? []).map(String);

  const campuses = await validateCampuses(context, campusIds);

  const permittedUnitIds = [
    ownerId,
    ...participatingUnits.map(String)
  ];

  const disciplineId = await validateDiscipline(
    context,
    input.disciplineId !== undefined
      ? input.disciplineId
      : existing?.disciplineId,
    permittedUnitIds
  );

  const dependencies = await validateDependencies(
    context,
    input.prerequisites ??
      (existing?.prerequisites ?? []).map(String),
    input.coRequisites ??
      (existing?.coRequisites ?? []).map(String),
    existing ? String(existing._id) : undefined
  );

  return {
    owningOrganisationUnitId: owner._id,
    participatingOrganisationUnitIds: participatingUnits,
    campusIds: campuses,
    disciplineId,
    ...dependencies
  };
}

export async function createAcademicCourse(
  context: TenantContext,
  actorId: string,
  input: CourseData
) {
  if (!Types.ObjectId.isValid(actorId)) {
    throw new Error('A valid creator identifier is required.');
  }

  const relations = await prepareCourseRelations(context, input);

  let createdCourse: any = null;

  try {
    createdCourse = await courseRepo(context).create({
      code: String(input.code).trim().toUpperCase(),
      title: String(input.title).trim(),
      alternativeTitle: input.alternativeTitle ?? null,
      description: input.description ?? '',

      ...relations,

      creditValue: input.creditValue,
      qualificationLevels: input.qualificationLevels ?? [],
      academicLevels: input.academicLevels ?? [],
      teachingPeriods: input.teachingPeriods ?? [],
      classifications: input.classifications,
      deliveryMethods: input.deliveryMethods ?? [],

      contactHours: input.contactHours ?? 0,
      independentStudyHours: input.independentStudyHours ?? 0,
      practicalHours: input.practicalHours ?? 0,
      laboratoryHours: input.laboratoryHours ?? 0,
      fieldworkHours: input.fieldworkHours ?? 0,
      clinicalHours: input.clinicalHours ?? 0,

      learningOutcomes: input.learningOutcomes ?? [],
      requiredFacilities: input.requiredFacilities ?? [],
      requiredEquipment: input.requiredEquipment ?? [],

      approvalStatus: 'draft',
      currentVersionNumber: 1,
      currentVersionId: null,

      createdBy: new Types.ObjectId(actorId),
      updatedBy: new Types.ObjectId(actorId)
    });

    await createInitialAcademicCourseVersion(
      context,
      actorId,
      createdCourse
    );

    return getAcademicCourse(context, String(createdCourse._id));
  } catch (error) {
    if (createdCourse?._id) {
      await courseRepo(context).deleteById(String(createdCourse._id));
    }

    if (isDuplicateKey(error)) {
      throw new Error(
        'A course with this code already exists in this institution.'
      );
    }

    throw error;
  }
}

export async function getAcademicCourse(
  context: TenantContext,
  courseId: string
) {
  if (!Types.ObjectId.isValid(courseId)) {
    throw new Error('A valid course identifier is required.');
  }

  const course = await courseRepo(context).findById(courseId);

  if (!course) {
    throw new Error('Course not found in this institution.');
  }

  return course;
}

export async function listAcademicCourses(
  context: TenantContext,
  filter: CourseData = {},
  limit = 50,
  skip = 0
) {
  const query: Record<string, any> = {};

  if (filter.code) {
    query.code = String(filter.code).trim().toUpperCase();
  }

  if (filter.owningOrganisationUnitId) {
    const unit = await requireAcademicUnit(
      context,
      filter.owningOrganisationUnitId
    );
    query.owningOrganisationUnitId = unit._id;
  }

  if (filter.campusId) {
    const campusId = validId(filter.campusId, 'campus');
    const campus = await campusRepo(context).findById(campusId);

    if (!campus) {
      throw new Error('Campus not found in this institution.');
    }

    query.campusIds = new Types.ObjectId(campusId);
  }

  if (filter.disciplineId) {
    const disciplineId = validId(filter.disciplineId, 'academic discipline');
    const discipline = await disciplineRepo(context).findById(disciplineId);

    if (!discipline) {
      throw new Error('Academic discipline not found in this institution.');
    }

    query.disciplineId = new Types.ObjectId(disciplineId);
  }

  if (filter.approvalStatus) {
    query.approvalStatus = filter.approvalStatus;
  }

  if (filter.classification) {
    query.classifications = filter.classification;
  }

  if (filter.search) {
    const escaped = String(filter.search).replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    );

    query.$or = [
      { code: { $regex: escaped, $options: 'i' } },
      { title: { $regex: escaped, $options: 'i' } },
      { alternativeTitle: { $regex: escaped, $options: 'i' } }
    ];
  }

  return courseRepo(context).findMany(query, limit, skip);
}

export async function countAcademicCourses(
  context: TenantContext,
  filter: CourseData = {}
) {
  const query: Record<string, any> = {};

  if (filter.code) query.code = String(filter.code).trim().toUpperCase();

  if (filter.owningOrganisationUnitId) {
    const unit = await requireAcademicUnit(
      context,
      filter.owningOrganisationUnitId
    );
    query.owningOrganisationUnitId = unit._id;
  }

  if (filter.campusId) {
    const campusId = validId(filter.campusId, 'campus');
    const campus = await campusRepo(context).findById(campusId);
    if (!campus) throw new Error('Campus not found in this institution.');
    query.campusIds = new Types.ObjectId(campusId);
  }

  if (filter.disciplineId) {
    const disciplineId = validId(filter.disciplineId, 'academic discipline');
    const discipline = await disciplineRepo(context).findById(disciplineId);
    if (!discipline) {
      throw new Error('Academic discipline not found in this institution.');
    }
    query.disciplineId = new Types.ObjectId(disciplineId);
  }

  if (filter.approvalStatus) query.approvalStatus = filter.approvalStatus;
  if (filter.classification) query.classifications = filter.classification;

  if (filter.search) {
    const escaped = String(filter.search).replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    );

    query.$or = [
      { code: { $regex: escaped, $options: 'i' } },
      { title: { $regex: escaped, $options: 'i' } },
      { alternativeTitle: { $regex: escaped, $options: 'i' } }
    ];
  }

  return courseRepo(context).count(query);
}

export async function updateAcademicCourse(
  context: TenantContext,
  actorId: string,
  courseId: string,
  input: CourseData
) {
  if (!Types.ObjectId.isValid(actorId)) {
    throw new Error('A valid updating actor identifier is required.');
  }

  const existing = await getAcademicCourse(context, courseId);

  if (
    existing.approvalStatus === 'approved' ||
    existing.approvalStatus === 'suspended' ||
    existing.approvalStatus === 'retired'
  ) {
    throw new Error(
      'Approved, suspended or retired courses cannot be directly edited. Use the formal revision workflow.'
    );
  }

  const relations = await prepareCourseRelations(
    context,
    input,
    existing
  );

  const changes: CourseData = {
    ...input,
    ...relations,
    updatedBy: new Types.ObjectId(actorId)
  };

  delete changes.code;

  try {
    const updated = await courseRepo(context).updateById(
      courseId,
      changes
    );

    if (!updated) {
      throw new Error('Course update failed.');
    }

    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new Error(
        'A course with this code already exists in this institution.'
      );
    }
    throw error;
  }
}
