import { describe, expect, it } from 'vitest';
import { ThinkingLevel } from '@google/genai';
import { resolveAiModelConfig } from '../server/services/gemini.ts';
import { PRESET_SEARCH_TOPICS } from '../server/routes/ai.routes.ts';
import { STUDIO_VEHICLE_SPECS } from '../src/three/vehicles.ts';
import { LIVERY_SWATCHES } from '../src/three/materials.ts';
import { RATE_CARDS } from '../shared/budgetEngine.ts';

describe('Gemini AI Routing & Search Grounding Policy', () => {
  it('routes AI tiers exclusively to supported free-tier Gemini 4 / 3.1 models', () => {
    const fast = resolveAiModelConfig('fast');
    expect(fast.model).toBe('gemini-3.1-flash-lite');
    expect(fast.useSearch).toBe(false);

    const balanced = resolveAiModelConfig('balanced');
    expect(balanced.model).toBe('gemini-4-hydrogen');
    expect(balanced.useSearch).toBe(false);

    const search = resolveAiModelConfig('search');
    expect(search.model).toBe('gemini-4-hydrogen');
    expect(search.useSearch).toBe(true);

    const deep = resolveAiModelConfig('deep');
    expect(deep.model).toBe('gemini-4-hydrogen');
    expect(deep.thinkingLevel).toBe(ThinkingLevel.HIGH);
  });

  it('exposes structured Tamil Nadu compliance & steel search topics', () => {
    expect(PRESET_SEARCH_TOPICS.length).toBeGreaterThanOrEqual(4);
    for (const topic of PRESET_SEARCH_TOPICS) {
      expect(topic.id.length).toBeGreaterThan(2);
      expect(topic.query.length).toBeGreaterThan(10);
    }
  });
});

describe('Three.js 3D Studio Vehicle Catalog & Material Swatches', () => {
  it('maps every 3D vehicle archetype to a valid budget RATE_CARDS key', () => {
    const specs = Object.values(STUDIO_VEHICLE_SPECS);
    expect(specs.length).toBe(5);
    for (const spec of specs) {
      expect(RATE_CARDS[spec.budgetKey]).toBeDefined();
      expect(spec.estimateINR).toBeGreaterThan(100000);
    }
  });

  it('defines distinct fleet livery swatches with valid hex colors', () => {
    expect(LIVERY_SWATCHES.length).toBeGreaterThanOrEqual(6);
    for (const swatch of LIVERY_SWATCHES) {
      expect(swatch.primaryHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(swatch.accentHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});
