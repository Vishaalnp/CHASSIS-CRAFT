import type { Role, SubRole } from '../../shared/permissions';

export type UserRole = Role;
export type { Role, SubRole };

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  district: string;
  accountType: string;
  role: Role;
  subRole: SubRole;
  manufacturerId: string | null;
  avatarUrl?: string;
  emailVerified?: boolean;
  isVerified: boolean;
  isDemo?: boolean;
}

export interface ManufacturerItem {
  _id: string;
  companyName: string;
  slug: string;
  gstin: string;
  district: string;
  address: string;
  coordinates: { lat: number; lng: number };
  specializations: string[];
  vehicleSupport: ('Bus' | 'Lorry')[];
  bayCapacity: number;
  activeBays: number;
  workerStrength: number;
  machineryList: string[];
  avgLeadTimeDays: number;
  rating: number;
  reviewCount: number;
  completedBuilds: number;
  onTimeRatePercent?: number;
  avgResponseHours?: number;
  baseRatePerSqFt: number;
  warrantyMonths: number;
  verificationStatus: string;
  isDemoPartner: boolean;
  isDemo?: boolean;
  portfolioImages: string[];
  summary: string;
}

export interface ChassisPricePoint {
  date: string;
  priceINR: number;
}

export interface ChassisItem {
  _id: string;
  oemBrand: 'Tata' | 'Ashok Leyland' | 'BharatBenz' | 'Eicher' | 'Mahindra';
  modelName: string;
  vehicleType: 'Bus' | 'Lorry';
  gvwKg: number;
  wheelbaseMm: number;
  engineSpec: string;
  fuelType: string;
  emissionNorm: string;
  exShowroomPriceINR: number;
  priceHistory?: ChassisPricePoint[];
  dealerName?: string;
  dealerDistrict?: string;
  compatibleBodies: string[];
  imageUrl: string;
  inStock: boolean;
  isDemo?: boolean;
}

export interface SavedSearchItem {
  _id: string;
  name: string;
  filters: {
    vehicleType: string;
    oemBrand: string;
    fuelType: string;
    maxPriceINR: number;
    minGvwKg: number;
  };
  alertEnabled: boolean;
  lastMatchCount: number;
  isDemo?: boolean;
  createdAt?: string;
}

export interface OwnedChassisItem {
  _id: string;
  chassisNumber: string;
  oemBrand: string;
  modelName: string;
  modelYear: number;
  wheelbaseMm: number;
  rcFileName: string;
  conditionNotes: string;
  status: string;
  isDemo?: boolean;
}

export interface ChassisEnquiryItem {
  _id: string;
  chassisListingId: string;
  oemBrand: string;
  modelName: string;
  district: string;
  dealerName: string;
  quantity: number;
  message: string;
  status: string;
  createdAt?: string;
}

export interface DesignCategoryItem {
  id: string;
  name: string;
  capacity: string;
  baseBodyCostINR: number;
  leadTimeDays: number;
  compliance: string;
  imageUrl: string;
  highlights: string[];
}

export interface NetworkStats {
  verifiedWorkshops: number;
  totalWorkshops: number;
  totalBays: number;
  completedBuilds: number;
  activeProjects: number;
  chassisModels: number;
  districtsCovered: number;
  stagesCount: number;
  featureFlags: Record<string, boolean>;
}

export interface PaintLiveryItem {
  _id: string;
  designCode: string;
  title: string;
  vehicleId: 'sleeper-coach' | 'school-bus' | 'closed-container' | 'mining-tipper' | 'refrigerated';
  vehicleName: string;
  creatorUserId?: string | null;
  creatorName: string;
  creatorEmail?: string;
  creatorRole?: string;
  manufacturerId?: string | null;
  manufacturerName: string;
  projectId?: string | null;
  baseSwatch: {
    id: string;
    label: string;
    primaryHex: string;
    accentHex: string;
  };
  placement: 'full-side' | 'lower-skirt' | 'full-wrap';
  transform: {
    scale: number;
    offsetX: number;
    offsetY: number;
    opacity: number;
    mirrorRightSide: boolean;
    fitMode: 'contain' | 'cover';
  };
  artworkFileName: string;
  artworkPngDataUrl: string;
  preview3DSnapshotDataUrl?: string;
  painterNotes?: string;
  status:
    | 'Submitted to Paint Shop'
    | 'In Review by Painter'
    | 'Approved for Spray Booth'
    | 'Revision Requested';
  assignedPainterName?: string;
  painterFeedback?: string;
  createdAt?: string;
  updatedAt?: string;
  isDemo?: boolean;
}
