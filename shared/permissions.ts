export type Role = 'CUSTOMER' | 'MANUFACTURER' | 'ADMIN';

export type CustomerSubRole = 'INDIVIDUAL' | 'FLEET_OPERATOR' | 'SCHOOL_INSTITUTION';
export type ManufacturerSubRole = 'OWNER' | 'PROJECT_MANAGER' | 'SUPERVISOR' | 'ACCOUNTANT';
export type AdminSubRole = 'SUPER_ADMIN' | 'VERIFIER' | 'SUPPORT' | 'CONTENT_EDITOR';

export type SubRole = CustomerSubRole | ManufacturerSubRole | AdminSubRole;

export type Action = 'create' | 'read' | 'update' | 'delete' | 'approve';

export type Resource =
  | 'projects'
  | 'customizations'
  | 'budgets'
  | 'rfqs'
  | 'quotations'
  | 'change_requests'
  | 'payments'
  | 'finance'
  | 'workers'
  | 'worker_salaries'
  | 'attendance'
  | 'qa_checklists'
  | 'inventory'
  | 'workshop_profile'
  | 'kyc_queue'
  | 'users'
  | 'moderation'
  | 'disputes'
  | 'master_data'
  | 'cms'
  | 'feature_flags'
  | 'audit_logs'
  | 'reports'
  | 'saved_searches'
  | 'owned_chassis'
  | 'chassis_enquiries'
  | 'notifications'
  | 'messages';

export interface PolicySubject {
  id: string;
  role: Role;
  subRole: SubRole;
  manufacturerId?: string | null;
}

export interface PolicyResourceContext {
  ownerUserId?: string | null;
  customerId?: string | null;
  manufacturerId?: string | null;
  assignedProjectIds?: string[];
  resourceId?: string;
}

type PolicyMap = Record<SubRole, Partial<Record<Resource, Action[]>>>;

const CUSTOMER_BASE_POLICY: Partial<Record<Resource, Action[]>> = {
  projects: ['create', 'read', 'update', 'approve'],
  customizations: ['create', 'read', 'update'],
  budgets: ['create', 'read', 'update', 'delete'],
  rfqs: ['create', 'read', 'update'],
  quotations: ['read', 'approve'],
  change_requests: ['create', 'read', 'approve'],
  payments: ['create', 'read'],
  qa_checklists: ['read', 'approve'],
  saved_searches: ['create', 'read', 'delete'],
  owned_chassis: ['create', 'read', 'update', 'delete'],
  chassis_enquiries: ['create', 'read'],
  notifications: ['read', 'update'],
  messages: ['create', 'read', 'update'],
  disputes: ['create', 'read'],
};

