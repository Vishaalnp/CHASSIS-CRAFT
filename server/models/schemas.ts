import mongoose, { Schema, Types } from 'mongoose';

// 1. User Schema (with Role + Sub-Role + Email OTP + Consent)
const UserSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    district: { type: String, required: true, index: true },
    accountType: {
      type: String,
      enum: ['Individual', 'Fleet Operator', 'School/Institution', 'School-Institution', 'Workshop', 'Platform Admin'],
      default: 'Individual',
    },
    role: {
      type: String,
      enum: ['CUSTOMER', 'MANUFACTURER', 'ADMIN', 'customer', 'manufacturer', 'admin'],
      required: true,
      default: 'CUSTOMER',
      index: true,
    },
    subRole: {
      type: String,
      enum: [
        'INDIVIDUAL',
        'FLEET_OPERATOR',
        'SCHOOL_INSTITUTION',
        'OWNER',
        'PROJECT_MANAGER',
        'SUPERVISOR',
        'ACCOUNTANT',
        'SUPER_ADMIN',
        'VERIFIER',
        'SUPPORT',
        'CONTENT_EDITOR',
      ],
      default: 'INDIVIDUAL',
      index: true,
    },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', default: null },
    assignedProjectIds: [{ type: Schema.Types.ObjectId, ref: 'VehicleProject' }],
    shortlistedManufacturerIds: [{ type: Schema.Types.ObjectId, ref: 'Manufacturer' }],
    avatarUrl: { type: String, default: '' },
    consentAccepted: { type: Boolean, default: true },
    consentAt: { type: Date, default: Date.now },
    emailVerified: { type: Boolean, default: false },
    otpCode: { type: String, default: null },
    otpExpiresAt: { type: Date, default: null },
    refreshTokens: [{ type: String }],
    isVerified: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
UserSchema.index({ role: 1, subRole: 1, district: 1, isDeleted: 1 });
UserSchema.index({ email: 1, isDeleted: 1 });

// 2. Manufacturer Schema
const ManufacturerSchema = new Schema(
  {
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    gstin: { type: String, required: true, uppercase: true, trim: true },
    district: { type: String, required: true, index: true },
    address: { type: String, required: true },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    specializations: [{ type: String }],
    vehicleSupport: [{ type: String, enum: ['Bus', 'Lorry'] }],
    bayCapacity: { type: Number, required: true, min: 1 },
    activeBays: { type: Number, default: 0 },
    workerStrength: { type: Number, required: true, min: 1 },
    machineryList: [{ type: String }],
    avgLeadTimeDays: { type: Number, required: true, min: 7 },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    completedBuilds: { type: Number, default: 0 },
    onTimeRatePercent: { type: Number, default: 94 },
    avgResponseHours: { type: Number, default: 4 },
    baseRatePerSqFt: { type: Number, default: 1850 },
    warrantyMonths: { type: Number, default: 24 },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'INFO_REQUESTED', 'Pending Verification', 'Verified', 'Suspended', 'Rejected'],
      default: 'UNVERIFIED',
      index: true,
    },
    isDemoPartner: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    portfolioImages: [{ type: String }],
    summary: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
ManufacturerSchema.index({ district: 1, verificationStatus: 1, isDeleted: 1 });
ManufacturerSchema.index({ rating: -1, avgLeadTimeDays: 1 });

