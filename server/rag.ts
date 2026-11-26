import type { DocumentCitation } from '../src/types.ts';
import { getChunksForConversation } from './db.ts';

const CHUNK_SIZE = 950;
const CHUNK_OVERLAP = 160;

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'or', 'in', 'to', 'of', 'for',
  'with', 'as', 'by', 'from', 'that', 'this', 'it', 'are', 'was', 'were', 'be', 'been',
  'what', 'when', 'where', 'who', 'why', 'how', 'can', 'could', 'would', 'should',
  'about', 'into', 'than', 'then', 'there', 'their', 'they', 'have', 'has', 'had',
  'does', 'did', 'will', 'your', 'you', 'please', 'explain', 'tell', 'me', 'give',
]);

export interface ParsedDocumentResult {
  pageCount: number;
  charCount: number;
  preview: string;
  chunks: Array<{ chunkIndex: number; pageNumber: number | null; content: string }>;
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitIntoChunks(
  text: string,
  pageNumber: number | null,
  startIndex: number
): Array<{ chunkIndex: number; pageNumber: number | null; content: string }> {
  const normalized = cleanText(text);
  if (!normalized) return [];

  const chunks: Array<{ chunkIndex: number; pageNumber: number | null; content: string }> = [];
  let cursor = 0;
  let index = startIndex;

  while (cursor < normalized.length) {
    let end = Math.min(cursor + CHUNK_SIZE, normalized.length);

    if (end < normalized.length) {
      const lastParagraph = normalized.lastIndexOf('\n\n', end);
      const lastSentence = normalized.lastIndexOf('. ', end);
      const lastSpace = normalized.lastIndexOf(' ', end);

      if (lastParagraph > cursor + CHUNK_SIZE * 0.55) {
        end = lastParagraph;
      } else if (lastSentence > cursor + CHUNK_SIZE * 0.55) {
        end = lastSentence + 1;
      } else if (lastSpace > cursor + CHUNK_SIZE * 0.5) {
        end = lastSpace;
      }
    }

    const slice = normalized.slice(cursor, end).trim();
    if (slice.length > 0) {
      chunks.push({
        chunkIndex: index++,
        pageNumber,
        content: slice,
      });
    }

    if (end >= normalized.length) break;
    cursor = Math.max(end - CHUNK_OVERLAP, cursor + 1);
  }

  return chunks;
}

export async function parseUploadedDocument(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<ParsedDocumentResult> {
  const lower = filename.toLowerCase();
  const isPdf = mimeType === 'application/pdf' || lower.endsWith('.pdf');

  if (isPdf) {
    const { extractText } = await import('unpdf');
    const uint8 = new Uint8Array(buffer);
    const extracted = await extractText(uint8, { mergePages: false });
    const rawPages = Array.isArray(extracted.text)
      ? extracted.text
      : [String(extracted.text ?? '')];

    const pageCount = Math.max(extracted.totalPages || rawPages.length, 1);
    const allChunks: Array<{ chunkIndex: number; pageNumber: number | null; content: string }> = [];
    let fullText = '';

    for (let i = 0; i < rawPages.length; i++) {
      const pageText = cleanText(rawPages[i] ?? '');
      if (!pageText) continue;
      fullText += (fullText ? '\n\n' : '') + pageText;
      const pageChunks = splitIntoChunks(pageText, i + 1, allChunks.length);
      allChunks.push(...pageChunks);
    }

    if (allChunks.length === 0) {
      throw new Error(
        'No readable text could be extracted from this PDF. If it is a scanned image PDF, try uploading page screenshots in Image Intelligence.'
      );
    }

    return {
      pageCount,
      charCount: fullText.length,
      preview: fullText.slice(0, 240),
      chunks: allChunks,
    };
  }

  const decoded = cleanText(buffer.toString('utf8'));
  if (!decoded) {
    throw new Error('The uploaded document appears to be empty.');
  }

  const chunks = splitIntoChunks(decoded, null, 0);
  return {
    pageCount: 1,
    charCount: decoded.length,
    preview: decoded.slice(0, 240),
    chunks,
  };
}

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^\p{L}\p{N}_]+/u)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function retrieveRelevantChunks(
  conversationId: string,
  query: string,
  topK = 6
): DocumentCitation[] {
  const chunks = getChunksForConversation(conversationId);
  if (chunks.length === 0) return [];

  const queryTokens = tokenize(query);
  const normalizedQuery = query.toLowerCase().trim();

  // Check if user is asking for broad document-level tasks (summary, overview, key points)
  const isBroadQuery =
    /\b(summar|overview|key points|main idea|notes|outline|glossary|definitions|everything|explain this document|khulasa|mukhtasar)\b/i.test(
      normalizedQuery
    ) || queryTokens.length === 0;

  // Compute IDF weights across conversation chunks
  const docFreq = new Map<string, number>();
  const chunkTokensList = chunks.map((chunk) => {
    const tokens = tokenize(chunk.content);
    const unique = new Set(tokens);
    for (const t of unique) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
    return tokens;
  });

  const N = chunks.length;
  const scored = chunks.map((chunk, idx) => {
    const tokens = chunkTokensList[idx];
    const tfMap = new Map<string, number>();
    for (const t of tokens) {
      tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
    }

    let score = 0;
    for (const qt of queryTokens) {
      const tf = tfMap.get(qt) ?? 0;
      if (tf > 0) {
        const df = docFreq.get(qt) ?? 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        score += (1 + Math.log(tf)) * idf;
      }
    }

    // Exact phrase boost
    if (normalizedQuery.length >= 4 && chunk.content.toLowerCase().includes(normalizedQuery)) {
      score += 4.0;
    }

    // Slight positional boost for early chunks when broad summary is asked
    if (isBroadQuery) {
      score += Math.max(0, 1.5 - chunk.chunkIndex * 0.08);
    }

    return {
      chunk,
      score: Number(score.toFixed(3)),
    };
  });

  scored.sort((a, b) => b.score - a.score || a.chunk.chunkIndex - b.chunk.chunkIndex);

  // If broad summary and we have many chunks, sample evenly across documents too
  let selected = scored.slice(0, topK);
  if (isBroadQuery && chunks.length > topK) {
    const step = Math.max(1, Math.floor(chunks.length / topK));
    const sampled: typeof scored = [];
    const seen = new Set<string>();
    for (let i = 0; i < chunks.length && sampled.length < topK; i += step) {
      const item = scored.find((s) => s.chunk.id === chunks[i].id);
      if (item && !seen.has(item.chunk.id)) {
        seen.add(item.chunk.id);
        sampled.push(item);
      }
    }
    for (const s of scored) {
      if (sampled.length >= topK) break;
      if (!seen.has(s.chunk.id)) {
        seen.add(s.chunk.id);
        sampled.push(s);
      }
    }
    selected = sampled;
  }

  return selected.map((item) => ({
    documentId: item.chunk.documentId,
    filename: item.chunk.filename,
    chunkIndex: item.chunk.chunkIndex,
    pageNumber: item.chunk.pageNumber,
    excerpt: item.chunk.content,
    score: item.score,
  }));
}
