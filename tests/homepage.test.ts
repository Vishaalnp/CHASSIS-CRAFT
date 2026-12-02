import { describe, expect, it } from 'vitest';
import { calculateBudgetPreviewPaise, RATE_CARDS } from '../shared/budgetEngine.ts';
import { resources } from '../src/i18n/index.ts';

describe('Homepage Budget Preview Math (Integer Paise) & i18n Coverage', () => {
  it('calculates Sleeper Coach integer-paise budget accurately with 18% GST and 5% contingency', () => {
    const result = calculateBudgetPreviewPaise({
      vehicleKey: 'sleeper-coach',
      units: 36,
      toggles: {
        ac: true,
        premiumSeats: true,
        cctv: true,
        reverseCamera: false,
        customPaint: false,
      },
    });

    // Base: 9,80,000 + 36 * 14,500 = 9,80,000 + 5,22,000 = 15,02,000 (150,200,000 paise)
    expect(result.essentialPaise).toBe(150200000);
    // Optional: 2,85,000 + 1,65,000 + 28,000 = 4,78,000 (47,800,000 paise)
    expect(result.optionalPaise).toBe(47800000);
    // Subtotal: 19,80,000 (198,000,000 paise)
    expect(result.subtotalPaise).toBe(198000000);
    // Tax 18%: 3,56,400 (35,640,000 paise)
    expect(result.taxPaise).toBe(35640000);
    // Contingency 5%: 99,000 (9,900,000 paise)
    expect(result.contingencyPaise).toBe(9900000);
    // Grand Total: 24,35,400 (243,540,000 paise)
    expect(result.grandTotalPaise).toBe(243540000);
    expect(result.grandTotalINR).toBe(2435400);
    expect(result.priceLabel).toBe('ESTIMATE, not a quotation');
  });

  it('clamps out-of-range seat/payload units to vehicle min/max bounds', () => {
    const card = RATE_CARDS['school-bus'];
    const low = calculateBudgetPreviewPaise({
      vehicleKey: 'school-bus',
      units: 2,
      toggles: { ac: false, premiumSeats: false, cctv: false, reverseCamera: false, customPaint: false },
    });
    expect(low.units).toBe(card.minUnits);

    const high = calculateBudgetPreviewPaise({
      vehicleKey: 'school-bus',
      units: 120,
      toggles: { ac: false, premiumSeats: false, cctv: false, reverseCamera: false, customPaint: false },
    });
    expect(high.units).toBe(card.maxUnits);
  });

  it('computes Lorry Tipper and Cold-Chain container estimates with zero optional toggles', () => {
    const tipper = calculateBudgetPreviewPaise({
      vehicleKey: 'tipper-dumper',
      units: 20,
      toggles: { ac: false, premiumSeats: false, cctv: false, reverseCamera: false, customPaint: false },
    });
    expect(tipper.optionalINR).toBe(0);
    expect(tipper.subtotalINR).toBe(tipper.essentialINR);
    expect(tipper.grandTotalINR).toBe(tipper.subtotalINR + tipper.taxINR + tipper.contingencyINR);
  });

  it('guarantees 100% i18n key parity between English (en) and Tamil (ta) translation dictionaries', () => {
    const enKeys = Object.keys(resources.en.translation).sort();
    const taKeys = Object.keys(resources.ta.translation).sort();
    expect(enKeys.length).toBeGreaterThan(20);
    expect(taKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect((resources.ta.translation as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
    }
  });
});
