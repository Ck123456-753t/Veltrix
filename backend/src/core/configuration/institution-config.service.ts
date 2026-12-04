import mongoose from 'mongoose';
import { InstitutionConfigModel } from './institution-config.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';

export function institutionConfigRepository(context: TenantContext) {
  return new TenantRepository(InstitutionConfigModel, context);
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000;
}

export async function createConfigurationVersion(
  context: TenantContext,
  input: {
    settings: Record<string, unknown>;
    createdBy: string;
    changeSummary?: string;
    effectiveFrom?: Date;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(input.createdBy)) {
    throw new Error('A valid creator identifier is required');
  }

  const repository = institutionConfigRepository(context);

  // The unique institution/version index is the final concurrency guard.
  // If another request wins the same version, read again and retry.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const latest = await InstitutionConfigModel.findOne({
      institutionId: context.institutionId
    })
      .sort({ version: -1 })
      .select({ version: 1 })
      .lean()
      .exec();

    const nextVersion = (latest?.version ?? 0) + 1;

    try {
      return await repository.create({
        version: nextVersion,
        settings: input.settings,
        createdBy: new mongoose.Types.ObjectId(input.createdBy),
        changeSummary: input.changeSummary,
        effectiveFrom: input.effectiveFrom ?? new Date(),
        status: 'draft'
      });
    } catch (error) {
      if (!isDuplicateKey(error)) {
        throw error;
      }
    }
  }

  throw new Error(
    'Could not allocate a unique configuration version after concurrent changes. Retry the request.'
  );
}

export async function activateConfigurationVersion(
  context: TenantContext,
  versionId: string
) {
  const repository = institutionConfigRepository(context);
  const draft = await repository.findById(versionId);

  if (!draft) {
    throw new Error('Configuration version not found in this institution');
  }

  if (draft.status !== 'draft') {
    throw new Error('Only draft configuration versions can be activated');
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const currentDraft = await InstitutionConfigModel.findOne({
        _id: draft._id,
        institutionId: context.institutionId,
        status: 'draft'
      }).session(session).exec();

      if (!currentDraft) {
        throw new Error('Configuration draft is no longer available for activation');
      }

      const now = new Date();

      await InstitutionConfigModel.updateMany(
        {
          institutionId: context.institutionId,
          status: 'active'
        },
        {
          $set: {
            status: 'superseded',
            effectiveUntil: now
          }
        },
        { session }
      );

      const result = await InstitutionConfigModel.updateOne(
        {
          _id: draft._id,
          institutionId: context.institutionId,
          status: 'draft'
        },
        {
          $set: {
            status: 'active',
            effectiveUntil: null
          }
        },
        { session, runValidators: true }
      );

      if (result.modifiedCount !== 1) {
        throw new Error('Configuration activation failed');
      }
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new Error(
        'Another configuration activation occurred concurrently. Refresh and retry.'
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return repository.findById(versionId);
}

export async function getActiveConfiguration(context: TenantContext) {
  return institutionConfigRepository(context).findOne({ status: 'active' });
}
