import type { TenantContext } from '../tenancy/tenant-context.js';

/** Volume 04 remains authoritative for student identities, registrations and progression. */
export interface Volume04StudentAcademicProvider {
  listRegisteredOfferingsForStudent(input: {
    institutionId: string;
    studentId: string;
  }): Promise<Array<{ courseOfferingId: string; registeredAt?: string }> >;
  listRegisteredStudents(input: {
    institutionId: string;
    courseOfferingId: string;
    actorPersonId: string;
  }): Promise<Array<{ studentId: string; displayName: string; studentNumber?: string }>>;
  assertStudentRegistered(input: {
    institutionId: string;
    courseOfferingId: string;
    studentId: string;
    actorPersonId: string;
  }): Promise<void>;
  assertStudentActor(input: {
    institutionId: string;
    studentId: string;
    actorPersonId: string;
  }): Promise<void>;
  assertStudentInAcademicScope(input: {
    institutionId: string;
    organisationUnitId: string;
    campusId?: string;
    studentId: string;
    actorPersonId: string;
  }): Promise<void>;
  assertStudentInLecturerScope?(input: {
    institutionId: string;
    studentId: string;
    actorPersonId: string;
  }): Promise<void>;
  getAuthorizedProgression?(input: {
    institutionId: string;
    studentId: string;
    actorPersonId: string;
  }): Promise<Record<string, unknown> | null>;
}

let studentProvider: Volume04StudentAcademicProvider | null = null;

export function configureVolume04StudentAcademicProvider(
  provider: Volume04StudentAcademicProvider | null
): void {
  studentProvider = provider;
}

export function volume04StudentAcademicProvider(): Volume04StudentAcademicProvider {
  if (!studentProvider) {
    throw new Error('Volume 04 student academic integration is not configured.');
  }
  return studentProvider;
}

export function institutionIdFromContext(context: TenantContext): string {
  return String(context.institutionId);
}