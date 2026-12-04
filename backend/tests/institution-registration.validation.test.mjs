import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstitutionSchema } from '../dist/core/institutions/institution.service.js';

const validApplication = {
  tenantKey: 'sample-university',
  legalName: 'Sample University Limited',
  displayName: 'Sample University',
  institutionCode: 'SAMPLE01',
  institutionType: 'public_university',
  countryCode: 'ke',
  ownership: 'public',
  primaryTimezone: 'Africa/Nairobi',
  primaryLanguage: 'en',
  baseCurrency: 'kes'
};

test('valid institution application is accepted and normalized', () => {
  const result = createInstitutionSchema.safeParse(validApplication);

  assert.equal(result.success, true);
  assert.equal(result.data.tenantKey, 'sample-university');
  assert.equal(result.data.countryCode, 'KE');
  assert.equal(result.data.baseCurrency, 'KES');
});

test('institution application rejects an invalid tenant key', () => {
  const result = createInstitutionSchema.safeParse({
    ...validApplication,
    tenantKey: '!'
  });

  assert.equal(result.success, false);
});

test('institution application rejects unsupported institution types', () => {
  const result = createInstitutionSchema.safeParse({
    ...validApplication,
    institutionType: 'unregistered_type'
  });

  assert.equal(result.success, false);
});

test('institution application rejects administrator privilege injection', () => {
  const result = createInstitutionSchema.safeParse({
    ...validApplication,
    status: 'active',
    createdBy: '507f1f77bcf86cd799439011',
    role: 'institution_admin',
    roles: ['institution_admin'],
    memberships: [{ role: 'institution_admin' }]
  });

  assert.equal(result.success, false);
});

test('institution application rejects arbitrary unknown fields', () => {
  const result = createInstitutionSchema.safeParse({
    ...validApplication,
    institutionId: '507f1f77bcf86cd799439011'
  });

  assert.equal(result.success, false);
});

test('institution application rejects malformed country and currency codes', () => {
  assert.equal(
    createInstitutionSchema.safeParse({
      ...validApplication,
      countryCode: 'KEN'
    }).success,
    false
  );

  assert.equal(
    createInstitutionSchema.safeParse({
      ...validApplication,
      baseCurrency: 'KES1'
    }).success,
    false
  );
});

test('institution application rejects malformed website URLs', () => {
  const result = createInstitutionSchema.safeParse({
    ...validApplication,
    website: 'not-a-url'
  });

  assert.equal(result.success, false);
});
