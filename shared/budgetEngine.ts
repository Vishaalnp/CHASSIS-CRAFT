export type BudgetVehicleKey =
  | 'sleeper-coach'
  | 'luxury-coach'
  | 'school-bus'
  | 'tourist-bus'
  | 'closed-container'
  | 'tipper-dumper'
  | 'refrigerated'
  | 'flatbed-trailer';

export interface RateCardSpec {
  id: BudgetVehicleKey;
  vehicleType: 'Bus' | 'Lorry';
  name: string;
  unitLabel: 'Berths' | 'Seats' | 'Cu.M' | 'Ft Length' | 'Payload Tons';
  minUnits: number;
  maxUnits: number;
  defaultUnits: number;
  baseStructurePaise: number;
  perUnitPaise: number;
  togglePaise: {
    ac: number;
    premiumSeats: number;
    cctv: number;
    reverseCamera: number;
    customPaint: number;
  };
  startingFromINR: number;
  leadTimeDays: number;
  compliance: string;
}

export const RATE_CARDS: Record<BudgetVehicleKey, RateCardSpec> = {
  'sleeper-coach': {
    id: 'sleeper-coach',
    vehicleType: 'Bus',
    name: 'Sleeper Coach (2x1)',
    unitLabel: 'Berths',
    minUnits: 24,
    maxUnits: 40,
    defaultUnits: 36,
    baseStructurePaise: 98000000, // ₹9,80,000
    perUnitPaise: 1450000, // ₹14,500 per berth
    togglePaise: {
      ac: 28500000, // ₹2,85,000
      premiumSeats: 16500000, // ₹1,65,000 (ergonomic partitions + memory foam)
      cctv: 2800000, // ₹28,000
      reverseCamera: 1600000, // ₹16,000
      customPaint: 7500000, // ₹75,000
    },
    startingFromINR: 1328000,
    leadTimeDays: 42,
    compliance: 'AIS-052 / AIS-119',
  },
  'luxury-coach': {
    id: 'luxury-coach',
    vehicleType: 'Bus',
    name: 'Luxury Pushback Coach',
    unitLabel: 'Seats',
    minUnits: 35,
    maxUnits: 53,
    defaultUnits: 45,
    baseStructurePaise: 112000000,
    perUnitPaise: 1350000,
    togglePaise: {
      ac: 32000000,
      premiumSeats: 19500000,
      cctv: 3200000,
      reverseCamera: 1800000,
      customPaint: 8500000,
    },
    startingFromINR: 1592500,
    leadTimeDays: 45,
    compliance: 'AIS-052 / FDSS',
  },
  'school-bus': {
    id: 'school-bus',
    vehicleType: 'Bus',
    name: 'AIS-063 School Bus',
    unitLabel: 'Seats',
    minUnits: 32,
    maxUnits: 62,
    defaultUnits: 52,
    baseStructurePaise: 62000000,
    perUnitPaise: 720000,
    togglePaise: {
      ac: 21000000,
      premiumSeats: 9500000,
      cctv: 3600000,
      reverseCamera: 1800000,
      customPaint: 4200000,
    },
    startingFromINR: 850400,
    leadTimeDays: 28,
    compliance: 'AIS-063 Mandatory',
  },
  'tourist-bus': {
    id: 'tourist-bus',
    vehicleType: 'Bus',
    name: 'Tourist & Staff Bus',
    unitLabel: 'Seats',
    minUnits: 26,
    maxUnits: 49,
    defaultUnits: 41,
    baseStructurePaise: 74000000,
    perUnitPaise: 940000,
    togglePaise: {
      ac: 24500000,
      premiumSeats: 12000000,
      cctv: 2600000,
      reverseCamera: 1500000,
      customPaint: 5800000,
    },
    startingFromINR: 984400,
    leadTimeDays: 30,
    compliance: 'AIS-052 Compliant',
  },
  'closed-container': {
    id: 'closed-container',
    vehicleType: 'Lorry',
    name: 'Closed Steel Container',
    unitLabel: 'Ft Length',
    minUnits: 14,
    maxUnits: 32,
    defaultUnits: 24,
    baseStructurePaise: 26000000,
    perUnitPaise: 1250000,
    togglePaise: {
      ac: 0, // Ventilation/duct louver kit if toggled, handled cleanly via cooling/vent label
      premiumSeats: 4500000, // Driver sleeper cab upgrade
      cctv: 2200000,
      reverseCamera: 1400000,
      customPaint: 3800000,
    },
    startingFromINR: 435000,
    leadTimeDays: 22,
    compliance: 'CMVR / RUPD Certified',
  },
  'tipper-dumper': {
    id: 'tipper-dumper',
    vehicleType: 'Lorry',
    name: 'Mining & Quarry Tipper',
    unitLabel: 'Cu.M',
    minUnits: 14,
    maxUnits: 28,
    defaultUnits: 20,
    baseStructurePaise: 38000000,
    perUnitPaise: 1650000,
    togglePaise: {
      ac: 5500000, // Cabin HVAC
      premiumSeats: 11500000, // Hardox 450 wear liner upgrade
      cctv: 2400000,
      reverseCamera: 1900000,
      customPaint: 3200000,
    },
    startingFromINR: 611000,
    leadTimeDays: 21,
    compliance: 'IS-2062 / Hardox 450',
  },
  refrigerated: {
    id: 'refrigerated',
    vehicleType: 'Lorry',
    name: 'Refrigerated Cold-Chain',
    unitLabel: 'Ft Length',
    minUnits: 14,
    maxUnits: 32,
    defaultUnits: 22,
    baseStructurePaise: 42000000,
    perUnitPaise: 1850000,
    togglePaise: {
      ac: 31000000, // Carrier/ThermoKing Reefer Unit
      premiumSeats: 8200000, // SS-304 hygienic interior upgrade
      cctv: 2500000,
      reverseCamera: 1500000,
      customPaint: 3600000,
    },
    startingFromINR: 679000,
    leadTimeDays: 30,
    compliance: 'ATP Cold-Chain Spec',
  },
  'flatbed-trailer': {
    id: 'flatbed-trailer',
    vehicleType: 'Lorry',
    name: 'Flatbed & Open Trailer',
    unitLabel: 'Payload Tons',
    minUnits: 16,
    maxUnits: 45,
    defaultUnits: 28,
    baseStructurePaise: 21000000,
    perUnitPaise: 850000,
    togglePaise: {
      ac: 4800000, // Cabin AC
      premiumSeats: 5600000, // ISO twist-lock + heavy crossmembers
      cctv: 1800000,
      reverseCamera: 1400000,
      customPaint: 2900000,
    },
    startingFromINR: 346000,
    leadTimeDays: 18,
    compliance: 'CMVR Axle Load Spec',
  },
};

