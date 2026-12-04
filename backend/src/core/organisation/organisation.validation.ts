export interface HierarchyParent {
  _id: unknown;
  hierarchyPath?: unknown[];
  level?: number;
}

export function deriveHierarchy(parent?: HierarchyParent | null): {
  hierarchyPath: unknown[];
  level: number;
} {
  if (!parent) {
    return { hierarchyPath: [], level: 0 };
  }

  return {
    hierarchyPath: [
      ...(parent.hierarchyPath ?? []),
      parent._id
    ],
    level: (parent.level ?? 0) + 1
  };
}

export function assertNoHierarchyCycle(
  currentUnitId: string,
  parentUnitId: string,
  parentHierarchyPath: unknown[] = []
): void {
  if (currentUnitId === parentUnitId) {
    throw new Error('An organisational unit cannot be its own parent');
  }

  if (parentHierarchyPath.map(String).includes(currentUnitId)) {
    throw new Error(
      'This change would create an organisational hierarchy cycle'
    );
  }
}

export function assertSubtreeCanMove(childCount: number): void {
  if (childCount > 0) {
    throw new Error(
      'Cannot move an organisational unit that has children until subtree restructuring is supported'
    );
  }
}
