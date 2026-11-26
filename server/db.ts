import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppSettings,
  ChatMessage,
  ConversationSummary,
  DocumentCitation,
  MessageAttachment,
  SectionId,
  StoredDocument,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'nexora.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    section TEXT NOT NULL DEFAULT 'ask',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    attachments_json TEXT,
    citations_json TEXT,
    model TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
    ON messages(conversation_id, created_at);

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 1,
    char_count INTEGER NOT NULL DEFAULT 0,
    preview TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    page_number INTEGER,
    content TEXT NOT NULL,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_chunks_conversation
    ON document_chunks(conversation_id);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  preferredLanguage: 'auto',
  voiceRate: 1.0,
  voiceName: '',
  voiceInputLang: 'en-US',
  messageDensity: 'comfortable',
  showTimestamps: true,
  codeWrap: false,
  profileName: 'Explorer',
  profileRole: 'NEXORA Workspace',
  modelId: 'gemini-4-hydrogen',
};

const VALID_SECTIONS = new Set<string>(['ask', 'study', 'language', 'coding', 'document', 'image']);

export function normalizeSection(section: unknown): SectionId {
  if (typeof section === 'string' && VALID_SECTIONS.has(section)) {
    return section as SectionId;
  }
  return 'ask';
}

function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function listConversations(search?: string): ConversationSummary[] {
  const rawSearch = typeof search === 'string' ? search.trim() : '';
  const tokens = rawSearch
    ? rawSearch.split(/\s+/).filter((t) => t.length > 0).slice(0, 6)
    : [];

  let rows: Array<Record<string, unknown>>;

  if (tokens.length > 0) {
    // Require every keyword token to match either the conversation title, any message content, or any attached document filename
    const tokenClauses = tokens.map(
      () => `(
        c.title LIKE ? ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM messages m
          WHERE m.conversation_id = c.id AND m.content LIKE ? ESCAPE '\\'
        )
        OR EXISTS (
          SELECT 1 FROM documents d
          WHERE d.conversation_id = c.id AND d.filename LIKE ? ESCAPE '\\'
        )
      )`
    );

    const params: string[] = [];
    for (const token of tokens) {
      const pattern = `%${escapeLikePattern(token)}%`;
      params.push(pattern, pattern, pattern);
    }

    const sql = `
      SELECT
        c.id,
        c.title,
        c.section,
        c.created_at,
        c.updated_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
        (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
      FROM conversations c
      WHERE ${tokenClauses.join(' AND ')}
      ORDER BY c.updated_at DESC
      LIMIT 100
    `;
    rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        `
        SELECT
          c.id,
          c.title,
          c.section,
          c.created_at,
          c.updated_at,
          (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
          (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
        FROM conversations c
        ORDER BY c.updated_at DESC
        LIMIT 100
      `
      )
      .all() as Array<Record<string, unknown>>;
  }

  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    section: normalizeSection(row.section),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    messageCount: Number(row.message_count ?? 0),
    lastMessagePreview: row.last_message ? String(row.last_message).slice(0, 120) : null,
  }));
}

