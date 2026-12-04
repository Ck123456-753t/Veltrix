import { z } from 'zod';
import { MongoServerError } from 'mongodb';

import { hashPassword } from '../authentication/password.service.js';
import {
  PLATFORM_PERMISSIONS,
  PlatformAccountModel
} from './platform-account.model.js';

const ownerInputSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  password: z.string().min(12).max(128)
}).strict();

export async function bootstrapPlatformOwner(input: unknown) {
  const data = ownerInputSchema.parse(input);

  const existingOwner = await PlatformAccountModel.exists({
    role: 'owner'
  });

  if (existingOwner) {
    throw new Error('A platform owner has already been bootstrapped');
  }

  const passwordHash = await hashPassword(data.password);

  try {
    const account = await PlatformAccountModel.create({
      displayName: data.displayName,
      email: data.email,
      passwordHash,
      role: 'owner',
      permissions: [...PLATFORM_PERMISSIONS],
      status: 'active'
    });

    return {
      id: account.id,
      displayName: account.displayName,
      email: account.email,
      role: account.role,
      status: account.status,
      permissions: account.permissions
    };
  } catch (error) {
    if (
      error instanceof MongoServerError &&
      error.code === 11000
    ) {
      throw new Error(
        'A platform owner or account with this email already exists'
      );
    }

    throw error;
  }
}
