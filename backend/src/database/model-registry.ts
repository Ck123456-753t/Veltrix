import mongoose, { type Model } from 'mongoose';

import { PlatformAccountModel } from '../core/platform/platform-account.model.js';
import { PlatformSessionModel } from '../core/platform/platform-session.model.js';
import { PlatformAuditLogModel } from '../core/platform/platform-audit.model.js';

import { InstitutionModel } from '../core/institutions/institution.model.js';
import { OrganisationUnitModel } from '../core/organisation/organisation-unit.model.js';
import { CampusModel } from '../core/campuses/campus.model.js';
import { MembershipModel } from '../core/memberships/membership.model.js';
import { InstitutionConfigModel } from '../core/configuration/institution-config.model.js';

import { GovernanceOfficeModel } from '../core/governance/governance-office.model.js';
import { GovernanceAssignmentModel } from '../core/governance/governance-assignment.model.js';
import { GovernanceRecordModel } from '../core/governance/governance-record.model.js';
import { GovernanceCollaborationModel } from '../core/governance/governance-collaboration.model.js';
import { GovernanceReferenceSequenceModel } from '../core/governance/governance-reference-sequence.model.js';

import { AuditLogModel } from '../core/audit/audit-log.model.js';
import { PersonModel } from '../core/identity/person.model.js';

import { CredentialModel } from '../core/authentication/credential.model.js';
import { AuthenticationEventModel } from '../core/authentication/authentication-event.model.js';
import { VerificationTokenModel } from '../core/authentication/verification-token.model.js';
import { VerificationDeliveryModel } from '../core/authentication/verification-delivery.model.js';

import { SessionModel } from '../core/sessions/session.model.js';

import { RestructuringProposalModel } from '../core/organisation-restructuring/restructuring-proposal.model.js';
import { RestructuringHistoryModel } from '../core/organisation-restructuring/restructuring-history.model.js';

import { AcademicDisciplineModel } from '../core/academic/academic-discipline.model.js';
import { AcademicProgrammeModel } from '../core/academic/academic-programme.model.js';
import { AcademicCurriculumModel } from '../core/academic/academic-curriculum.model.js';
import { AcademicCourseModel } from '../core/academic/academic-course.model.js';
import { AcademicCourseVersionModel } from '../core/academic/academic-course-version.model.js';
import { AcademicCurriculumVersionModel } from '../core/academic/academic-curriculum-version.model.js';
import { ProgrammeVersionModel } from '../core/academic/programme-version.model.js';
import { ProgrammeSpecialisationModel } from '../core/academic/programme-specialisation.model.js';
import { ProgrammeRequirementModel } from '../core/academic/programme-requirement.model.js';
import { ProgrammeCoordinatorAssignmentModel } from '../core/academic/programme-coordinator-assignment.model.js';
import { ProgrammeApprovalModel } from '../core/academic/programme-approval.model.js';
import { ProgrammeAccreditationModel } from '../core/academic/programme-accreditation.model.js';
import { ProgrammeReviewModel } from '../core/academic/programme-review.model.js';
import { AcademicProgrammePolicyModel } from '../core/academic/academic-programme-policy.model.js';
import { AcademicRankModel } from '../core/academic/academic-rank.model.js';
import { AcademicStaffAppointmentModel } from '../core/academic/academic-staff-appointment.model.js';
import { AcademicCourseOfferingModel } from '../core/academic/academic-course-offering.model.js';
import { AcademicWorkspaceRecordModel } from '../core/academic/academic-workspace-record.model.js';
import { StudentProfileModel } from '../core/student-services/student-profile.model.js';
import { StudentRegistrationModel } from '../core/student-services/student-registration.model.js';
import { StudentDocumentModel } from '../core/student-services/student-document.model.js';
import { StudentWorkflowModel } from '../core/student-services/student-workflow.model.js';
import { StudentNotificationModel } from '../core/student-services/student-notification.model.js';
import { StudentPreferenceModel } from '../core/student-services/student-preference.model.js';
import { StudentAdministrationRecordModel } from '../core/student-services/student-administration-record.model.js';
import { AccommodationResidenceModel, AccommodationBlockModel, AccommodationRoomModel, AccommodationBedModel, AccommodationApplicationModel, RoomAllocationModel } from '../core/student-services/accommodation.model.js';
import { FacilityCategoryModel, FacilityModel, FacilityAccessPolicyModel, FacilityOperatingScheduleModel, FacilityAnnouncementModel, FacilityRequestModel, FacilityUsageModel } from '../core/student-services/facilities.model.js';
import { HostOrganisationModel, AttachmentOpportunityModel, AttachmentEligibilityModel, AttachmentApplicationModel, AttachmentPlacementModel, AttachmentSupervisorModel, AttachmentLogbookModel, AttachmentProgressModel, AttachmentAssessmentModel } from '../core/student-services/attachment.model.js';
import { GraduationTransitionModel, GraduateProfileModel, AlumniProfileModel, CareerOpportunityModel, GraduateOpportunityApplicationModel, GraduateOutcomeModel } from '../core/student-services/graduate.model.js';

