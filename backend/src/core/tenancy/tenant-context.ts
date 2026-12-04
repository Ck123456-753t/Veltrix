import { Types } from 'mongoose';

export interface TenantContext {
  institutionId: Types.ObjectId;
}

export function createTenantContext(institutionId: string): TenantContext {
  if (!Types.ObjectId.isValid(institutionId)) {
    throw new Error('A valid institution identifier is required');
  }

  return { institutionId: new Types.ObjectId(institutionId) };
}

function assertTenantContext(context: TenantContext): void {
  if (!(context?.institutionId instanceof Types.ObjectId)) {
    throw new Error('A valid tenant context is required');
  }
}

export function tenantFilter<T extends Record<string, unknown>>(
  context: TenantContext,
  filter: T = {} as T
): T & { institutionId: Types.ObjectId } {
  assertTenantContext(context);

  if ('institutionId' in filter) {
    throw new Error('Do not override institutionId in a tenant-scoped filter');
  }

  return {
    ...filter,
    institutionId: context.institutionId
  };
}
