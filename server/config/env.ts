import dotenv from 'dotenv';

dotenv.config();

export const ENV = {
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/chassiscraft',
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || 'chassiscraft-access-secret-tn-2026',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || 'chassiscraft-refresh-secret-tn-2026',
  ACCESS_TOKEN_TTL: '2h',
  REFRESH_TOKEN_TTL: '7d',
  BCRYPT_SALT_ROUNDS: 12,
};

export const TN_DISTRICTS = [
  'Karur',
  'Namakkal',
  'Coimbatore',
  'Erode',
  'Salem',
  'Chennai',
  'Madurai',
  'Trichy',
  'Tiruppur',
  'Hosur',
  'Vellore',
  'Thoothukudi',
] as const;

export const MANUFACTURING_STAGES = [
  { stage: 1, name: 'Order Confirmed', milestonePercent: 15 },
  { stage: 2, name: 'Chassis Inspection', milestonePercent: 0 },
  { stage: 3, name: 'Blueprint Approval', milestonePercent: 10 },
  { stage: 4, name: 'Material Procurement', milestonePercent: 20 },
  { stage: 5, name: 'Chassis Prep', milestonePercent: 0 },
  { stage: 6, name: 'Structural Frame', milestonePercent: 15 },
  { stage: 7, name: 'Body Shell', milestonePercent: 0 },
  { stage: 8, name: 'Panelling', milestonePercent: 10 },
  { stage: 9, name: 'Interior / Exterior', milestonePercent: 10 },
  { stage: 10, name: 'Electrical / Mechanical', milestonePercent: 0 },
  { stage: 11, name: 'Paint & Livery', milestonePercent: 10 },
  { stage: 12, name: 'Internal QA', milestonePercent: 0 },
  { stage: 13, name: 'Customer PDI', milestonePercent: 0 },
  { stage: 14, name: 'Delivery', milestonePercent: 10 },
] as const;
