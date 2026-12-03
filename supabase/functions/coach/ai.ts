// Capa de IA independiente del proveedor.
// Para cambiar de modelo o de proveedor basta con cambiar los secretos AI_PROVIDER / AI_MODEL
// (y la clave correspondiente): el resto de la función no sabe qué proveedor hay detrás.

export type Role = 'user' | 'model';
export interface AIRequest {
  system: string;
  messages: { role: Role; text: string }[];
  maxOutputTokens?: number;
  temperature?: number;
  json?: boolean; // pedir respuesta en JSON
}
export interface AIResult { text: string; tokensIn: number; tokensOut: number; provider: string; model: string }
export type AIErrorKind = 'config' | 'quota' | 'timeout' | 'blocked' | 'provider';
export class AIError extends Error {
  kind: AIErrorKind; status: number;
  constructor(message: string, kind: AIErrorKind, status = 0) { super(message); this.kind = kind; this.status = status; }
}
export interface AIProvider { name: string; model: string; configured: boolean; generate(req: AIRequest): Promise<AIResult> }

const TIMEOUT_MS = 30000;

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  try {
    return await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    if ((e as Error).name === 'TimeoutError') throw new AIError('El modelo tardó demasiado en responder.', 'timeout');
    throw new AIError('No se pudo conectar con el proveedor de IA.', 'provider');
  }
}

// ---------- Google Gemini ----------
function gemini(model: string, key: string | undefined): AIProvider {
  return {
    name: 'gemini', model, configured: !!key,
    async generate(req) {
      if (!key) throw new AIError('Falta la clave de Gemini en el servidor.', 'config');
      const res = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key }, {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: {
          maxOutputTokens: req.maxOutputTokens ?? 800,
          temperature: req.temperature ?? 0.4,
          ...(req.json ? { responseMimeType: 'application/json' } : {}),
        },
      });
      if (!res.ok) {
        // No se registra el cuerpo de la respuesta: puede contener partes de la petición.
        if (res.status === 429) throw new AIError('Se ha alcanzado el límite gratuito del modelo. Inténtalo más tarde.', 'quota', 429);
        if (res.status === 400 || res.status === 401 || res.status === 403) throw new AIError('La clave o el modelo de IA no son válidos.', 'config', res.status);
        throw new AIError('El proveedor de IA devolvió un error.', 'provider', res.status);
      }
      const data = await res.json();
      const cand = data.candidates?.[0];
      if (!cand || cand.finishReason === 'SAFETY' || cand.finishReason === 'PROHIBITED_CONTENT') throw new AIError('El modelo no pudo responder a esta consulta.', 'blocked');
      const text = (cand.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('').trim();
      if (!text) throw new AIError('El modelo devolvió una respuesta vacía.', 'provider');
      return { text, tokensIn: data.usageMetadata?.promptTokenCount ?? 0, tokensOut: data.usageMetadata?.candidatesTokenCount ?? 0, provider: 'gemini', model };
    },
  };
}

// ---------- Cualquier API compatible con OpenAI (para crecer a modelos de pago) ----------
function openaiCompatible(model: string, key: string | undefined, baseUrl: string): AIProvider {
  return {
    name: 'openai-compatible', model, configured: !!key,
    async generate(req) {
      if (!key) throw new AIError('Falta la clave del proveedor de IA en el servidor.', 'config');
      const res = await post(baseUrl.replace(/\/$/, '') + '/chat/completions', { Authorization: 'Bearer ' + key }, {
        model, max_tokens: req.maxOutputTokens ?? 800, temperature: req.temperature ?? 0.4,
        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
        messages: [{ role: 'system', content: req.system }, ...req.messages.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text }))],
      });
      if (!res.ok) {
        if (res.status === 429) throw new AIError('Se ha alcanzado el límite del modelo. Inténtalo más tarde.', 'quota', 429);
        if (res.status === 401 || res.status === 403) throw new AIError('La clave del proveedor de IA no es válida.', 'config', res.status);
        throw new AIError('El proveedor de IA devolvió un error.', 'provider', res.status);
      }
      const data = await res.json();
      const text = (data.choices?.[0]?.message?.content ?? '').trim();
      if (!text) throw new AIError('El modelo devolvió una respuesta vacía.', 'provider');
      return { text, tokensIn: data.usage?.prompt_tokens ?? 0, tokensOut: data.usage?.completion_tokens ?? 0, provider: 'openai-compatible', model };
    },
  };
}

export function getProvider(): AIProvider {
  const provider = Deno.env.get('AI_PROVIDER') ?? 'gemini';
  if (provider === 'openai-compatible') {
    return openaiCompatible(Deno.env.get('AI_MODEL') ?? '', Deno.env.get('AI_API_KEY'), Deno.env.get('AI_BASE_URL') ?? '');
  }
  return gemini(Deno.env.get('AI_MODEL') ?? 'gemini-3.5-flash-lite', Deno.env.get('GEMINI_API_KEY'));
}
