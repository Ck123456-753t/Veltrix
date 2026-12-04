import { CampusModel } from '../campuses/campus.model.js';
import { OrganisationUnitModel } from './organisation-unit.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';
import {
  deriveHierarchy,
  assertNoHierarchyCycle
} from './organisation.validation.js';

export function organisationRepository(context: TenantContext) {
  return new TenantRepository(OrganisationUnitModel, context);
}

function campusRepository(context: TenantContext) {
  return new TenantRepository(CampusModel, context);
}

function id(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  return String(value);
}

function sameId(a: unknown, b: unknown): boolean {
  return id(a) === id(b);
}

async function validateCampus(
  context: TenantContext,
  campusId: unknown
) {
  if (!campusId) return null;

  const campus = await campusRepository(context).findById(String(campusId));

  if (!campus) {
    throw new Error('Campus does not belong to this institution');
  }

  return campus;
}

async function getDescendants(
  context: TenantContext,
  rootId: string
) {
  const repository = organisationRepository(context);
  const all = await repository.findMany({}, 5000, 0);
  const descendants: any[] = [];
  const visited = new Set<string>([rootId]);
  const queue = [rootId];

  while (queue.length) {
    const parentId = queue.shift()!;

    for (const unit of all) {
      const unitId = String(unit._id);

      if (
        sameId(unit.parentUnitId, parentId) &&
        !visited.has(unitId)
      ) {
        visited.add(unitId);
        descendants.push(unit);
        queue.push(unitId);
      }
    }
  }

  return descendants;
}

export async function createOrganisationUnit(
  context: TenantContext,
  input: Record<string, unknown>
) {
  const repository = organisationRepository(context);

  const parentId = id(input.parentUnitId);
  const campusId = id(input.campusId);

  const campus = await validateCampus(context, campusId);

  let hierarchyPath: unknown[] = [];
  let level = 0;

  if (parentId) {
    const parent = await repository.findById(parentId);

    if (!parent) {
      throw new Error('Parent unit does not belong to this institution');
    }

    if (
      campusId &&
      parent.campusId &&
      !sameId(campusId, parent.campusId)
    ) {
      throw new Error('A child unit must belong to the same campus as its parent');
    }

    if (!campusId && parent.campusId) {
      throw new Error('A child unit must inherit or specify its parent campus');
    }

    const hierarchy = deriveHierarchy(parent);
    hierarchyPath = hierarchy.hierarchyPath;
    level = hierarchy.level;
  }

  return repository.create({
    ...input,
    campusId: campus?._id ?? (campusId ? undefined : input.campusId),
    hierarchyPath,
    level
  });
}

export async function listOrganisationUnits(
  context: TenantContext,
  filter: Record<string, unknown> = {},
  limit = 100,
  skip = 0
) {
  return organisationRepository(context).findMany(filter, limit, skip);
}

export async function updateOrganisationUnit(
  context: TenantContext,
  unitId: string,
  changes: Record<string, unknown>
) {
  const repository = organisationRepository(context);
  const current = await repository.findById(unitId);

  if (!current) {
    throw new Error('Organisational unit not found in this institution');
  }

  const safeChanges = { ...changes };

  // Hierarchy values are calculated internally.
  delete safeChanges.hierarchyPath;
  delete safeChanges.level;
  delete safeChanges.institutionId;

  const parentChangeRequested =
    Object.prototype.hasOwnProperty.call(safeChanges, 'parentUnitId');

  const campusChangeRequested =
    Object.prototype.hasOwnProperty.call(safeChanges, 'campusId');

  const nextParentId = parentChangeRequested
    ? id(safeChanges.parentUnitId)
    : id(current.parentUnitId);

  const nextCampusId = campusChangeRequested
    ? id(safeChanges.campusId)
    : id(current.campusId);

  await validateCampus(context, nextCampusId);

  let parent: any = null;

  if (nextParentId) {
    parent = await repository.findById(nextParentId);

    if (!parent) {
      throw new Error('Parent unit does not belong to this institution');
    }

    if (String(parent._id) === String(current._id)) {
      throw new Error('An organisational unit cannot be its own parent');
    }

    assertNoHierarchyCycle(
      String(current._id),
      String(parent._id),
      parent.hierarchyPath ?? []
    );

    if (
      nextCampusId &&
      parent.campusId &&
      !sameId(nextCampusId, parent.campusId)
    ) {
      throw new Error('A child unit must belong to the same campus as its parent');
    }

    if (!nextCampusId && parent.campusId) {
      throw new Error('A child unit must inherit or specify its parent campus');
    }
  }

  const hierarchy = deriveHierarchy(parent);

  if (parentChangeRequested) {
    safeChanges.hierarchyPath = hierarchy.hierarchyPath;
    safeChanges.level = hierarchy.level;
  }

  if (parentChangeRequested || campusChangeRequested) {
    const descendants = await getDescendants(context, unitId);

    const nextRootPath = parentChangeRequested
      ? [...hierarchy.hierarchyPath, current._id]
      : [...(current.hierarchyPath ?? []), current._id];

    const nextRootLevel = parentChangeRequested
      ? hierarchy.level + 1
      : Number(current.level ?? 0) + 1;

    const nextRootCampus = nextCampusId;

    // Update the root first.
    const updated = await repository.updateById(unitId, safeChanges);

    if (!updated) return null;

    // Recalculate every descendant from its actual parent.
    const byId = new Map<string, any>();
    byId.set(unitId, {
      ...current.toObject?.() ?? current,
      ...updated.toObject?.() ?? updated,
      _id: current._id,
      hierarchyPath: nextRootPath,
      level: nextRootLevel,
      campusId: nextRootCampus
    });

    const pending = [...descendants];
    let processed = 0;

    while (pending.length) {
      let progress = false;

      for (let index = pending.length - 1; index >= 0; index--) {
        const child = pending[index];
        const parentUnit = byId.get(String(child.parentUnitId));

        if (!parentUnit) continue;

        const childCampusId = id(child.campusId) ?? id(parentUnit.campusId);

        if (
          childCampusId &&
          parentUnit.campusId &&
          childCampusId !== id(parentUnit.campusId)
        ) {
          throw new Error(
            'Hierarchy movement would create a campus mismatch in a descendant unit'
          );
        }

        const childPath = [
          ...(parentUnit.hierarchyPath ?? []),
          parentUnit._id
        ];

        const childUpdate = await repository.updateById(
          String(child._id),
          {
            hierarchyPath: childPath,
            level: Number(parentUnit.level ?? 0) + 1,
            campusId: childCampusId ?? undefined
          }
        );

        if (!childUpdate) {
          throw new Error('Failed to update an organisational descendant');
        }

        byId.set(String(child._id), childUpdate);
        pending.splice(index, 1);
        processed++;
        progress = true;
      }

      if (!progress) {
        throw new Error('Unable to resolve the organisational hierarchy');
      }
    }

    return updated;
  }

  return repository.updateById(unitId, safeChanges);
}
