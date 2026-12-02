import { describe, expect, it } from 'vitest';
import {
  canAccessResource,
  hasPermission,
  PolicySubject,
} from '../shared/permissions.ts';

describe('Central Permission Matrix (shared/permissions.ts)', () => {
  const customerA: PolicySubject = {
    id: 'cust-a',
    role: 'CUSTOMER',
    subRole: 'FLEET_OPERATOR',
  };
  const customerB: PolicySubject = {
    id: 'cust-b',
    role: 'CUSTOMER',
    subRole: 'INDIVIDUAL',
  };

  const mfgAOwner: PolicySubject = {
    id: 'user-mfg-a-owner',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: 'mfg-karur',
  };
  const mfgAPM: PolicySubject = {
    id: 'user-mfg-a-pm',
    role: 'MANUFACTURER',
    subRole: 'PROJECT_MANAGER',
    manufacturerId: 'mfg-karur',
  };
  const mfgASupervisor: PolicySubject = {
    id: 'user-mfg-a-sup',
    role: 'MANUFACTURER',
    subRole: 'SUPERVISOR',
    manufacturerId: 'mfg-karur',
  };
  const mfgAAccountant: PolicySubject = {
    id: 'user-mfg-a-acc',
    role: 'MANUFACTURER',
    subRole: 'ACCOUNTANT',
    manufacturerId: 'mfg-karur',
  };

  const superAdmin: PolicySubject = { id: 'adm-1', role: 'ADMIN', subRole: 'SUPER_ADMIN' };
  const verifier: PolicySubject = { id: 'adm-2', role: 'ADMIN', subRole: 'VERIFIER' };
  const support: PolicySubject = { id: 'adm-3', role: 'ADMIN', subRole: 'SUPPORT' };
  const contentEditor: PolicySubject = { id: 'adm-4', role: 'ADMIN', subRole: 'CONTENT_EDITOR' };

  it('prevents Customer A from reading Customer B project', () => {
    expect(
      canAccessResource(customerA, 'projects', 'read', { customerId: customerA.id })
    ).toBe(true);
    expect(
      canAccessResource(customerA, 'projects', 'read', { customerId: customerB.id })
    ).toBe(false);
  });

  it('prevents Manufacturer A from reading Manufacturer B workers, stock, or quotes', () => {
    expect(
      canAccessResource(mfgAOwner, 'workers', 'read', { manufacturerId: 'mfg-namakkal' })
    ).toBe(false);
    expect(
      canAccessResource(mfgAOwner, 'inventory', 'read', { manufacturerId: 'mfg-namakkal' })
    ).toBe(false);
    expect(
      canAccessResource(mfgAOwner, 'quotations', 'read', { manufacturerId: 'mfg-namakkal' })
    ).toBe(false);

    // Same manufacturer succeeds
    expect(
      canAccessResource(mfgAOwner, 'workers', 'read', { manufacturerId: 'mfg-karur' })
    ).toBe(true);
  });

  it('blocks SUPPORT admin sub-role from reading or updating finance', () => {
    expect(hasPermission(support, 'disputes', 'read')).toBe(true);
    expect(hasPermission(support, 'finance', 'read')).toBe(false);
    expect(hasPermission(support, 'payments', 'read')).toBe(false);
  });

  it('restricts worker_salaries visibility strictly to Manufacturer OWNER (not PM, Supervisor, or Accountant)', () => {
    expect(hasPermission(mfgAOwner, 'worker_salaries', 'read')).toBe(true);
    expect(hasPermission(mfgAPM, 'worker_salaries', 'read')).toBe(false);
    expect(hasPermission(mfgASupervisor, 'worker_salaries', 'read')).toBe(false);
    expect(hasPermission(mfgAAccountant, 'worker_salaries', 'read')).toBe(false);
  });

  it('allows only SUPER_ADMIN to modify feature_flags', () => {
    expect(hasPermission(superAdmin, 'feature_flags', 'update')).toBe(true);
    expect(hasPermission(verifier, 'feature_flags', 'update')).toBe(false);
    expect(hasPermission(support, 'feature_flags', 'update')).toBe(false);
    expect(hasPermission(contentEditor, 'feature_flags', 'update')).toBe(false);
    expect(hasPermission(mfgAOwner, 'feature_flags', 'update')).toBe(false);
    expect(hasPermission(customerA, 'feature_flags', 'update')).toBe(false);
  });

  it('prevents CONTENT_EDITOR from accessing user records and restricts SUPERVISOR to assigned projects', () => {
    expect(hasPermission(contentEditor, 'users', 'read')).toBe(false);
    expect(hasPermission(contentEditor, 'cms', 'update')).toBe(true);

    expect(
      canAccessResource(mfgASupervisor, 'projects', 'update', {
        manufacturerId: 'mfg-karur',
        resourceId: 'proj-1',
        assignedProjectIds: ['proj-1'],
      })
    ).toBe(true);
    expect(
      canAccessResource(mfgASupervisor, 'projects', 'update', {
        manufacturerId: 'mfg-karur',
        resourceId: 'proj-999',
        assignedProjectIds: ['proj-1'],
      })
    ).toBe(false);
  });
});
