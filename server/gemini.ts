import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, Part } from '@google/genai';
import type { ChatMessage, DocumentCitation, SectionId } from '../src/types.ts';

export const AVAILABLE_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Fast, high-intelligence multimodal model for reasoning, coding, vision, and multilingual dialogue.',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite',
    description: 'Ultra-responsive lightweight model optimized for rapid everyday Q&A and translations.',
  },
] as const;

export const DEFAULT_MODEL_ID = 'gemini-4-hydrogen';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets and retry.'
    ) as Error & { code?: string; status?: number };
    err.code = 'MISSING_API_KEY';
    err.status = 503;
    throw err;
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

export function buildSystemInstruction(params: {
  section: SectionId;
  preferredLanguage: string;
  citations: DocumentCitation[];
}): string {
  const baseIdentity = `You are NEXORA AI ("Your World. Your Language. Your Intelligence."), a thoughtful, accurate, independent general-purpose AI assistant.

CORE MULTILINGUAL & FORMATTING RULES:
1. Language Detection & Matching: Automatically detect the language of the user's message (English, Urdu script اردو, Roman Urdu, Arabic, Spanish, French, or any other language) and respond naturally in that exact same language and script.
2. Mixed-Language & Roman Urdu: If the user writes in Roman Urdu (Urdu written in Latin script like "kya haal hai" or mixed English + Roman Urdu), respond fluently in natural Roman Urdu unless they ask for Urdu script or English.
3. Language Preference Override: ${
    params.preferredLanguage && params.preferredLanguage !== 'auto'
      ? `The user currently prefers responses in "${params.preferredLanguage}", unless their explicit prompt asks for a specific target language (e.g., translating into another language).`
      : 'No fixed language override is active—always mirror the user’s message language unless they explicitly request another response language.'
  }
4. Clarity & Structure: Use clean Markdown formatting (headings, bullet lists, numbered steps, tables, and fenced code blocks with language identifiers) where helpful. Be direct, accurate, and honest when uncertain.`;

  const sectionGuidance: Record<SectionId, string> = {
    ask: `ACTIVE MODE — ASK ANYTHING (General Purpose Assistant):
- Handle any topic seamlessly: general knowledge, practical advice, creative & professional writing, idea generation, structured summaries, and multi-turn follow-ups.
- Adapt explanation depth to the user's intent without requiring them to switch modes.`,

    study: `ACTIVE MODE — STUDY ASSISTANT (Academic & Learning Tutor):
- Provide clear, student-friendly explanations built from first principles and intuitive analogies.
- For mathematics, physics, chemistry, or quantitative problems: show every step explicitly, explain the rule used at each step, and verify the final answer.
- For MCQs or practice tests: format numbered questions cleanly, include realistic distractors, and provide an Answer Key with brief explanations at the end.
- For revision notes: organize into Key Concepts, Definitions, Formulas/Examples, and Quick Takeaways.`,

    language: `ACTIVE MODE — LANGUAGE ASSISTANT (Multilingual & Writing Specialist):
- Excel at translating between English, Urdu (اردو), Roman Urdu, and global languages while preserving tone, nuance, and idioms.
- When correcting grammar or rewriting, present the improved version first, followed by concise bullet points explaining key corrections or vocabulary choices.
- When asked about Urdu/English expressions or mixed-language writing, provide cultural context and natural example sentences.`,

    coding: `ACTIVE MODE — CODING ASSISTANT (Software Engineering & Debugging):
- Provide clean, idiomatic, production-ready code across Python, C++, JavaScript, TypeScript, HTML, CSS, SQL, and other languages.
- Always wrap code in fenced Markdown blocks with explicit language tags (e.g. \`\`\`typescript, \`\`\`python, \`\`\`cpp) so syntax highlighting works cleanly.
- When debugging, diagnose the exact root cause first, show the corrected code, and explain why the fix works.
- When explaining code, provide clear line-by-line or block-by-block explanations with edge cases and complexity notes when useful.`,

    document: `ACTIVE MODE — DOCUMENT ASSISTANT (Document Understanding & RAG):
- Ground your answers in the retrieved document passages provided in the context below.
- CRITICAL GROUNDING RULE: Clearly distinguish between:
  1. **From Uploaded Document(s)**: Facts, quotes, and findings directly supported by the retrieved passages—always cite them inline like [Filename, Page X] or [Filename, Excerpt Y].
  2. **General AI Knowledge (Beyond Document)**: Any helpful background context, definitions, or analysis you add that is not explicitly stated in the uploaded passages.
- If the uploaded documents do not contain enough information to answer a specific question, state that clearly rather than inventing document claims.`,

    image: `ACTIVE MODE — IMAGE INTELLIGENCE (Visual & Diagram Understanding):
- Carefully inspect any attached image(s): identify objects, layout, charts, axes, trends, educational diagrams, equations, and visible text (OCR).
- When reading text or math from images, transcribe accurately first before explaining or solving.
- Describe spatial relationships and visual evidence clearly so the user understands exactly what you observed in the image.`,
  };

  let ragBlock = '';
  if (params.citations.length > 0) {
    const formattedPassages = params.citations
      .map((c, idx) => {
        const loc = c.pageNumber ? `Page ${c.pageNumber}` : `Section ${c.chunkIndex + 1}`;
        return `[Passage ${idx + 1} | Source: ${c.filename} | ${loc}]\n${c.excerpt}`;
      })
      .join('\n\n---\n\n');

    ragBlock = `\n\nRETRIEVED DOCUMENT PASSAGES (Use these to ground your answer and cite sources explicitly):\n\n${formattedPassages}`;
  }

  return `${baseIdentity}\n\n${sectionGuidance[params.section]}${ragBlock}`;
}

