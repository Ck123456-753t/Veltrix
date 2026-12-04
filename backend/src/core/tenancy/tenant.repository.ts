import { Types, type Model } from 'mongoose';
import type { TenantContext } from './tenant-context.js';
import { tenantFilter } from './tenant-context.js';

const PROTECTED_FIELDS = new Set([
  'institutionId',
  '_id',
  'createdAt',
  'updatedAt',
  '__v'
]);

function assertSafeWriteFields(data: Record<string, unknown>): void {
  for (const key of Object.keys(data)) {
    const rootField = key.split('.')[0] ?? '';

    if (
      key.startsWith('$') ||
      PROTECTED_FIELDS.has(rootField)
    ) {
      throw new Error(`Protected or invalid write field: ${key}`);
    }
  }
}

export class TenantRepository {
  constructor(
    private readonly model: Model<any>,
    private readonly context: TenantContext
  ) {
    if (!(context?.institutionId instanceof Types.ObjectId)) {
      throw new Error('A valid tenant context is mandatory');
    }
  }

  async create(data: Record<string, unknown>) {
    assertSafeWriteFields(data);

    return this.model.create({
      ...data,
      institutionId: this.context.institutionId
    });
  }

  async findById(id: string) {
    return this.model.findOne(
      tenantFilter(this.context, { _id: id })
    ).exec();
  }

  async findOne(filter: Record<string, unknown>) {
    return this.model.findOne(
      tenantFilter(this.context, filter)
    ).exec();
  }

  async findMany(
    filter: Record<string, unknown> = {},
    limit = 100,
    skip = 0
  ) {
    return this.model.find(
      tenantFilter(this.context, filter)
    )
      .sort({ createdAt: -1 })
      .skip(Math.max(0, skip))
      .limit(Math.min(Math.max(1, limit), 500))
      .exec();
  }

  async count(filter: Record<string, unknown> = {}) {
    return this.model.countDocuments(
      tenantFilter(this.context, filter)
    ).exec();
  }

  async updateById(id: string, changes: Record<string, unknown>) {
    assertSafeWriteFields(changes);

    return this.model.findOneAndUpdate(
      tenantFilter(this.context, { _id: id }),
      { $set: changes },
      { new: true, runValidators: true }
    ).exec();
  }

  async deleteById(id: string) {
    return this.model.deleteOne(
      tenantFilter(this.context, { _id: id })
    ).exec();
  }
}
