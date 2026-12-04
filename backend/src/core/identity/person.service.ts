import { z } from 'zod';
import { PersonModel } from './person.model.js';

export const createPersonSchema = z.object({
  identityType: z.enum(['individual', 'service']).default('individual'),

  displayName: z.string()
    .trim()
    .min(1)
    .max(160),

  personalTitle: z.string().trim().max(40).nullable().optional(),

  givenName: z.string()
    .trim()
    .max(100)
    .optional(),

  middleNames: z.string()
    .trim()
    .max(160)
    .optional(),

  familyName: z.string()
    .trim()
    .max(100)
    .optional(),

  preferredName: z.string()
    .trim()
    .max(100)
    .optional(),

  preferredLanguage: z.string()
    .trim()
    .min(2)
    .max(20)
    .default('en'),

  timezone: z.string()
    .trim()
    .min(1)
    .max(80)
    .default('UTC'),

  avatarUrl: z.string()
    .trim()
    .url()
    .max(2048)
    .optional()
}).strict();

export type CreatePersonInput = z.infer<typeof createPersonSchema>;

export async function createPerson(input: CreatePersonInput) {
  const validated = createPersonSchema.parse(input);

  return PersonModel.create(validated);
}

export async function findPersonById(personId: string) {
  if (!/^[a-f\d]{24}$/i.test(personId)) {
    return null;
  }

  return PersonModel.findById(personId).exec();
}