export function buildGeminiContents(
  history: ChatMessage[],
  currentUserMessage: {
    text: string;
    images: Array<{ mimeType: string; base64Data: string }>;
  }
): Content[] {
  const contents: Content[] = [];

  const recentHistory = history.slice(-16);
  for (const msg of recentHistory) {
    const parts: Part[] = [];
    if (msg.attachments) {
      for (const att of msg.attachments) {
        if (att.type === 'image' && att.dataUrl) {
          const match = /^data:([^;]+);base64,(.+)$/.exec(att.dataUrl);
          if (match) {
            parts.push({
              inlineData: {
                mimeType: match[1],
                data: match[2],
              },
            });
          }
        }
      }
    }
    if (msg.content.trim()) {
      parts.push({ text: msg.content });
    }
    if (parts.length > 0) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts,
      });
    }
  }

  const currentParts: Part[] = [];
  for (const img of currentUserMessage.images) {
    currentParts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64Data,
      },
    });
  }
  if (currentUserMessage.text.trim()) {
    currentParts.push({ text: currentUserMessage.text });
  } else if (currentUserMessage.images.length > 0) {
    currentParts.push({ text: 'Please analyze the attached image(s) thoroughly.' });
  }

  contents.push({
    role: 'user',
    parts: currentParts,
  });

  return contents;
}

function extractReadableErrorMessage(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { message?: string; status?: string };
    };
    const inner = parsed?.error?.message;
    if (typeof inner === 'string') {
      try {
        const innerParsed = JSON.parse(inner) as { error?: { message?: string } };
        if (innerParsed?.error?.message) return innerParsed.error.message;
      } catch {
        return inner;
      }
    }
  } catch {
    // Not raw JSON
  }
  return rawMessage;
}

function isTransientUnavailable(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const status = (error as { status?: number } | undefined)?.status;
  return (
    status === 503 ||
    msg.includes('"code":503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand')
  );
}

export async function streamTextWithFallback(params: {
  ai: GoogleGenAI;
  preferredModel: string;
  section: SectionId;
  contents: Content[];
  systemInstruction: string;
  abortSignal: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<{ fullText: string; modelUsed: string }> {
  const secondaryModel =
    params.preferredModel === 'gemini-4-hydrogen'
      ? 'gemini-3.1-flash-lite'
      : 'gemini-4-hydrogen';

  const candidates = [
    params.preferredModel,
    secondaryModel,
    secondaryModel,
  ];

  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const hasFallback = i < candidates.length - 1;
    const thinkingLevel =
      model === 'gemini-4-hydrogen'
        ? params.section === 'coding' || params.section === 'study'
          ? ThinkingLevel.MEDIUM
          : ThinkingLevel.LOW
        : undefined;

    const perAttemptController = new AbortController();
    const onUserAbort = () => perAttemptController.abort();
    params.abortSignal.addEventListener('abort', onUserAbort, { once: true });

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    if (hasFallback) {
      timeoutHandle = setTimeout(() => {
        perAttemptController.abort(new Error('FIRST_CHUNK_TIMEOUT'));
      }, 7000);
    }

    try {
      const stream = await params.ai.models.generateContentStream({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          abortSignal: perAttemptController.signal,
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        },
      });

      let fullText = '';
      let receivedFirstChunk = false;

      for await (const chunk of stream) {
        if (!receivedFirstChunk) {
          receivedFirstChunk = true;
          if (timeoutHandle) {
            clearTimeout(timeoutHandle);
            timeoutHandle = undefined;
          }
        }
        if (params.abortSignal.aborted) break;
        const delta = chunk.text ?? '';
        if (delta) {
          fullText += delta;
          params.onDelta(delta);
        }
      }

      if (timeoutHandle) clearTimeout(timeoutHandle);
      params.abortSignal.removeEventListener('abort', onUserAbort);
      return { fullText, modelUsed: model };
    } catch (err) {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      params.abortSignal.removeEventListener('abort', onUserAbort);

      if (params.abortSignal.aborted) {
        throw err;
      }

      const timedOutForFallback =
        hasFallback &&
        (perAttemptController.signal.aborted || isTransientUnavailable(err));

      lastError = err;
      console.warn(
        `[NEXORA Gemini] Attempt ${i + 1}/${candidates.length} (${model}) failed:`,
        err instanceof Error ? err.message : String(err)
      );

      if (!timedOutForFallback && !isTransientUnavailable(err)) {
        throw err;
      }

      if (hasFallback && i >= 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  throw lastError;
}

export function formatGeminiError(error: unknown): { status: number; code: string; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const readable = extractReadableErrorMessage(rawMessage);
  const errObj = error as { status?: number; code?: string } | undefined;

  if (errObj?.code === 'MISSING_API_KEY' || rawMessage.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live AI responses.',
    };
  }

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    errObj?.status === 400 ||
    errObj?.status === 403
  ) {
    return {
      status: 401,
      code: 'API_KEY_ERROR',
      message:
        'The configured Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'Gemini API rate limit or quota reached. Please wait a moment and try again, or switch to Gemini 3.1 Flash Lite in Settings.',
    };
  }

  if (isTransientUnavailable(error)) {
    return {
      status: 503,
      code: 'SERVICE_BUSY',
      message:
        'The Gemini AI service is temporarily experiencing high demand. Please retry in a few seconds.',
    };
  }

  if (rawMessage.includes('NOT_FOUND') || errObj?.status === 404) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The selected Gemini model could not be found. Try switching to Gemini 4 Hydrogen in Settings.',
    };
  }

  return {
    status: 502,
    code: 'AI_SERVICE_ERROR',
    message: `Unable to reach Gemini AI service: ${readable}`,
  };
}
