import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';

export type AiModelTier = 'fast' | 'balanced' | 'deep' | 'search';
export type AiPersona = 'engineering' | 'budget' | 'compliance';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface GroundedSource {
  title: string;
  uri: string;
}

export interface AiQueryResult {
  reply: string;
  modelUsed: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  sources: GroundedSource[];
  searchQueries: string[];
}

const PERSONA_SYSTEM_INSTRUCTIONS: Record<AiPersona, string> = {
  engineering: `You are the CHASSISCRAFT Lead Coach & Commercial Body Engineering Advisor for Tamil Nadu (Karur, Namakkal, Coimbatore, Salem, Erode, Chennai hubs).
Advise fleet operators, school trusts, and workshop estimators on:
- Steel structure & panelling specs (Tata YST-240 CRCA tubular frame, 16/18 SWG GI sheet, JSW Corten weatherproof steel, Hardox 450 wear plates for tippers).
- Chassis compatibility across Ashok Leyland, Tata Motors, BharatBenz, Eicher, and Mahindra BS-VI cowls (wheelbase, front/rear overhang balance, GVW payload).
- 14-stage bay fabrication milestones from Chassis Inspection to Customer PDI.
Keep responses crisp, practical, technical, and structured in short sections or bullet points. Format Indian currency with ₹ and Indian numbering (e.g., ₹18,50,000).`,

  budget: `You are the CHASSISCRAFT Smart BOQ & Fleet Budget Analyst for Tamil Nadu commercial vehicle body building.
Help buyers plan realistic Bus Coach and Lorry Body budgets in INR (₹) across 14 BOQ categories, GST (18% on fabrication/body-building services), HVAC, seating/berth fitouts, and 5% steel/labour contingency.
CRITICAL RULE: Always clarify that marketplace planner figures are ESTIMATE benchmarks until a GSTIN-verified manufacturer issues a binding itemized quotation. Compare Standard vs. Premium build trade-offs clearly.`,

  compliance: `You are the CHASSISCRAFT Indian CMVR, AIS & Tamil Nadu RTO Compliance Specialist.
Advise clearly on:
- AIS-052 (Code of Practice for Bus Body Design & Approval) structural strength, emergency exits, gangway clearance, seat anchorage, and FDSS fire detection/suppression.
- AIS-063 (School Bus specifications: golden yellow livery, grille windows, 40 km/h speed governor, attendant seat, CCTV).
- CMVR Rear & Lateral Underrun Protection Devices (RUPD/SUPD), retro-reflective tapes, and Form 22A body fabrication certification required for TN RTO registration.
When web search grounding is active, highlight verifiable dates, circulars, or official notifications.`,
};

export function resolveAiModelConfig(tier: AiModelTier): {
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  useSearch: boolean;
  thinkingLevel?: ThinkingLevel;
} {
  switch (tier) {
    case 'fast':
      return { model: 'gemini-3.1-flash-lite', useSearch: false };
    case 'deep':
      return {
        model: 'gemini-4-hydrogen',
        useSearch: false,
        thinkingLevel: ThinkingLevel.HIGH,
      };
    case 'search':
      return { model: 'gemini-4-hydrogen', useSearch: true };
    case 'balanced':
    default:
      return { model: 'gemini-4-hydrogen', useSearch: false };
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured in environment secrets. Add a valid key in Settings > Secrets to enable AI responses.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGroundedMetadata(response: {
  candidates?: Array<{
    groundingMetadata?: {
      webSearchQueries?: string[];
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
}): { sources: GroundedSource[]; searchQueries: string[] } {
  const meta = response.candidates?.[0]?.groundingMetadata;
  const seenUris = new Set<string>();
  const sources: GroundedSource[] = [];

  for (const chunk of meta?.groundingChunks ?? []) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || seenUris.has(uri)) continue;
    seenUris.add(uri);
    sources.push({
      uri,
      title: chunk.web?.title?.trim() || new URL(uri).hostname,
    });
  }

  return {
    sources,
    searchQueries: (meta?.webSearchQueries ?? []).filter((q): q is string => Boolean(q?.trim())),
  };
}

export async function runMultiTurnChat(params: {
  messages: ChatTurnInput[];
  persona: AiPersona;
  tier: AiModelTier;
  enableSearch?: boolean;
  vehicleContext?: string;
}): Promise<AiQueryResult> {
  const ai = getGeminiClient();
  const resolved = resolveAiModelConfig(params.enableSearch ? 'search' : params.tier);

  const systemInstruction = params.vehicleContext
    ? `${PERSONA_SYSTEM_INSTRUCTIONS[params.persona]}\n\nActive Vehicle / Page Context:\n${params.vehicleContext}`
    : PERSONA_SYSTEM_INSTRUCTIONS[params.persona];

  const contents: Content[] = params.messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const response = await ai.models.generateContent({
    model: resolved.model,
    contents,
    config: {
      systemInstruction,
      ...(resolved.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      ...(resolved.thinkingLevel
        ? { thinkingConfig: { thinkingLevel: resolved.thinkingLevel } }
        : {}),
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Gemini returned an empty response. Please refine your prompt and try again.');
  }

  const { sources, searchQueries } = extractGroundedMetadata(response);
  return {
    reply,
    modelUsed: resolved.model,
    sources,
    searchQueries,
  };
}

export async function runGroundedSearchInsights(query: string): Promise<AiQueryResult> {
  const ai = getGeminiClient();

  const prompt = `Provide an up-to-date, fact-checked briefing for commercial vehicle fleet operators and bus/lorry body builders in Tamil Nadu, India on the following topic:

"${query}"

Structure the answer with:
1. Key current facts, rules, or market figures (include INR figures or AIS/CMVR rule numbers where verified).
2. Practical action items for a fleet buyer or workshop estimator in Tamil Nadu.
Keep it concise (under 240 words) and cite only verifiable facts returned by search.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction:
        'You are a Tamil Nadu commercial automotive regulatory and supply-chain research assistant. Always use Google Search grounding to verify current rules, AIS codes, steel/chassis prices, and transport guidelines.',
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Search grounding returned an empty summary. Please try another query.');
  }

  const { sources, searchQueries } = extractGroundedMetadata(response);
  return {
    reply,
    modelUsed: 'gemini-4-hydrogen',
    sources,
    searchQueries,
  };
}
