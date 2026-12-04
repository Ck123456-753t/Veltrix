export const PROGRAMME_STATUSES = [
  'draft', 'proposed', 'under_review', 'pending_approval', 'approved',
  'active', 'suspended', 'rejected', 'retired'
] as const;
export type ProgrammeStatus = typeof PROGRAMME_STATUSES[number];

export const PROGRAMME_TYPES = [
  'undergraduate', 'postgraduate_diploma', 'masters', 'doctoral',
  'professional', 'certificate', 'diploma', 'foundation', 'bridging',
  'short_course', 'executive_education', 'continuing_education', 'online',
  'distance_learning', 'joint', 'collaborative', 'exchange', 'dual_award',
  'research', 'competency_based', 'other'
] as const;

export const STUDY_MODES = [
  'full_time', 'part_time', 'evening', 'weekend', 'online', 'distance',
  'blended', 'block', 'intensive', 'work_based', 'research', 'flexible'
] as const;

export const PROGRAMME_TRANSITIONS: Readonly<Record<ProgrammeStatus, readonly ProgrammeStatus[]>> = {
  draft: ['proposed', 'retired'],
  proposed: ['under_review', 'draft', 'rejected', 'retired'],
  under_review: ['pending_approval', 'proposed', 'rejected', 'retired'],
  pending_approval: [],
  approved: ['active', 'suspended', 'under_review', 'retired'],
  active: ['suspended', 'under_review', 'pending_approval', 'retired'],
  suspended: ['active', 'under_review', 'pending_approval', 'retired'],
  rejected: ['draft', 'proposed', 'retired'],
  retired: []
};

export const DEFAULT_PROGRAMME_TRANSITION_POLICY = Object.entries(PROGRAMME_TRANSITIONS)
  .flatMap(([from, targets]) => targets.map(to => ({ from, to, enabled: true })));