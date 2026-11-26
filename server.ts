import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import {
  addMessage,
  checkDatabaseHealth,
  clearAllConversations,
  clearMessagesInConversation,
  createConversation,
  createDocumentWithChunks,
  deleteConversation,
  deleteDocument,
  deleteLastAssistantMessage,
  exportAllData,
  getConversation,
  getMessagesForConversation,
  getSettings,
  listConversations,
  listDocumentsForConversation,
  normalizeSection,
  updateConversation,
  updateSettings,
} from './server/db.ts';
import {
  AVAILABLE_MODELS,
  DEFAULT_MODEL_ID,
  buildGeminiContents,
  buildSystemInstruction,
  createGeminiClient,
  formatGeminiError,
  isGeminiConfigured,
  streamTextWithFallback,
} from './server/gemini.ts';
import { parseUploadedDocument, retrieveRelevantChunks } from './server/rag.ts';
import type { MessageAttachment, SectionId } from './src/types.ts';

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const eqArg = process.argv.find((arg) => arg.startsWith(prefix));
  return eqArg ? eqArg.slice(prefix.length) : undefined;
}

const cliPort = Number(parseCliArg('--port'));
const envPort = Number(process.env.PORT);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number.isFinite(envPort) && envPort > 0 && !(process.env.NODE_ENV !== 'production' && envPort === 8080)
      ? envPort
      : 3000;
const HOST = parseCliArg('--host') || process.env.HOST || '0.0.0.0';
const app = express();

app.use(express.json({ limit: '25mb' }));

