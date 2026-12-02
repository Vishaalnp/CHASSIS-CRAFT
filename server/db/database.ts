import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { ENV } from '../config/env.ts';
import { MongooseModels, createObjectId } from '../models/schemas.ts';

export type CollectionName =
  | 'users'
  | 'manufacturers'
  | 'chassisListings'
  | 'vehicleProjects'
  | 'customizations'
  | 'budgetEstimates'
  | 'quotations'
  | 'changeRequests'
  | 'payments'
  | 'workers'
  | 'inventories'
  | 'featureFlags'
  | 'adminLogs'
  | 'notifications'
  | 'savedSearches'
  | 'chassisEnquiries'
  | 'ownedChassis'
  | 'activityLogs'
  | 'messages'
  | 'cmsConfigs'
  | 'reviews'
  | 'newsletterSubscribers'
  | 'analyticsEvents'
  | 'paintLiveries';

export interface BaseDoc {
  _id: string;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

type FilterQuery = Record<string, unknown>;

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'chassiscraft-db.json');

type StoreShape = Record<CollectionName, BaseDoc[]>;

const EMPTY_STORE: StoreShape = {
  users: [],
  manufacturers: [],
  chassisListings: [],
  vehicleProjects: [],
  customizations: [],
  budgetEstimates: [],
  quotations: [],
  changeRequests: [],
  payments: [],
  workers: [],
  inventories: [],
  featureFlags: [],
  adminLogs: [],
  notifications: [],
  savedSearches: [],
  chassisEnquiries: [],
  ownedChassis: [],
  activityLogs: [],
  messages: [],
  cmsConfigs: [],
  reviews: [],
  newsletterSubscribers: [],
  analyticsEvents: [],
  paintLiveries: [],
};

let useMongo = false;
let memoryStore: StoreShape = structuredClone(EMPTY_STORE);

function persistLocalStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(memoryStore, null, 2), 'utf-8');
}

function loadLocalStore() {
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreShape>;
      memoryStore = { ...structuredClone(EMPTY_STORE), ...parsed };
      return;
    } catch {
      memoryStore = structuredClone(EMPTY_STORE);
    }
  }
  persistLocalStore();
}

function matchesFilter(doc: BaseDoc, filter: FilterQuery): boolean {
  if (filter.isDeleted === undefined && doc.isDeleted === true) {
    return false;
  }
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined) continue;
    const docVal = doc[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const ops = value as Record<string, unknown>;
      if ('$in' in ops && Array.isArray(ops.$in)) {
        if (!ops.$in.map(String).includes(String(docVal))) return false;
        continue;
      }
      if ('$ne' in ops) {
        if (String(docVal) === String(ops.$ne)) return false;
        continue;
      }
      if ('$gte' in ops && typeof docVal === 'number') {
        if (docVal < Number(ops.$gte)) return false;
        continue;
      }
      if ('$lte' in ops && typeof docVal === 'number') {
        if (docVal > Number(ops.$lte)) return false;
        continue;
      }
    }
    if (Array.isArray(docVal)) {
      if (!docVal.map(String).includes(String(value))) return false;
    } else if (String(docVal) !== String(value)) {
      return false;
    }
  }
  return true;
}

const MONGOOSE_MAP: Record<CollectionName, mongoose.Model<any>> = {
  users: MongooseModels.User,
  manufacturers: MongooseModels.Manufacturer,
  chassisListings: MongooseModels.ChassisListing,
  vehicleProjects: MongooseModels.VehicleProject,
  customizations: MongooseModels.Customization,
  budgetEstimates: MongooseModels.BudgetEstimate,
  quotations: MongooseModels.Quotation,
  changeRequests: MongooseModels.ChangeRequest,
  payments: MongooseModels.Payment,
  workers: MongooseModels.Worker,
  inventories: MongooseModels.Inventory,
  featureFlags: MongooseModels.FeatureFlag,
  adminLogs: MongooseModels.AdminLog,
  notifications: MongooseModels.Notification,
  savedSearches: MongooseModels.SavedSearch,
  chassisEnquiries: MongooseModels.ChassisEnquiry,
  ownedChassis: MongooseModels.OwnedChassis,
  activityLogs: MongooseModels.ActivityLog,
  messages: MongooseModels.Message,
  cmsConfigs: MongooseModels.CmsConfig,
  reviews: MongooseModels.Review,
  newsletterSubscribers: MongooseModels.NewsletterSubscriber,
  analyticsEvents: MongooseModels.AnalyticsEvent,
  paintLiveries: MongooseModels.PaintLivery,
};

