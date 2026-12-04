import { CampusModel } from './campus.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';

export function campusRepository(context: TenantContext) {
  return new TenantRepository(CampusModel, context);
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000;
}

async function validateParentCampus(
  context: TenantContext,
  parentCampusId: unknown,
  currentCampusId?: string
): Promise<void> {
  if (!parentCampusId) return;

  const repository = campusRepository(context);
  const parentId = String(parentCampusId);

  if (currentCampusId && parentId === currentCampusId) {
    throw new Error('A campus cannot be its own parent');
  }

  let parent = await repository.findById(parentId);

  if (!parent) {
    throw new Error('Parent campus does not belong to this institution');
  }

  const visited = new Set<string>(currentCampusId ? [currentCampusId] : []);

  while (parent) {
    const id = String(parent._id);

    if (visited.has(id)) {
      throw new Error('This change would create a campus hierarchy cycle');
    }

    visited.add(id);

    if (!parent.parentCampusId) break;

    parent = await repository.findById(String(parent.parentCampusId));

    if (!parent) {
      throw new Error('Existing campus hierarchy contains an invalid parent');
    }
  }
}

export async function createCampus(
  context: TenantContext,
  input: Record<string, unknown>
) {
  const repository = campusRepository(context);

  await validateParentCampus(context, input.parentCampusId);

  try {
    return await repository.create(input);
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new Error(
        'Campus code already exists or this institution already has a primary campus'
      );
    }
    throw error;
  }
}

export async function listCampuses(
  context: TenantContext,
  limit = 100,
  skip = 0
) {
  return campusRepository(context).findMany({}, limit, skip);
}

export async function updateCampus(
  context: TenantContext,
  campusId: string,
  changes: Record<string, unknown>
) {
  const repository = campusRepository(context);
  const current = await repository.findById(campusId);

  if (!current) {
    throw new Error('Campus not found in this institution');
  }

  if (changes.parentCampusId !== undefined) {
    await validateParentCampus(
      context,
      changes.parentCampusId,
      campusId
    );
  }

  try {
    return await repository.updateById(campusId, changes);
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new Error(
        'Campus code already exists or this institution already has a primary campus'
      );
    }
    throw error;
  }
}