export function getConversation(id: string): ConversationSummary | null {
  const row = db
    .prepare(
      `SELECT
        c.id,
        c.title,
        c.section,
        c.created_at,
        c.updated_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
        (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
      FROM conversations c
      WHERE c.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    section: normalizeSection(row.section),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    messageCount: Number(row.message_count ?? 0),
    lastMessagePreview: row.last_message ? String(row.last_message).slice(0, 120) : null,
  };
}

export function createConversation(title: string, section: SectionId): ConversationSummary {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanTitle = title.trim().slice(0, 120) || 'New Conversation';
  const cleanSection = normalizeSection(section);

  db.prepare(
    'INSERT INTO conversations (id, title, section, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, cleanTitle, cleanSection, now, now);

  return {
    id,
    title: cleanTitle,
    section: cleanSection,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    lastMessagePreview: null,
  };
}

export function updateConversation(
  id: string,
  updates: { title?: string; section?: SectionId }
): ConversationSummary | null {
  const existing = getConversation(id);
  if (!existing) return null;

  const nextTitle =
    typeof updates.title === 'string' && updates.title.trim().length > 0
      ? updates.title.trim().slice(0, 120)
      : existing.title;
  const nextSection = updates.section ? normalizeSection(updates.section) : existing.section;
  const now = new Date().toISOString();

  db.prepare('UPDATE conversations SET title = ?, section = ?, updated_at = ? WHERE id = ?').run(
    nextTitle,
    nextSection,
    now,
    id
  );

  return getConversation(id);
}

export function touchConversation(id: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, id);
}

export function deleteConversation(id: string): boolean {
  const result = db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function clearAllConversations(): void {
  db.exec('DELETE FROM conversations;');
}

function safeParseJson<T>(raw: unknown): T | undefined {
  if (typeof raw !== 'string' || !raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

export function getMessagesForConversation(conversationId: string): ChatMessage[] {
  const rows = db
    .prepare(
      `SELECT id, conversation_id, role, content, attachments_json, citations_json, model, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at ASC`
    )
    .all(conversationId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    conversationId: String(row.conversation_id),
    role: row.role === 'user' ? 'user' : 'assistant',
    content: String(row.content),
    attachments: safeParseJson<MessageAttachment[]>(row.attachments_json),
    citations: safeParseJson<DocumentCitation[]>(row.citations_json),
    model: row.model ? String(row.model) : undefined,
    createdAt: String(row.created_at),
  }));
}

export function addMessage(params: {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: MessageAttachment[];
  citations?: DocumentCitation[];
  model?: string;
}): ChatMessage {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const attachmentsJson =
    params.attachments && params.attachments.length > 0
      ? JSON.stringify(params.attachments)
      : null;
  const citationsJson =
    params.citations && params.citations.length > 0 ? JSON.stringify(params.citations) : null;

  db.prepare(
    `INSERT INTO messages (id, conversation_id, role, content, attachments_json, citations_json, model, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.conversationId,
    params.role,
    params.content,
    attachmentsJson,
    citationsJson,
    params.model ?? null,
    createdAt
  );

  touchConversation(params.conversationId);

  return {
    id,
    conversationId: params.conversationId,
    role: params.role,
    content: params.content,
    attachments: params.attachments,
    citations: params.citations,
    model: params.model,
    createdAt,
  };
}

export function deleteLastAssistantMessage(conversationId: string): boolean {
  const lastMsg = db
    .prepare(
      `SELECT id, role FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(conversationId) as { id: string; role: string } | undefined;

  if (!lastMsg || lastMsg.role !== 'assistant') {
    return false;
  }

  db.prepare('DELETE FROM messages WHERE id = ?').run(lastMsg.id);
  return true;
}

export function clearMessagesInConversation(conversationId: string): void {
  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversationId);
  touchConversation(conversationId);
}

export function createDocumentWithChunks(params: {
  conversationId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  charCount: number;
  preview: string;
  chunks: Array<{ chunkIndex: number; pageNumber: number | null; content: string }>;
}): StoredDocument {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO documents (id, conversation_id, filename, mime_type, size_bytes, page_count, char_count, preview, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      params.conversationId,
      params.filename,
      params.mimeType,
      params.sizeBytes,
      params.pageCount,
      params.charCount,
      params.preview,
      createdAt
    );

    const insertChunk = db.prepare(
      `INSERT INTO document_chunks (id, document_id, conversation_id, chunk_index, page_number, content)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    for (const chunk of params.chunks) {
      insertChunk.run(
        crypto.randomUUID(),
        id,
        params.conversationId,
        chunk.chunkIndex,
        chunk.pageNumber,
        chunk.content
      );
    }

    touchConversation(params.conversationId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    id,
    conversationId: params.conversationId,
    filename: params.filename,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    pageCount: params.pageCount,
    charCount: params.charCount,
    chunkCount: params.chunks.length,
    preview: params.preview,
    createdAt,
  };
}

export function listDocumentsForConversation(conversationId: string): StoredDocument[] {
  const rows = db
    .prepare(
      `SELECT
        d.id,
        d.conversation_id,
        d.filename,
        d.mime_type,
        d.size_bytes,
        d.page_count,
        d.char_count,
        d.preview,
        d.created_at,
        (SELECT COUNT(*) FROM document_chunks dc WHERE dc.document_id = d.id) AS chunk_count
      FROM documents d
      WHERE d.conversation_id = ?
      ORDER BY d.created_at DESC`
    )
    .all(conversationId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    conversationId: String(row.conversation_id),
    filename: String(row.filename),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    pageCount: Number(row.page_count),
    charCount: Number(row.char_count),
    chunkCount: Number(row.chunk_count ?? 0),
    preview: String(row.preview ?? ''),
    createdAt: String(row.created_at),
  }));
}