export const VELTRIX_MODELS: Model<any>[] = [
  PlatformAccountModel,
  PlatformSessionModel,
  PlatformAuditLogModel,
  InstitutionModel,
  OrganisationUnitModel,
  CampusModel,
  MembershipModel,
  InstitutionConfigModel,
  GovernanceOfficeModel,
  GovernanceAssignmentModel,
  GovernanceRecordModel,
  GovernanceCollaborationModel,
  GovernanceReferenceSequenceModel,
  AuditLogModel,
  PersonModel,
  CredentialModel,
  AuthenticationEventModel,
  VerificationTokenModel,
  VerificationDeliveryModel,
  SessionModel,
  RestructuringProposalModel,
  RestructuringHistoryModel,
  AcademicDisciplineModel,
  AcademicProgrammeModel,
  AcademicCurriculumModel,
  AcademicCourseModel,
  AcademicCourseVersionModel,
  AcademicCurriculumVersionModel,
  ProgrammeVersionModel,
  ProgrammeSpecialisationModel,
  ProgrammeRequirementModel,
  ProgrammeCoordinatorAssignmentModel,
  ProgrammeApprovalModel,
  ProgrammeAccreditationModel,
  ProgrammeReviewModel,
  AcademicProgrammePolicyModel,
  AcademicRankModel,
  AcademicStaffAppointmentModel,
  AcademicCourseOfferingModel,
  AcademicWorkspaceRecordModel,
  StudentProfileModel,
  StudentRegistrationModel,
  StudentDocumentModel,
  StudentWorkflowModel,
  StudentNotificationModel,
  StudentPreferenceModel,
  StudentAdministrationRecordModel,
  AccommodationResidenceModel,
  AccommodationBlockModel,
  AccommodationRoomModel,
  AccommodationBedModel,
  AccommodationApplicationModel,
  RoomAllocationModel,
  FacilityCategoryModel,
  FacilityModel,
  FacilityAccessPolicyModel,
  FacilityOperatingScheduleModel,
  FacilityAnnouncementModel,
  FacilityRequestModel,
  FacilityUsageModel,
  HostOrganisationModel,
  AttachmentOpportunityModel,
  AttachmentEligibilityModel,
  AttachmentApplicationModel,
  AttachmentPlacementModel,
  AttachmentSupervisorModel,
  AttachmentLogbookModel,
  AttachmentProgressModel,
  AttachmentAssessmentModel,
  GraduationTransitionModel,
  GraduateProfileModel,
  AlumniProfileModel,
  CareerOpportunityModel,
  GraduateOpportunityApplicationModel,
  GraduateOutcomeModel
];

export async function initializeModelRegistry(): Promise<{
  database: string;
  modelCount: number;
  collectionsCreated: number;
  indexesCreated: number;
  models: string[];
}> {
  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('Cannot initialize models before MongoDB connects');
  }

  const database = db.databaseName;
  let collectionsCreated = 0;
  let indexesCreated = 0;

  for (const registeredModel of VELTRIX_MODELS) {
    const collectionName = registeredModel.collection.name;

    const exists = await db
      .listCollections({ name: collectionName }, { nameOnly: true })
      .hasNext();

    if (!exists) {
      await registeredModel.createCollection();
      collectionsCreated++;
    }

    // Create declared indexes without dropping existing indexes.
    await registeredModel.createIndexes();
    indexesCreated++;
  }

  return {
    database,
    modelCount: VELTRIX_MODELS.length,
    collectionsCreated,
    indexesCreated,
    models: VELTRIX_MODELS.map(item => item.modelName)
  };
}