// 3. ChassisListing Schema (with Price History & Dealer details)
const ChassisListingSchema = new Schema(
  {
    oemBrand: {
      type: String,
      enum: ['Tata', 'Ashok Leyland', 'BharatBenz', 'Eicher', 'Mahindra'],
      required: true,
      index: true,
    },
    modelName: { type: String, required: true, trim: true },
    vehicleType: { type: String, enum: ['Bus', 'Lorry'], required: true, index: true },
    gvwKg: { type: Number, required: true },
    wheelbaseMm: { type: Number, required: true },
    engineSpec: { type: String, required: true },
    fuelType: { type: String, enum: ['Diesel', 'CNG', 'Electric', 'LNG'], default: 'Diesel' },
    emissionNorm: { type: String, default: 'BS-VI Phase 2' },
    exShowroomPriceINR: { type: Number, required: true },
    priceHistory: [
      {
        date: { type: String, required: true },
        priceINR: { type: Number, required: true },
      },
    ],
    dealerName: { type: String, default: 'VST Motors Tamil Nadu' },
    dealerDistrict: { type: String, default: 'Coimbatore' },
    compatibleBodies: [{ type: String }],
    imageUrl: { type: String, required: true },
    inStock: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
ChassisListingSchema.index({ vehicleType: 1, oemBrand: 1, gvwKg: 1, isDeleted: 1 });

// 4. VehicleProject Schema
const StagePhotoEntrySchema = new Schema(
  {
    id: { type: String, required: true },
    url: { type: String, required: true },
    caption: { type: String, default: '' },
    uploadedBy: { type: String, default: '' },
    uploadedByRole: { type: String, default: '' },
    uploadedAt: { type: String, default: () => new Date().toISOString() },
  },
  { _id: false }
);

const StageLogSchema = new Schema(
  {
    stageNumber: { type: Number, required: true, min: 1, max: 14 },
    stageName: { type: String, required: true },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Awaiting Customer Approval', 'QA Passed', 'Completed', 'Delayed'],
      default: 'Pending',
    },
    plannedDate: { type: Date },
    actualDate: { type: Date, default: null },
    delayReason: { type: String, default: '' },
    workNote: { type: String, default: '' },
    proofPhotos: [{ type: String }],
    photoEntries: [StagePhotoEntrySchema],
    qaChecklist: [
      {
        label: { type: String, required: true },
        passed: { type: Boolean, default: false },
      },
    ],
    assignedLead: { type: String, default: '' },
  },
  { _id: false }
);

const VehicleProjectSchema = new Schema(
  {
    projectCode: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', default: null, index: true },
    chassisListingId: { type: Schema.Types.ObjectId, ref: 'ChassisListing', default: null },
    byocDetails: {
      isByoc: { type: Boolean, default: false },
      vinOrChassisNo: { type: String, default: '' },
      rcDocumentUrl: { type: String, default: '' },
      oemBrand: { type: String, default: '' },
      modelYear: { type: Number, default: null },
    },
    vehicleType: { type: String, enum: ['Bus', 'Lorry'], required: true },
    bodyCategory: { type: String, required: true },
    title: { type: String, required: true },
    status: {
      type: String,
      enum: ['Draft', 'Quoting', 'Confirmed', 'In Production', 'Delivered', 'Disputed'],
      default: 'Draft',
      index: true,
    },
    currentStage: { type: Number, default: 1, min: 1, max: 14 },
    overallProgressPercent: { type: Number, default: 0, min: 0, max: 100 },
    pendingApprovalStage: { type: Number, default: null },
    nextMilestoneDueLabel: { type: String, default: '' },
    nextMilestoneDueAmountINR: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    isLocked: { type: Boolean, default: false },
    stages: [StageLogSchema],
    totalQuotedINR: { type: Number, default: 0 },
    totalPaidINR: { type: Number, default: 0 },
    estimatedDeliveryDate: { type: Date, default: null },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
VehicleProjectSchema.index({ customerId: 1, status: 1, isDeleted: 1 });
VehicleProjectSchema.index({ manufacturerId: 1, status: 1, isDeleted: 1 });

// 5. Customization Schema
const CustomizationSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    versionName: { type: String, default: 'v1.0 Base Spec' },
    vehicleType: { type: String, enum: ['Bus', 'Lorry'], required: true },
    bodyCategory: { type: String, required: true },
    zones: {
      exterior: { type: Schema.Types.Mixed, default: {} },
      interior: { type: Schema.Types.Mixed, default: {} },
      functional: { type: Schema.Types.Mixed, default: {} },
      specialRequests: { type: Schema.Types.Mixed, default: {} },
    },
    totalDeltaINR: { type: Number, default: 0 },
    model3DAssetUrl: { type: String, default: null },
    isLocked: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
CustomizationSchema.index({ projectId: 1, isDeleted: 1 });

// 6. BudgetEstimate Schema
const BudgetEstimateSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    scenarioName: { type: String, enum: ['Standard', 'Premium', 'Custom'], default: 'Standard' },
    maxBudgetCeilingINR: { type: Number, default: 1800000 },
    taxRate: { type: Number, default: 0.18 },
    contingencyPercent: { type: Number, default: 5 },
    items: [{ type: Schema.Types.Mixed }],
    subtotalINR: { type: Number, required: true },
    gstINR: { type: Number, required: true },
    contingencyINR: { type: Number, required: true },
    grandTotalINR: { type: Number, required: true },
    priceSource: {
      type: String,
      enum: ['ESTIMATE', 'Estimated', 'Manufacturer Quoted'],
      default: 'ESTIMATE',
    },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
BudgetEstimateSchema.index({ userId: 1, projectId: 1, isDeleted: 1 });

// 7. Quotation Schema
const QuotationSchema = new Schema(
  {
    quoteCode: { type: String, required: true, unique: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', required: true, index: true },
    version: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['Sent', 'Under Negotiation', 'Accepted', 'Rejected', 'Declined', 'Superseded'],
      default: 'Sent',
      index: true,
    },
    lineItems: [{ type: Schema.Types.Mixed }],
    excludedItems: [{ type: String }],
    steelGrade: { type: String, default: 'Tata YST-240 CRCA' },
    steelGauge: { type: String, default: '16 SWG Tubular / 18 SWG Skin' },
    warrantyMonths: { type: Number, default: 24 },
    deliveryDays: { type: Number, required: true },
    paymentMilestones: [{ type: Schema.Types.Mixed }],
    subtotalINR: { type: Number, required: true },
    gstINR: { type: Number, required: true },
    totalINR: { type: Number, required: true },
    negotiationNotes: [{ type: Schema.Types.Mixed }],
    validUntil: { type: Date, required: true },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
QuotationSchema.index({ projectId: 1, manufacturerId: 1, version: -1, isDeleted: 1 });

// 8. ChangeRequest Schema
const ChangeRequestSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', required: true, index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    zoneAffected: { type: String, enum: ['Exterior', 'Interior', 'Functional', 'Schedule'], required: true },
    costDeltaINR: { type: Number, required: true },
    deliveryDeltaDays: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
ChangeRequestSchema.index({ projectId: 1, status: 1, isDeleted: 1 });

// 9. Payment Schema
const PaymentSchema = new Schema(
  {
    receiptCode: { type: String, required: true, unique: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', required: true, index: true },
    milestoneName: { type: String, required: true },
    stageNumber: { type: Number, required: true },
    amountINR: { type: Number, required: true },
    gateway: { type: String, enum: ['razorpay', 'neft_escrow'], default: 'razorpay' },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    status: { type: String, enum: ['Pending', 'Captured', 'Escrow Released', 'Refunded', 'Failed'], default: 'Pending', index: true },
    paidAt: { type: Date, default: null },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
PaymentSchema.index({ projectId: 1, status: 1, isDeleted: 1 });

// 10. Worker Schema
const WorkerSchema = new Schema(
  {
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    department: {
      type: String,
      enum: ['Welding', 'Fabrication', 'Painting', 'Electrical', 'Interior', 'QA'],
      required: true,
      index: true,
    },
    skillGrade: { type: String, enum: ['Master', 'Senior', 'Technician', 'Apprentice'], default: 'Senior' },
    dailyWageINR: { type: Number, required: true },
    monthlySalaryINR: { type: Number, required: true },
    attendanceDays: { type: Number, default: 24 },
    assignedProjectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null },
    status: { type: String, enum: ['Active', 'On Leave', 'Inactive'], default: 'Active' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
WorkerSchema.index({ manufacturerId: 1, department: 1, isDeleted: 1 });

// 11. Inventory Schema
const InventorySchema = new Schema(
  {
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', required: true, index: true },
    sku: { type: String, required: true },
    itemName: { type: String, required: true },
    category: {
      type: String,
      enum: ['MS/GI Sheets', 'Tubular Steel', 'Seats', 'Paint', 'Wiring Harnesses', 'Glass & FRP'],
      required: true,
    },
    unit: { type: String, required: true },
    stockQty: { type: Number, required: true, min: 0 },
    reorderLevel: { type: Number, required: true, min: 0 },
    unitCostINR: { type: Number, required: true, min: 0 },
    allocatedProjects: [{ type: Schema.Types.Mixed }],
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
InventorySchema.index({ manufacturerId: 1, sku: 1 }, { unique: true });

// 12. FeatureFlag Schema
const FeatureFlagSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, uppercase: true },
    label: { type: String, required: true },
    description: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    rolloutPercent: { type: Number, default: 100 },
    targetRoles: [{ type: String }],
    usageCount: { type: Number, default: 0 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 13. AdminLog Schema
const AdminLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetCollection: { type: String, required: true },
    targetId: { type: String, required: true },
    summary: { type: String, required: true },
    beforeState: { type: Schema.Types.Mixed, default: null },
    afterState: { type: Schema.Types.Mixed, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    ipAddress: { type: String, default: '127.0.0.1' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 14. Notification Schema (Persistence-first real-time queue)
const NotificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    link: { type: String, default: '/dashboard/customer' },
    read: { type: Boolean, default: false, index: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

// 15. SavedSearch Schema (Chassis Price-Drop & New Listing Alerts)
const SavedSearchSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    filters: {
      vehicleType: { type: String, default: 'All' },
      oemBrand: { type: String, default: 'All' },
      fuelType: { type: String, default: 'All' },
      maxPriceINR: { type: Number, default: 5500000 },
      minGvwKg: { type: Number, default: 0 },
    },
    alertEnabled: { type: Boolean, default: true },
    lastMatchCount: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
SavedSearchSchema.index({ userId: 1, alertEnabled: 1, isDeleted: 1 });

// 16. ChassisEnquiry Schema (Dealer Enquiries)
const ChassisEnquirySchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    chassisListingId: { type: Schema.Types.ObjectId, ref: 'ChassisListing', required: true },
    oemBrand: { type: String, required: true },
    modelName: { type: String, required: true },
    district: { type: String, required: true },
    dealerName: { type: String, required: true },
    quantity: { type: Number, default: 1 },
    message: { type: String, required: true },
    status: { type: String, enum: ['Sent', 'Dealer Responded', 'Closed'], default: 'Sent' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 17. OwnedChassis Schema (BYOC Registered Assets)
const OwnedChassisSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    chassisNumber: { type: String, required: true, uppercase: true, trim: true },
    oemBrand: { type: String, required: true },
    modelName: { type: String, required: true },
    modelYear: { type: Number, required: true },
    wheelbaseMm: { type: Number, default: 6200 },
    rcFileName: { type: String, default: '' },
    rcDataUrl: { type: String, default: '' },
    conditionNotes: { type: String, default: '' },
    status: { type: String, enum: ['Ready for Fabrication', 'In Build', 'Archived'], default: 'Ready for Fabrication' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
OwnedChassisSchema.index({ customerId: 1, chassisNumber: 1, isDeleted: 1 });

// 18. ActivityLog Schema (Project & User Timeline)
const ActivityLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null, index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    summary: { type: String, required: true },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 19. Message Schema (Unread counts & threaded chat)
const MessageSchema = new Schema(
  {
    threadId: { type: String, required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, required: true },
    body: { type: String, required: true },
    readBy: [{ type: String }],
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 20. CmsConfig Schema (Draft/Preview/Publish homepage & master content)
const CmsConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    status: { type: String, enum: ['Draft', 'Published'], default: 'Published' },
    heroHeadline: { type: String, required: true },
    heroSubtext: { type: String, required: true },
    bannerText: { type: String, default: '' },
    sectionVisibility: { type: Schema.Types.Mixed, default: {} },
    featuredManufacturerIds: [{ type: String }],
    vehicleCategories: [{ type: Schema.Types.Mixed }],
    faqs: [{ type: Schema.Types.Mixed }],
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 21. Review Schema (Verified-purchase & flagged demo testimonials)
const ReviewSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', default: null },
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    organization: { type: String, required: true },
    district: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    quote: { type: String, required: true },
    verifiedPurchase: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 22. NewsletterSubscriber Schema (DPDP Consent gated)
const NewsletterSubscriberSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    consentAccepted: { type: Boolean, required: true },
    consentAt: { type: Date, default: Date.now },
    source: { type: String, default: 'footer' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 23. AnalyticsEvent Schema (Consent-gated privacy-respecting telemetry)
const AnalyticsEventSchema = new Schema(
  {
    eventName: { type: String, required: true, index: true },
    path: { type: String, default: '/' },
    label: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
    consentGranted: { type: Boolean, required: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);

// 24. PaintLivery Schema (User-uploaded PNG designs applied in 3D Studio for Workshop Painters)
const PaintLiverySchema = new Schema(
  {
    designCode: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    vehicleId: {
      type: String,
      enum: ['sleeper-coach', 'school-bus', 'closed-container', 'mining-tipper', 'refrigerated'],
      required: true,
      index: true,
    },
    vehicleName: { type: String, required: true },
    creatorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    creatorName: { type: String, required: true, trim: true },
    creatorEmail: { type: String, default: '' },
    creatorRole: { type: String, default: 'CUSTOMER' },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer', default: null, index: true },
    manufacturerName: { type: String, default: 'All Verified Tamil Nadu Paint Shops' },
    projectId: { type: Schema.Types.ObjectId, ref: 'VehicleProject', default: null },
    baseSwatch: {
      id: { type: String, required: true },
      label: { type: String, required: true },
      primaryHex: { type: String, required: true },
      accentHex: { type: String, required: true },
    },
    placement: {
      type: String,
      enum: ['full-side', 'lower-skirt', 'full-wrap'],
      default: 'full-side',
    },
    transform: {
      scale: { type: Number, default: 1 },
      offsetX: { type: Number, default: 0 },
      offsetY: { type: Number, default: 0 },
      opacity: { type: Number, default: 1 },
      mirrorRightSide: { type: Boolean, default: true },
      fitMode: { type: String, enum: ['contain', 'cover'], default: 'contain' },
    },
    artworkFileName: { type: String, required: true },
    artworkPngDataUrl: { type: String, required: true },
    preview3DSnapshotDataUrl: { type: String, default: '' },
    painterNotes: { type: String, default: '', maxlength: 1000 },
    status: {
      type: String,
      enum: [
        'Submitted to Paint Shop',
        'In Review by Painter',
        'Approved for Spray Booth',
        'Revision Requested',
      ],
      default: 'Submitted to Paint Shop',
      index: true,
    },
    assignedPainterName: { type: String, default: 'S. Muthukumar (Senior Painter)' },
    painterFeedback: { type: String, default: '', maxlength: 600 },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, strict: true }
);
PaintLiverySchema.index({ manufacturerId: 1, status: 1, createdAt: -1 });

export const MongooseModels = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Manufacturer: mongoose.models.Manufacturer || mongoose.model('Manufacturer', ManufacturerSchema),
  ChassisListing: mongoose.models.ChassisListing || mongoose.model('ChassisListing', ChassisListingSchema),
  VehicleProject: mongoose.models.VehicleProject || mongoose.model('VehicleProject', VehicleProjectSchema),
  Customization: mongoose.models.Customization || mongoose.model('Customization', CustomizationSchema),
  BudgetEstimate: mongoose.models.BudgetEstimate || mongoose.model('BudgetEstimate', BudgetEstimateSchema),
  Quotation: mongoose.models.Quotation || mongoose.model('Quotation', QuotationSchema),
  ChangeRequest: mongoose.models.ChangeRequest || mongoose.model('ChangeRequest', ChangeRequestSchema),
  Payment: mongoose.models.Payment || mongoose.model('Payment', PaymentSchema),
  Worker: mongoose.models.Worker || mongoose.model('Worker', WorkerSchema),
  Inventory: mongoose.models.Inventory || mongoose.model('Inventory', InventorySchema),
  FeatureFlag: mongoose.models.FeatureFlag || mongoose.model('FeatureFlag', FeatureFlagSchema),
  AdminLog: mongoose.models.AdminLog || mongoose.model('AdminLog', AdminLogSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  SavedSearch: mongoose.models.SavedSearch || mongoose.model('SavedSearch', SavedSearchSchema),
  ChassisEnquiry: mongoose.models.ChassisEnquiry || mongoose.model('ChassisEnquiry', ChassisEnquirySchema),
  OwnedChassis: mongoose.models.OwnedChassis || mongoose.model('OwnedChassis', OwnedChassisSchema),
  ActivityLog: mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema),
  Message: mongoose.models.Message || mongoose.model('Message', MessageSchema),
  CmsConfig: mongoose.models.CmsConfig || mongoose.model('CmsConfig', CmsConfigSchema),
  Review: mongoose.models.Review || mongoose.model('Review', ReviewSchema),
  NewsletterSubscriber: mongoose.models.NewsletterSubscriber || mongoose.model('NewsletterSubscriber', NewsletterSubscriberSchema),
  AnalyticsEvent: mongoose.models.AnalyticsEvent || mongoose.model('AnalyticsEvent', AnalyticsEventSchema),
  PaintLivery: mongoose.models.PaintLivery || mongoose.model('PaintLivery', PaintLiverySchema),
};

export function createObjectId(): string {
  return new Types.ObjectId().toHexString();
}