export function getChunksForConversation(conversationId: string): Array<{
  id: string;
  documentId: string;
  filename: string;
  chunkIndex: number;
  pageNumber: number | null;
  content: string;
}> {
  const rows = db
    .prepare(
      `SELECT
        dc.id,
        dc.document_id,
        d.filename,
        dc.chunk_index,
        dc.page_number,
        dc.content
      FROM document_chunks dc
      JOIN documents d ON d.id = dc.document_id
      WHERE dc.conversation_id = ?
      ORDER BY d.created_at ASC, dc.chunk_index ASC`
    )
    .all(conversationId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    documentId: String(row.document_id),
    filename: String(row.filename),
    chunkIndex: Number(row.chunk_index),
    pageNumber: row.page_number === null || row.page_number === undefined ? null : Number(row.page_number),
    content: String(row.content),
  }));
}

export function deleteDocument(documentId: string): boolean {
  const result = db.prepare('DELETE FROM documents WHERE id = ?').run(documentId);
  return Number(result.changes) > 0;
}

export function getSettings(): AppSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };

  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) {
      try {
        merged[row.key] = JSON.parse(row.value);
      } catch {
        merged[row.key] = row.value;
      }
    }
  }

  return merged as unknown as AppSettings;
}

export function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next: AppSettings = {
    theme:
      partial.theme === 'light' || partial.theme === 'dark' ? partial.theme : current.theme,
    preferredLanguage:
      typeof partial.preferredLanguage === 'string' && partial.preferredLanguage.trim()
        ? partial.preferredLanguage.trim().slice(0, 60)
        : current.preferredLanguage,
    voiceRate:
      typeof partial.voiceRate === 'number' && partial.voiceRate >= 0.5 && partial.voiceRate <= 2.0
        ? Number(partial.voiceRate.toFixed(2))
        : current.voiceRate,
    voiceName:
      typeof partial.voiceName === 'string' ? partial.voiceName.slice(0, 120) : current.voiceName,
    voiceInputLang:
      typeof partial.voiceInputLang === 'string' && partial.voiceInputLang.trim()
        ? partial.voiceInputLang.trim().slice(0, 20)
        : current.voiceInputLang,
    messageDensity:
      partial.messageDensity === 'compact' || partial.messageDensity === 'comfortable'
        ? partial.messageDensity
        : current.messageDensity,
    showTimestamps:
      typeof partial.showTimestamps === 'boolean'
        ? partial.showTimestamps
        : current.showTimestamps,
    codeWrap: typeof partial.codeWrap === 'boolean' ? partial.codeWrap : current.codeWrap,
    profileName:
      typeof partial.profileName === 'string' && partial.profileName.trim()
        ? partial.profileName.trim().slice(0, 50)
        : current.profileName,
    profileRole:
      typeof partial.profileRole === 'string' && partial.profileRole.trim()
        ? partial.profileRole.trim().slice(0, 60)
        : current.profileRole,
    modelId:
      partial.modelId === 'gemini-4-hydrogen' || partial.modelId === 'gemini-3.1-flash-lite'
        ? partial.modelId
        : current.modelId,
  };

  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );

  for (const [k, v] of Object.entries(next)) {
    upsert.run(k, JSON.stringify(v));
  }

  return next;
}

export function exportAllData() {
  const conversations = listConversations();
  return {
    exportedAt: new Date().toISOString(),
    app: 'NEXORA AI',
    conversations: conversations.map((c) => ({
      ...c,
      messages: getMessagesForConversation(c.id),
      documents: listDocumentsForConversation(c.id),
    })),
  };
}

export function checkDatabaseHealth(): boolean {
  try {
    db.prepare('SELECT 1 AS ok').get();
    return true;
  } catch {
    return false;
  }
}
