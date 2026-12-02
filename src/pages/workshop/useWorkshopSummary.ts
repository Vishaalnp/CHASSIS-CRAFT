import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

export interface WorkshopSummaryResponse {
  ok: boolean;
  subRole: 'OWNER' | 'PROJECT_MANAGER' | 'SUPERVISOR' | 'ACCOUNTANT';
  permissions: {
    canSeeSalaries: boolean;
    canSeeFinance: boolean;
    canSeeWorkers: boolean;
    canSeeInventory: boolean;
    canSeeQuotations: boolean;
    canSeeChangeRequests: boolean;
    canSeeTeam: boolean;
    canEditProfile: boolean;
    canManageTeam: boolean;
    canApproveChangeRequests: boolean;
    canManageQuotations: boolean;
    canManageInventory: boolean;
    canUpdateStages: boolean;
    canManagePayments: boolean;
  };
  workshop: {
    _id: string;
    companyName: string;
    district: string;
    gstin: string;
    address: string;
    bayCapacity: number;
    activeBays: number;
    workerStrength: number;
    avgLeadTimeDays: number;
    baseRatePerSqFt: number;
    warrantyMonths: number;
    rating: number;
    verificationStatus: string;
    summary: string;
    specializations?: string[];
  };
  kpis: {
    activeBays: number;
    bayCapacity: number;
    activeProjects: number;
    workerCount: number;
    activeWorkers: number;
    lowStockCount: number;
    inventoryValuationINR: number | null;
    openChangeRequests: number;
    openQuotations: number;
    totalQuotedINR: number | null;
    collectedINR: number | null;
    pendingReceivablesINR: number | null;
    gstOutputINR: number | null;
    monthlyPayrollINR: number | null;
    pendingLiveries: number;
  };
  teamMembers: Array<{
    _id: string;
    fullName: string;
    email: string;
    mobile: string;
    district: string;
    subRole: string;
    assignedProjectIds: string[];
    isVerified: boolean;
  }>;
  projects: Array<any>;
  workers: Array<any>;
  inventory: Array<any>;
  quotations: Array<any>;
  changeRequests: Array<any>;
  payments: Array<any>;
  paintLiveries: Array<any>;
}

export function useWorkshopSummary() {
  return useQuery<WorkshopSummaryResponse>({
    queryKey: ['workshop-summary'],
    queryFn: () => apiFetch<WorkshopSummaryResponse>('/api/v1/workshop/summary'),
  });
}
