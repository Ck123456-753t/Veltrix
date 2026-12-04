export const GOVERNANCE_OFFICE_TYPES = [
  'university_council',
  'university_senate',
  'chancellors_office',
  'vice_chancellors_office',
  'deputy_vice_chancellors_offices',
  'executive_management',
  'corporate_secretariat',
  'committees_and_boards',
  'strategic_planning',
  'risk_and_compliance'
] as const;

export type GovernanceOfficeType = typeof GOVERNANCE_OFFICE_TYPES[number];

export const GOVERNANCE_OFFICE_PERMISSIONS = [
  'office.read',
  'office.create',
  'office.manage_members',
  'office.update',
  'office.approve',
  'office.manage',
  'office.admin',
  'office.delegate',
  'office.collaborate'
] as const;

export type GovernanceOfficePermission =
  typeof GOVERNANCE_OFFICE_PERMISSIONS[number];

export const GOVERNANCE_OFFICE_LABELS: Record<GovernanceOfficeType, string> = {
  university_council: 'University Council',
  university_senate: 'University Senate',
  chancellors_office: "Chancellor's Office",
  vice_chancellors_office: "Vice-Chancellor's Office",
  deputy_vice_chancellors_offices: "Deputy Vice-Chancellors' Offices",
  executive_management: 'Executive Management',
  corporate_secretariat: 'Corporate Secretariat',
  committees_and_boards: 'Committees and Boards',
  strategic_planning: 'Strategic Planning',
  risk_and_compliance: 'Risk and Compliance'
};