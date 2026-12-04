import { Types } from 'mongoose';

import { AcademicDisciplineModel } from './academic-discipline.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';
import { assertValidAcademicDisciplineId } from './academic.validation.js';

type DisciplineWrite = Record<string, unknown>;

export function academicDisciplineRepository(context: TenantContext) {
  return new TenantRepository(AcademicDisciplineModel, context);
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

async function requireAcademicDepartment(context: TenantContext, unitId: string) {
  if (!Types.ObjectId.isValid(unitId)) {
    throw new Error('A valid academic department identifier is required');
  }

  const unit = await new TenantRepository(OrganisationUnitModel, context).findById(unitId);
  if (!unit) throw new Error('Academic department not found in this institution');

  const isAcademic = unit.domain === 'academic_administration' ||
    unit.structureType === 'academic' ||
    [
      'faculty', 'school', 'college', 'institute', 'division',
      'academic_department', 'programme_unit', 'centre'
    ].includes(unit.unitType);
  if (!isAcademic) throw new Error('Disciplines must be owned by an academic organisation unit');

  if (unit.campusId) {
    const campus = await new TenantRepository(CampusModel, context)
      .findById(String(unit.campusId));
    if (!campus) {
      throw new Error('Academic organisation unit campus does not belong to this institution');
    }
  }

  return unit;
}

async function validateParent(
  context: TenantContext,
  organisationUnitId: string,
  parentDisciplineId: unknown,
  currentId?: string
) {
  if (parentDisciplineId === null || parentDisciplineId === undefined || parentDisciplineId === '') return null;
  const parentId = String(parentDisciplineId);
  assertValidAcademicDisciplineId(parentId);
  if (currentId && currentId === parentId) throw new Error('A discipline cannot be its own parent');

  const repository = academicDisciplineRepository(context);
  let parent = await repository.findById(parentId);
  if (!parent) throw new Error('Parent discipline not found in this institution');
  if (String(parent.organisationUnitId) !== organisationUnitId) {
    throw new Error('Parent discipline must belong to the same academic organisation unit');
  }

  const visited = new Set<string>(currentId ? [currentId] : []);
  while (parent) {
    const id = String(parent._id);
    if (visited.has(id)) throw new Error('This change would create an academic discipline hierarchy cycle');
    visited.add(id);
    if (!parent.parentDisciplineId) break;
    parent = await repository.findById(String(parent.parentDisciplineId));
    if (!parent) throw new Error('Existing academic discipline hierarchy contains an invalid parent');
    if (String(parent.organisationUnitId) !== organisationUnitId) {
      throw new Error('Parent discipline must belong to the same academic organisation unit');
    }
  }
  return parentId;
}

function assertDateRange(from: Date | undefined, to: Date | null | undefined) {
  if (from && Number.isNaN(from.getTime())) throw new Error('Effective start date is invalid');
  if (to && Number.isNaN(to.getTime())) throw new Error('Effective end date is invalid');
  if (from && to && to <= from) throw new Error('Effective end date must be after effective start date');
}

export async function createAcademicDiscipline(
  context: TenantContext,
  actorId: string,
  input: DisciplineWrite
) {
  if (!Types.ObjectId.isValid(actorId)) throw new Error('A valid creator identifier is required');
  const organisationUnitId = String(input.organisationUnitId ?? '');
  const unit = await requireAcademicDepartment(context, organisationUnitId);
  const parentDisciplineId = await validateParent(
    context, organisationUnitId, input.parentDisciplineId
  );
  const effectiveFrom = input.effectiveFrom instanceof Date ? input.effectiveFrom : new Date();
  const effectiveTo = input.effectiveTo === null ? undefined : input.effectiveTo as Date | undefined;
  assertDateRange(effectiveFrom, effectiveTo);

  try {
    return await academicDisciplineRepository(context).create({
      organisationUnitId: unit._id,
      campusId: unit.campusId ?? null,
      parentDisciplineId: parentDisciplineId ? new Types.ObjectId(parentDisciplineId) : null,
      code: String(input.code).trim().toUpperCase(),
      name: String(input.name).trim(),
      displayName: input.displayName,
      description: input.description,
      aliases: input.aliases ?? [],
      status: 'active',
      effectiveFrom,
      ...(effectiveTo ? { effectiveTo } : {}),
      createdBy: new Types.ObjectId(actorId)
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error('Academic discipline code already exists in this institution');
    throw error;
  }
}

export async function listAcademicDisciplines(
  context: TenantContext,
  filter: { organisationUnitId?: string; campusId?: string; status?: string } = {},
  limit = 100,
  skip = 0
) {
  const query: Record<string, unknown> = {};
  if (filter.organisationUnitId) {
    await requireAcademicDepartment(context, filter.organisationUnitId);
    query.organisationUnitId = new Types.ObjectId(filter.organisationUnitId);
  }
  if (filter.campusId) {
    if (!Types.ObjectId.isValid(filter.campusId)) throw new Error('A valid campus identifier is required');
    query.campusId = new Types.ObjectId(filter.campusId);
  }
  if (filter.status) query.status = filter.status;
  return academicDisciplineRepository(context).findMany(query, limit, skip);
}

export async function countAcademicDisciplines(
  context: TenantContext,
  filter: { organisationUnitId?: string; campusId?: string; status?: string } = {}
) {
  const query: Record<string, unknown> = {};
  if (filter.organisationUnitId) query.organisationUnitId = new Types.ObjectId(filter.organisationUnitId);
  if (filter.campusId) query.campusId = new Types.ObjectId(filter.campusId);
  if (filter.status) query.status = filter.status;
  return academicDisciplineRepository(context).count(query);
}

export async function getAcademicDiscipline(context: TenantContext, disciplineId: string) {
  assertValidAcademicDisciplineId(disciplineId);
  return academicDisciplineRepository(context).findById(disciplineId);
}

export async function updateAcademicDiscipline(
  context: TenantContext,
  actorId: string,
  disciplineId: string,
  changes: DisciplineWrite
) {
  assertValidAcademicDisciplineId(disciplineId);
  if (!Types.ObjectId.isValid(actorId)) throw new Error('A valid updater identifier is required');
  const repository = academicDisciplineRepository(context);
  const current = await repository.findById(disciplineId);
  if (!current) return null;
  if (changes.status === 'retired' && current.status !== 'retired') {
    throw new Error('A discipline must be retired through the retire operation');
  }
  if (current.status === 'retired' && changes.status && changes.status !== 'retired') {
    throw new Error('A retired academic discipline cannot be reactivated');
  }

  let parentDisciplineId: string | null | undefined;
  if ('parentDisciplineId' in changes) {
    parentDisciplineId = await validateParent(
      context,
      String(current.organisationUnitId),
      changes.parentDisciplineId,
      disciplineId
    );
  }
  const nextFrom = changes.effectiveFrom instanceof Date ? changes.effectiveFrom : current.effectiveFrom;
  const nextTo = changes.effectiveTo === null ? undefined :
    (changes.effectiveTo instanceof Date ? changes.effectiveTo : current.effectiveTo);
  assertDateRange(nextFrom, nextTo);

  const safeChanges: DisciplineWrite = { ...changes, updatedBy: new Types.ObjectId(actorId) };
  if ('parentDisciplineId' in changes) {
    safeChanges.parentDisciplineId = parentDisciplineId
      ? new Types.ObjectId(parentDisciplineId)
      : null;
  }
  if (changes.effectiveTo === null) safeChanges.effectiveTo = null;

  try {
    return await repository.updateById(disciplineId, safeChanges);
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error('Academic discipline code already exists in this institution');
    throw error;
  }
}

export async function retireAcademicDiscipline(
  context: TenantContext,
  actorId: string,
  disciplineId: string
) {
  const current = await getAcademicDiscipline(context, disciplineId);
  if (!current) return null;
  if (current.status === 'retired') return current;
  if (!Types.ObjectId.isValid(actorId)) throw new Error('A valid updater identifier is required');
  const retiredAt = new Date();
  if (current.effectiveFrom && current.effectiveFrom > retiredAt) {
    throw new Error('A future-effective academic discipline cannot be retired yet');
  }
  const children = await academicDisciplineRepository(context).findMany({
    parentDisciplineId: new Types.ObjectId(disciplineId),
    status: 'active'
  }, 1, 0);
  if (children.length) throw new Error('An academic discipline with active child disciplines cannot be retired');
  return academicDisciplineRepository(context).updateById(disciplineId, {
    status: 'retired',
    effectiveTo: retiredAt,
    updatedBy: new Types.ObjectId(actorId)
  });
}