export interface BudgetPreviewInput {
  vehicleKey: BudgetVehicleKey;
  units: number;
  toggles: {
    ac: boolean;
    premiumSeats: boolean;
    cctv: boolean;
    reverseCamera: boolean;
    customPaint: boolean;
  };
  gstRatePercent?: number;
  contingencyPercent?: number;
}

export interface BudgetPreviewResult {
  vehicleKey: BudgetVehicleKey;
  vehicleName: string;
  unitLabel: string;
  units: number;
  essentialPaise: number;
  optionalPaise: number;
  subtotalPaise: number;
  taxPaise: number;
  contingencyPaise: number;
  grandTotalPaise: number;
  essentialINR: number;
  optionalINR: number;
  subtotalINR: number;
  taxINR: number;
  contingencyINR: number;
  grandTotalINR: number;
  priceLabel: 'ESTIMATE, not a quotation';
}

export function calculateBudgetPreviewPaise(input: BudgetPreviewInput): BudgetPreviewResult {
  const card = RATE_CARDS[input.vehicleKey] || RATE_CARDS['sleeper-coach'];
  const clampedUnits = Math.max(card.minUnits, Math.min(card.maxUnits, Math.round(input.units)));

  const essentialPaise = card.baseStructurePaise + clampedUnits * card.perUnitPaise;

  let optionalPaise = 0;
  if (input.toggles.ac) optionalPaise += card.togglePaise.ac;
  if (input.toggles.premiumSeats) optionalPaise += card.togglePaise.premiumSeats;
  if (input.toggles.cctv) optionalPaise += card.togglePaise.cctv;
  if (input.toggles.reverseCamera) optionalPaise += card.togglePaise.reverseCamera;
  if (input.toggles.customPaint) optionalPaise += card.togglePaise.customPaint;

  const subtotalPaise = essentialPaise + optionalPaise;
  const gstPct = input.gstRatePercent ?? 18;
  const contingencyPct = input.contingencyPercent ?? 5;

  const taxPaise = Math.round((subtotalPaise * gstPct) / 100);
  const contingencyPaise = Math.round((subtotalPaise * contingencyPct) / 100);
  const grandTotalPaise = subtotalPaise + taxPaise + contingencyPaise;

  return {
    vehicleKey: card.id,
    vehicleName: card.name,
    unitLabel: card.unitLabel,
    units: clampedUnits,
    essentialPaise,
    optionalPaise,
    subtotalPaise,
    taxPaise,
    contingencyPaise,
    grandTotalPaise,
    essentialINR: Math.round(essentialPaise / 100),
    optionalINR: Math.round(optionalPaise / 100),
    subtotalINR: Math.round(subtotalPaise / 100),
    taxINR: Math.round(taxPaise / 100),
    contingencyINR: Math.round(contingencyPaise / 100),
    grandTotalINR: Math.round(grandTotalPaise / 100),
    priceLabel: 'ESTIMATE, not a quotation',
  };
}
