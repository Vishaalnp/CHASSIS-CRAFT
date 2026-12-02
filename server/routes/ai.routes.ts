import { Router } from 'express';
import { z } from 'zod';
import {
  runGroundedSearchInsights,
  runMultiTurnChat,
  type AiModelTier,
  type AiPersona,
} from '../services/gemini.ts';

const router = Router();

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(24),
  persona: z.enum(['engineering', 'budget', 'compliance']).default('engineering'),
  tier: z.enum(['fast', 'balanced', 'deep', 'search']).default('balanced'),
  enableSearch: z.boolean().optional(),
  vehicleContext: z.string().max(600).optional(),
});

const searchInsightSchema = z.object({
  query: z.string().trim().min(4).max(300),
});

export const PRESET_SEARCH_TOPICS = [
  {
    id: 'ais-052-sleeper',
    label: 'AIS-052 & AIS-153 Bus Body Rules',
    query: 'AIS-052 and AIS-153 sleeper bus body code safety rules India fire suppression FDSS latest',
  },
  {
    id: 'ais-063-school',
    label: 'AIS-063 School Bus Mandate',
    query: 'AIS-063 school bus body specifications Tamil Nadu RTO guidelines speed governor CCTV',
  },
  {
    id: 'steel-sheet-price',
    label: 'CRCA & Corten Steel Prices India',
    query: 'Current HR CRCA and Corten steel coil sheet price per kg in India Tamil Nadu Chennai',
  },
  {
    id: 'cmvr-form22a',
    label: 'CMVR Form 22A & RUPD/SUPD',
    query: 'CMVR Form 22A commercial vehicle body builder accreditation RUPD SUPD India',
  },
] as const;

router.get('/topics', (_req, res) => {
  res.json({ ok: true, topics: PRESET_SEARCH_TOPICS });
});

router.post('/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: 'Invalid chat payload. Provide at least one non-empty message.',
      issues: parsed.error.issues,
    });
    return;
  }

  try {
    const result = await runMultiTurnChat({
      messages: parsed.data.messages.map((m) => ({ role: m.role, text: m.text })),
      persona: parsed.data.persona as AiPersona,
      tier: parsed.data.tier as AiModelTier,
      enableSearch: parsed.data.enableSearch,
      vehicleContext: parsed.data.vehicleContext,
    });

    res.json({
      ok: true,
      reply: result.reply,
      modelUsed: result.modelUsed,
      sources: result.sources,
      searchQueries: result.searchQueries,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate AI response';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ ok: false, error: message });
  }
});

router.post('/search-insights', async (req, res) => {
  const parsed = searchInsightSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: 'Enter a search topic of at least 4 characters.',
    });
    return;
  }

  try {
    const result = await runGroundedSearchInsights(parsed.data.query);
    res.json({
      ok: true,
      summary: result.reply,
      modelUsed: result.modelUsed,
      sources: result.sources,
      searchQueries: result.searchQueries,
      retrievedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch Google Search insights';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ ok: false, error: message });
  }
});

export default router;
