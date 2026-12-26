export const LOAN_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'borrowed',
  'returned',
  'cancelled',
];

export const ACTIVE_LOAN_STATUSES = ['approved', 'borrowed'];

export const ITEM_CATEGORIES = [
  'textbook',
  'electronics',
  'tools',
  'lab',
  'camera',
  'other',
];

export const ITEM_CONDITIONS = ['new', 'good', 'fair', 'worn'];

export const USER_ROLES = [
  'student',
  'moderator',
  'institution_admin',
  'platform_admin',
];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'];

export const DEFAULT_PICKUP_DEADLINE_DAYS = 3;

/** Valid transitions: from -> Set of to states */
export const LOAN_TRANSITIONS = {
  requested: new Set(['approved', 'rejected', 'cancelled']),
  approved: new Set(['borrowed', 'cancelled']),
  borrowed: new Set(['returned']),
  rejected: new Set(),
  returned: new Set(),
  cancelled: new Set(),
};