const ALLOWED_DOC_EXTENSIONS = new Set([
  '.pdf',
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.json',
  '.py',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.html',
  '.css',
  '.sql',
  '.cpp',
  '.c',
  '.h',
  '.java',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ALLOWED_DOC_EXTENSIONS.has(ext) ||
      file.mimetype === 'application/pdf' ||
      file.mimetype.startsWith('text/')
    ) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Unsupported file format (${ext || file.mimetype}). Supported: PDF, TXT, MD, CSV, JSON, and source code files.`
        )
      );
    }
  },
});

function deriveTitle(promptText: string, attachmentsCount: number, section: SectionId): string {
  const cleaned = promptText.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 0) {
    return cleaned.length > 52 ? `${cleaned.slice(0, 49)}…` : cleaned;
  }
  if (attachmentsCount > 0) {
    return section === 'image' ? 'Image Analysis' : 'Document Analysis';
  }
  return 'New Conversation';
}

function writeSseEvent(res: express.Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// Health check
app.get('/api/health', (_req, res) => {
  const dbOk = checkDatabaseHealth();
  res.json({
    ok: dbOk,
    database: dbOk ? 'connected' : 'error',
    geminiConfigured: isGeminiConfigured(),
    defaultModel: DEFAULT_MODEL_ID,
    availableModels: AVAILABLE_MODELS,
  });
});

// Conversations CRUD
app.get('/api/conversations', (req, res) => {
  const search = typeof req.query.q === 'string' ? req.query.q : undefined;
  const conversations = listConversations(search);
  res.json({ conversations });
});

app.post('/api/conversations', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title : 'New Conversation';
  const section = normalizeSection(req.body?.section);
  const conversation = createConversation(title, section);
  res.status(201).json({ conversation });
});

app.get('/api/conversations/:id', (req, res) => {
  const conversation = getConversation(req.params.id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const messages = getMessagesForConversation(conversation.id);
  const documents = listDocumentsForConversation(conversation.id);
  res.json({ conversation, messages, documents });
});

app.patch('/api/conversations/:id', (req, res) => {
  const updated = updateConversation(req.params.id, {
    title: typeof req.body?.title === 'string' ? req.body.title : undefined,
    section: req.body?.section ? normalizeSection(req.body.section) : undefined,
  });
  if (!updated) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ conversation: updated });
});

app.delete('/api/conversations/:id', (req, res) => {
  const deleted = deleteConversation(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.delete('/api/conversations', (_req, res) => {
  clearAllConversations();
  res.json({ cleared: true });
});

app.post('/api/conversations/:id/clear', (req, res) => {
  const conversation = getConversation(req.params.id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  clearMessagesInConversation(conversation.id);
  res.json({ cleared: true });
});

app.get('/api/export', (_req, res) => {
  const payload = exportAllData();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="nexora-ai-history.json"');
  res.json(payload);
});

// Document Upload & Indexing (RAG)
app.post('/api/documents/upload', (req, res) => {
  upload.array('files', 5)(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
      return;
    }

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No files were uploaded.' });
      return;
    }

    let conversationId =
      typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';
    const section = normalizeSection(req.body?.section ?? 'document');

    let conversation = conversationId ? getConversation(conversationId) : null;
    if (!conversation) {
      const firstFileName = path.basename(files[0].originalname).slice(0, 48);
      conversation = createConversation(`Document: ${firstFileName}`, section);
      conversationId = conversation.id;
    }

    try {
      const uploadedDocs = [];
      for (const file of files) {
        const safeFilename = path.basename(file.originalname).replace(/[^\w.\- ()]/g, '_');
        const parsed = await parseUploadedDocument(file.buffer, safeFilename, file.mimetype);
        const doc = createDocumentWithChunks({
          conversationId: conversation.id,
          filename: safeFilename,
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: file.size,
          pageCount: parsed.pageCount,
          charCount: parsed.charCount,
          preview: parsed.preview,
          chunks: parsed.chunks,
        });
        uploadedDocs.push(doc);
      }

      const documents = listDocumentsForConversation(conversation.id);
      res.status(201).json({
        conversation,
        uploaded: uploadedDocs,
        documents,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract document text.';
      res.status(400).json({ error: msg });
    }
  });
});

app.delete('/api/documents/:id', (req, res) => {
  const ok = deleteDocument(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.json({ deleted: true });
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json({ settings: getSettings() });
});

app.put('/api/settings', (req, res) => {
  const updated = updateSettings(req.body ?? {});
  res.json({ settings: updated });
});

// Streaming Chat Endpoint (SSE)
app.post('/api/chat/stream', async (req, res) => {
  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const requestedSection = normalizeSection(req.body?.section);
  const languageOverride =
    typeof req.body?.languageOverride === 'string' ? req.body.languageOverride.trim() : '';
  const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];

  const validImages: Array<{
    id: string;
    name: string;
    mimeType: string;
    sizeBytes: number;
    base64Data: string;
    dataUrl: string;
  }> = [];

  for (const img of rawImages.slice(0, 4)) {
    if (
      img &&
      typeof img.mimeType === 'string' &&
      img.mimeType.startsWith('image/') &&
      typeof img.base64Data === 'string' &&
      img.base64Data.length > 0 &&
      img.base64Data.length < 14_000_000
    ) {
      validImages.push({
        id: typeof img.id === 'string' ? img.id : crypto.randomUUID(),
        name: typeof img.name === 'string' ? path.basename(img.name).slice(0, 120) : 'image.png',
        mimeType: img.mimeType,
        sizeBytes: typeof img.sizeBytes === 'number' ? img.sizeBytes : 0,
        base64Data: img.base64Data,
        dataUrl:
          typeof img.dataUrl === 'string'
            ? img.dataUrl
            : `data:${img.mimeType};base64,${img.base64Data}`,
      });
    }
  }

  if (!rawMessage && validImages.length === 0) {
    res.status(400).json({ error: 'Please enter a message or attach an image.' });
    return;
  }

  let conversationId =
    typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';
  let conversation = conversationId ? getConversation(conversationId) : null;

  if (!conversation) {
    const title = deriveTitle(rawMessage, validImages.length, requestedSection);
    conversation = createConversation(title, requestedSection);
    conversationId = conversation.id;
  } else {
    const existingMessages = getMessagesForConversation(conversation.id);
    if (existingMessages.length === 0 && (conversation.title === 'New Conversation' || conversation.title.startsWith('Document:'))) {
      const nextTitle = deriveTitle(rawMessage, validImages.length, requestedSection);
      conversation = updateConversation(conversation.id, {
        title: nextTitle,
        section: requestedSection,
      }) ?? conversation;
    } else if (conversation.section !== requestedSection) {
      conversation = updateConversation(conversation.id, {
        section: requestedSection,
      }) ?? conversation;
    }
  }

  const historyBeforeUser = getMessagesForConversation(conversation.id);
  const userAttachments: MessageAttachment[] = validImages.map((img) => ({
    id: img.id,
    type: 'image',
    name: img.name,
    mimeType: img.mimeType,
    sizeBytes: img.sizeBytes,
    dataUrl: img.dataUrl,
  }));

  const userMessage = addMessage({
    conversationId: conversation.id,
    role: 'user',
    content: rawMessage || 'Analyze the attached image(s).',
    attachments: userAttachments,
  });

  // Set up SSE headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const settings = getSettings();
  const effectiveLang =
    languageOverride && languageOverride !== 'auto'
      ? languageOverride
      : settings.preferredLanguage;

  // Retrieve relevant RAG chunks if conversation has uploaded documents
  const citations = retrieveRelevantChunks(
    conversation.id,
    rawMessage || 'summarize document key points',
    6
  );

  const modelId = settings.modelId || DEFAULT_MODEL_ID;

  writeSseEvent(res, 'meta', {
    conversation,
    userMessage,
    citations,
    model: modelId,
  });

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const ai = createGeminiClient();
    const systemInstruction = buildSystemInstruction({
      section: requestedSection,
      preferredLanguage: effectiveLang,
      citations,
    });

    const contents = buildGeminiContents(historyBeforeUser, {
      text: rawMessage,
      images: validImages.map((img) => ({
        mimeType: img.mimeType,
        base64Data: img.base64Data,
      })),
    });

    const { fullText, modelUsed } = await streamTextWithFallback({
      ai,
      preferredModel: modelId,
      section: requestedSection,
      contents,
      systemInstruction,
      abortSignal: abortController.signal,
      onDelta: (delta) => {
        writeSseEvent(res, 'delta', { text: delta });
      },
    });

    if (!abortController.signal.aborted) {
      const assistantMessage = addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: fullText.trim() || 'I could not generate a response. Please try rephrasing your question.',
        citations: citations.length > 0 ? citations : undefined,
        model: modelUsed,
      });

      const refreshedConversation = getConversation(conversation.id) ?? conversation;
      writeSseEvent(res, 'done', {
        conversation: refreshedConversation,
        assistantMessage,
      });
    }
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    writeSseEvent(res, 'error', formatted);
    res.end();
  }
});

// Regenerate last assistant response (SSE)
app.post('/api/chat/regenerate', async (req, res) => {
  const conversationId =
    typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';
  const requestedSection = normalizeSection(req.body?.section);
  const languageOverride =
    typeof req.body?.languageOverride === 'string' ? req.body.languageOverride.trim() : '';

  const conversation = conversationId ? getConversation(conversationId) : null;
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  deleteLastAssistantMessage(conversation.id);
  const messages = getMessagesForConversation(conversation.id);
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');

  if (!lastUserMsg) {
    res.status(400).json({ error: 'No user prompt found to regenerate from.' });
    return;
  }

  const historyBeforeLastUser = messages.slice(0, messages.lastIndexOf(lastUserMsg));
  const lastUserImages: Array<{ mimeType: string; base64Data: string }> = [];
  if (lastUserMsg.attachments) {
    for (const att of lastUserMsg.attachments) {
      if (att.type === 'image' && att.dataUrl) {
        const match = /^data:([^;]+);base64,(.+)$/.exec(att.dataUrl);
        if (match) {
          lastUserImages.push({ mimeType: match[1], base64Data: match[2] });
        }
      }
    }
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const settings = getSettings();
  const effectiveLang =
    languageOverride && languageOverride !== 'auto'
      ? languageOverride
      : settings.preferredLanguage;
  const citations = retrieveRelevantChunks(conversation.id, lastUserMsg.content, 6);
  const modelId = settings.modelId || DEFAULT_MODEL_ID;

  writeSseEvent(res, 'meta', {
    conversation,
    citations,
    model: modelId,
  });

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const ai = createGeminiClient();
    const systemInstruction = buildSystemInstruction({
      section: requestedSection,
      preferredLanguage: effectiveLang,
      citations,
    });

    const contents = buildGeminiContents(historyBeforeLastUser, {
      text: lastUserMsg.content,
      images: lastUserImages,
    });

    const { fullText, modelUsed } = await streamTextWithFallback({
      ai,
      preferredModel: modelId,
      section: requestedSection,
      contents,
      systemInstruction,
      abortSignal: abortController.signal,
      onDelta: (delta) => {
        writeSseEvent(res, 'delta', { text: delta });
      },
    });

    if (!abortController.signal.aborted) {
      const assistantMessage = addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: fullText.trim() || 'Unable to regenerate response.',
        citations: citations.length > 0 ? citations : undefined,
        model: modelUsed,
      });

      const refreshedConversation = getConversation(conversation.id) ?? conversation;
      writeSseEvent(res, 'done', {
        conversation: refreshedConversation,
        assistantMessage,
      });
    }
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    writeSseEvent(res, 'error', formatted);
    res.end();
  }
});

async function startServer() {
  let viteServer: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    // Serve a self-unregistering cleanup worker for /dev-sw.js so any browser
    // that previously installed the old dev service worker updates, unregisters it,
    // clears its stale offline.html precache, and reloads the live Preview app.
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      res.send(`self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(
        keys
          .filter(function (key) { return key.indexOf('workbox-precache') !== -1; })
          .map(function (key) { return caches.delete(key); })
      );
    } catch (e) {}
    try {
      await self.registration.unregister();
    } catch (e) {}
    try {
      var clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (var i = 0; i < clients.length; i++) {
        try {
          await clients[i].navigate(clients[i].url);
        } catch (e) {}
      }
    } catch (e) {}
  })());
});
`);
    });

    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: hmrDisabled ? false : undefined,
          ws: hmrDisabled ? false : undefined,
          watch: hmrDisabled ? null : undefined,
        },
        appType: 'spa',
      }).then((vite) => {
        viteServer = vite;
        return vite;
      })
    );

    // Attach middleware synchronously so Express binds port 3000 immediately,
    // while incoming frontend requests await Vite initialization if needed.
    app.use((req, res, next) => {
      viteReady
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*path', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`NEXORA AI server running at http://${HOST}:${PORT}`);
  });

  const shutdown = async () => {
    httpServer.close();
    if (viteServer) {
      await viteServer.close().catch(() => {});
    }
    process.exit(0);
  };

  process.once('SIGTERM', () => void shutdown());
  process.once('SIGINT', () => void shutdown());
}

startServer().catch((err) => {
  console.error('Failed to start NEXORA AI server:', err);
  process.exit(1);
});