export const PERMISSION_MATRIX: PolicyMap = {
  // CUSTOMER Sub-Roles
  INDIVIDUAL: CUSTOMER_BASE_POLICY,
  FLEET_OPERATOR: CUSTOMER_BASE_POLICY,
  SCHOOL_INSTITUTION: CUSTOMER_BASE_POLICY,

  // MANUFACTURER Sub-Roles
  OWNER: {
    workshop_profile: ['create', 'read', 'update'],
    rfqs: ['read', 'update'],
    quotations: ['create', 'read', 'update', 'delete'],
    projects: ['create', 'read', 'update', 'approve'],
    change_requests: ['create', 'read', 'approve'],
    workers: ['create', 'read', 'update', 'delete'],
    worker_salaries: ['create', 'read', 'update'], // OWNER ONLY
    attendance: ['create', 'read', 'update'],
    qa_checklists: ['create', 'read', 'update', 'approve'],
    inventory: ['create', 'read', 'update', 'delete'],
    finance: ['read', 'update'],
    payments: ['create', 'read', 'update'],
    notifications: ['read', 'update'],
    messages: ['create', 'read', 'update'],
    disputes: ['read', 'update'],
    reports: ['read'],
  },
  PROJECT_MANAGER: {
    workshop_profile: ['read'],
    rfqs: ['read', 'update'],
    quotations: ['create', 'read', 'update'],
    projects: ['create', 'read', 'update'],
    change_requests: ['create', 'read'],
    workers: ['read', 'update'], // No worker_salaries!
    attendance: ['create', 'read', 'update'],
    qa_checklists: ['create', 'read', 'update'],
    inventory: ['read', 'update'],
    notifications: ['read', 'update'],
    messages: ['create', 'read', 'update'],
  },
  SUPERVISOR: {
    projects: ['read', 'update'], // Assigned projects only
    attendance: ['create', 'read', 'update'],
    qa_checklists: ['create', 'read', 'update'],
    inventory: ['read'],
    notifications: ['read', 'update'],
    messages: ['create', 'read'],
  },
  ACCOUNTANT: {
    finance: ['read', 'update'],
    payments: ['create', 'read', 'update'],
    quotations: ['read'],
    reports: ['read'],
    notifications: ['read', 'update'],
  },

  // ADMIN Sub-Roles
  SUPER_ADMIN: {
    projects: ['read', 'update', 'delete', 'approve'],
    customizations: ['read'],
    budgets: ['read'],
    rfqs: ['read'],
    quotations: ['read'],
    change_requests: ['read'],
    payments: ['read', 'update'],
    finance: ['read', 'update'],
    workers: ['read'],
    worker_salaries: ['read'],
    inventory: ['read'],
    workshop_profile: ['read', 'update', 'approve'],
    kyc_queue: ['read', 'update', 'approve'],
    users: ['create', 'read', 'update', 'delete'],
    moderation: ['read', 'update', 'delete', 'approve'],
    disputes: ['create', 'read', 'update', 'approve'],
    master_data: ['create', 'read', 'update', 'delete'],
    cms: ['create', 'read', 'update', 'delete', 'approve'],
    feature_flags: ['create', 'read', 'update', 'delete'], // SUPER_ADMIN ONLY
    audit_logs: ['read'],
    reports: ['read'],
    notifications: ['read', 'update'],
    messages: ['read'],
  },
  VERIFIER: {
    workshop_profile: ['read', 'approve'],
    kyc_queue: ['read', 'update', 'approve'],
    users: ['read'],
    audit_logs: ['read'],
    notifications: ['read', 'update'],
  },
  SUPPORT: {
    users: ['read', 'update'],
    moderation: ['read', 'update', 'approve'],
    disputes: ['create', 'read', 'update', 'approve'],
    projects: ['read'],
    messages: ['read'],
    notifications: ['read', 'update'],
    // Explicitly NO finance, NO payments, NO feature_flags
  },
  CONTENT_EDITOR: {
    cms: ['create', 'read', 'update', 'delete', 'approve'],
    master_data: ['read'],
    notifications: ['read', 'update'],
    // Explicitly NO users, NO finance, NO feature_flags
  },
};

export function normalizeRole(role: string): Role {
  const upper = role.toUpperCase();
  if (upper === 'CUSTOMER' || upper === 'MANUFACTURER' || upper === 'ADMIN') {
    return upper;
  }
  return 'CUSTOMER';
}

export function defaultSubRoleForRole(role: Role): SubRole {
  if (role === 'MANUFACTURER') return 'OWNER';
  if (role === 'ADMIN') return 'SUPER_ADMIN';
  return 'FLEET_OPERATOR';
}

export function hasPermission(
  subject: Pick<PolicySubject, 'role' | 'subRole'>,
  resource: Resource,
  action: Action
): boolean {
  const rolePolicy = PERMISSION_MATRIX[subject.subRole];
  if (!rolePolicy) return false;
  const allowedActions = rolePolicy[resource];
  if (!allowedActions) return false;
  return allowedActions.includes(action);
}

export function canAccessResource(
  subject: PolicySubject,
  resource: Resource,
  action: Action,
  context?: PolicyResourceContext
): boolean {
  if (!hasPermission(subject, resource, action)) {
    return false;
  }

  // Admins operating within their allowed matrix resources are cross-tenant
  if (subject.role === 'ADMIN') {
    return true;
  }

  // Global/list or self-creation endpoints without a target resource context
  if (!context) {
    return true;
  }

  // Customer isolation: Customer A cannot read/modify Customer B's resources
  if (subject.role === 'CUSTOMER') {
    const owner = context.customerId ?? context.ownerUserId;
    if (owner && String(owner) !== String(subject.id)) {
      return false;
    }
    return true;
  }

  // Manufacturer multi-tenant isolation: Manufacturer A cannot access Manufacturer B's tenant data
  if (subject.role === 'MANUFACTURER') {
    if (!subject.manufacturerId) return false;
    if (context.manufacturerId && String(context.manufacturerId) !== String(subject.manufacturerId)) {
      return false;
    }
    // Supervisor assignment constraint when checking a specific project
    if (
      subject.subRole === 'SUPERVISOR' &&
      resource === 'projects' &&
      context.resourceId &&
      Array.isArray(context.assignedProjectIds)
    ) {
      return context.assignedProjectIds.map(String).includes(String(context.resourceId));
    }
    return true;
  }

  return false;
}