function createRepository<T extends BaseDoc>(collection: CollectionName) {
  return {
    async find(filter: FilterQuery = {}, options?: { sort?: Record<string, 1 | -1>; limit?: number }): Promise<T[]> {
      const normalizedFilter = { isDeleted: false, ...filter };
      if (useMongo) {
        const q = MONGOOSE_MAP[collection].find(normalizedFilter).lean();
        if (options?.sort) q.sort(options.sort);
        if (options?.limit) q.limit(options.limit);
        const docs = await q.exec();
        return docs.map((d: any) => ({ ...d, _id: String(d._id) })) as T[];
      }
      let rows = memoryStore[collection].filter((d) => matchesFilter(d, normalizedFilter));
      if (options?.sort) {
        const [[sortKey, dir]] = Object.entries(options.sort);
        rows = [...rows].sort((a, b) => {
          const av = a[sortKey];
          const bv = b[sortKey];
          if (av === bv) return 0;
          if (av == null) return 1;
          if (bv == null) return -1;
          return (av > bv ? 1 : -1) * dir;
        });
      }
      if (options?.limit) {
        rows = rows.slice(0, options.limit);
      }
      return structuredClone(rows) as T[];
    },

    async findOne(filter: FilterQuery): Promise<T | null> {
      const normalizedFilter = { isDeleted: false, ...filter };
      if (useMongo) {
        const doc = await MONGOOSE_MAP[collection].findOne(normalizedFilter).lean().exec();
        return doc ? ({ ...doc, _id: String((doc as any)._id) } as T) : null;
      }
      const found = memoryStore[collection].find((d) => matchesFilter(d, normalizedFilter));
      return found ? (structuredClone(found) as T) : null;
    },

    async findById(id: string): Promise<T | null> {
      return this.findOne({ _id: id });
    },

    async create(payload: Omit<T, '_id' | 'createdAt' | 'updatedAt'> & { _id?: string }): Promise<T> {
      if (useMongo) {
        const created = await MONGOOSE_MAP[collection].create(payload);
        const plain = created.toObject();
        return { ...plain, _id: String(plain._id) } as T;
      }
      const now = new Date().toISOString();
      const doc = {
        ...structuredClone(payload),
        _id: payload._id ? String(payload._id) : createObjectId(),
        isDeleted: payload.isDeleted ?? false,
        createdAt: now,
        updatedAt: now,
      } as T;
      memoryStore[collection].push(doc);
      persistLocalStore();
      return structuredClone(doc);
    },

    async updateById(id: string, patch: Record<string, unknown>): Promise<T | null> {
      if (useMongo) {
        const updated = await MONGOOSE_MAP[collection]
          .findOneAndUpdate({ _id: id, isDeleted: false }, { $set: patch }, { new: true })
          .lean()
          .exec();
        return updated ? ({ ...updated, _id: String((updated as any)._id) } as T) : null;
      }
      const idx = memoryStore[collection].findIndex((d) => d._id === String(id) && d.isDeleted !== true);
      if (idx === -1) return null;
      memoryStore[collection][idx] = {
        ...memoryStore[collection][idx],
        ...structuredClone(patch),
        updatedAt: new Date().toISOString(),
      };
      persistLocalStore();
      return structuredClone(memoryStore[collection][idx]) as T;
    },

    async count(filter: FilterQuery = {}): Promise<number> {
      const normalizedFilter = { isDeleted: false, ...filter };
      if (useMongo) {
        return MONGOOSE_MAP[collection].countDocuments(normalizedFilter).exec();
      }
      return memoryStore[collection].filter((d) => matchesFilter(d, normalizedFilter)).length;
    },
  };
}

export const db = {
  users: createRepository('users'),
  manufacturers: createRepository('manufacturers'),
  chassisListings: createRepository('chassisListings'),
  vehicleProjects: createRepository('vehicleProjects'),
  customizations: createRepository('customizations'),
  budgetEstimates: createRepository('budgetEstimates'),
  quotations: createRepository('quotations'),
  changeRequests: createRepository('changeRequests'),
  payments: createRepository('payments'),
  workers: createRepository('workers'),
  inventories: createRepository('inventories'),
  featureFlags: createRepository('featureFlags'),
  adminLogs: createRepository('adminLogs'),
  notifications: createRepository('notifications'),
  savedSearches: createRepository('savedSearches'),
  chassisEnquiries: createRepository('chassisEnquiries'),
  ownedChassis: createRepository('ownedChassis'),
  activityLogs: createRepository('activityLogs'),
  messages: createRepository('messages'),
  cmsConfigs: createRepository('cmsConfigs'),
  reviews: createRepository('reviews'),
  newsletterSubscribers: createRepository('newsletterSubscribers'),
  analyticsEvents: createRepository('analyticsEvents'),
  paintLiveries: createRepository('paintLiveries'),
};

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'local-store' }> {
  if (ENV.MONGODB_URI) {
    try {
      await mongoose.connect(ENV.MONGODB_URI, {
        dbName: 'chassiscraft',
        serverSelectionTimeoutMS: 2000,
        connectTimeoutMS: 2000,
      });
      useMongo = true;
      console.log(`[CHASSISCRAFT DB] Connected to MongoDB (${ENV.MONGODB_URI}) via Mongoose`);
      return { mode: 'mongodb' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[CHASSISCRAFT DB] MongoDB at ${ENV.MONGODB_URI} unreachable (${msg}); using local store`);
    }
  }
  useMongo = false;
  loadLocalStore();
  console.log('[CHASSISCRAFT DB] Using persistent Mongoose-schema local store (.data/chassiscraft-db.json)');
  return { mode: 'local-store' };
}
