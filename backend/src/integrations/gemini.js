import { ApiError } from '../utils/http.js';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    destinationId: { type: 'STRING' },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    days: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          dayNumber: { type: 'INTEGER' },
          title: { type: 'STRING' },
          summary: { type: 'STRING' },
          activities: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                timeSlot: { type: 'STRING' },
                startTime: { type: 'STRING' },
                title: { type: 'STRING' },
                description: { type: 'STRING' },
                category: { type: 'STRING' },
                durationMin: { type: 'INTEGER' },
                estCost: { type: 'INTEGER' },
                location: { type: 'STRING' }
              },
              required: ['timeSlot', 'title', 'description', 'category']
            }
          }
        },
        required: ['dayNumber', 'title', 'activities']
      }
    },
    budgetBreakdown: {
      type: 'OBJECT',
      properties: {
        transport: { type: 'INTEGER' },
        stay: { type: 'INTEGER' },
        food: { type: 'INTEGER' },
        activities: { type: 'INTEGER' },
        misc: { type: 'INTEGER' }
      }
    },
    packingHighlights: { type: 'ARRAY', items: { type: 'STRING' } },
    tips: { type: 'ARRAY', items: { type: 'STRING' } },
    warnings: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['title', 'summary', 'destinationId', 'days']
};

const ASSISTANT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    suggestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          href: { type: 'STRING' }
        },
        required: ['label', 'href']
      }
    },
    safetyNote: { type: 'STRING' }
  },
  required: ['reply']
};

export class GeminiClient {
  constructor({ apiKey, model = 'gemini-2.5-flash', timeoutMs = 22_000 } = {}) {
    this.apiKey = apiKey || '';
    this.model = model;
    this.timeoutMs = timeoutMs;
  }

  get configured() {
    return Boolean(this.apiKey);
  }

  async generate({ system, prompt, schema = null, temperature = 0.55, maxOutputTokens = 4096 }) {
    if (!this.configured) throw new ApiError(503, 'GEMINI_NOT_CONFIGURED', 'Gemini is not configured.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let response;
    try {
      response = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens,
            ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {})
          }
        }),
        signal: controller.signal
      });
    } catch (error) {
      throw new ApiError(503, 'GEMINI_UNAVAILABLE', error?.name === 'AbortError' ? 'The AI service timed out.' : 'The AI service is unreachable.');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      let detail = null;
      try {
        detail = await response.json();
      } catch {
        /* ignore */
      }
      const status = response.status;
      if (status === 429) throw new ApiError(503, 'GEMINI_RATE_LIMITED', 'The AI planner is busy right now. Using the offline planner instead.');
      if (status === 400 || status === 403) {
        const message = detail?.error?.message || 'Gemini rejected the request.';
        throw new ApiError(502, 'GEMINI_REQUEST_REJECTED', String(message).slice(0, 200));
      }
      throw new ApiError(502, 'GEMINI_ERROR', `Gemini returned HTTP ${status}.`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts || [])
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join('\n')
      .trim();
    if (!text) throw new ApiError(502, 'GEMINI_EMPTY', 'Gemini returned an empty response.');
    if (!schema) return { text, raw: data };
    let parsed;
    try {
      parsed = JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim());
    } catch {
      throw new ApiError(502, 'GEMINI_INVALID_JSON', 'Gemini returned malformed structured data.');
    }
    return { data: parsed, raw: data, text };
  }

  async plan(prompt, system) {
    return this.generate({ system, prompt, schema: PLAN_SCHEMA, temperature: 0.6, maxOutputTokens: 6144 });
  }

  async assistant(prompt, system) {
    return this.generate({ system, prompt, schema: ASSISTANT_SCHEMA, temperature: 0.5, maxOutputTokens: 2048 });
  }
}

export { PLAN_SCHEMA, ASSISTANT_SCHEMA };
