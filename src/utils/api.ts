import type {
  AppSettings,
  ChatMessage,
  ConversationSummary,
  DocumentCitation,
  HealthStatus,
  PendingImageAttachment,
  SectionId,
  StoredDocument,
} from '../types.ts';

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  return handleJson<HealthStatus>(res);
}

export async function fetchConversations(search?: string): Promise<ConversationSummary[]> {
  const url = search?.trim()
    ? `/api/conversations?q=${encodeURIComponent(search.trim())}`
    : '/api/conversations';
  const res = await fetch(url);
  const data = await handleJson<{ conversations: ConversationSummary[] }>(res);
  return data.conversations;
}

export async function createConversationApi(
  title: string,
  section: SectionId
): Promise<ConversationSummary> {
  const res = await fetch('/api/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, section }),
  });
  const data = await handleJson<{ conversation: ConversationSummary }>(res);
  return data.conversation;
}

export async function fetchConversationDetail(id: string): Promise<{
  conversation: ConversationSummary;
  messages: ChatMessage[];
  documents: StoredDocument[];
}> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`);
  return handleJson(res);
}

export async function updateConversationApi(
  id: string,
  updates: { title?: string; section?: SectionId }
): Promise<ConversationSummary> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await handleJson<{ conversation: ConversationSummary }>(res);
  return data.conversation;
}

export async function deleteConversationApi(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await handleJson(res);
}

export async function clearAllConversationsApi(): Promise<void> {
  const res = await fetch('/api/conversations', { method: 'DELETE' });
  await handleJson(res);
}

export async function clearConversationMessagesApi(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}/clear`, {
    method: 'POST',
  });
  await handleJson(res);
}

export async function uploadDocumentsApi(
  files: File[],
  conversationId: string | null,
  section: SectionId
): Promise<{
  conversation: ConversationSummary;
  uploaded: StoredDocument[];
  documents: StoredDocument[];
}> {
  const formData = new FormData();
  if (conversationId) {
    formData.append('conversationId', conversationId);
  }
  formData.append('section', section);
  for (const f of files) {
    formData.append('files', f);
  }

  const res = await fetch('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
  return handleJson(res);
}

export async function deleteDocumentApi(id: string): Promise<void> {
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await handleJson(res);
}

export async function fetchSettingsApi(): Promise<AppSettings> {
  const res = await fetch('/api/settings');
  const data = await handleJson<{ settings: AppSettings }>(res);
  return data.settings;
}

export async function updateSettingsApi(partial: Partial<AppSettings>): Promise<AppSettings> {
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
  const data = await handleJson<{ settings: AppSettings }>(res);
  return data.settings;
}

export interface StreamHandlers {
  onMeta?: (meta: {
    conversation: ConversationSummary;
    userMessage?: ChatMessage;
    citations: DocumentCitation[];
    model: string;
  }) => void;
  onDelta: (text: string) => void;
  onDone: (payload: {
    conversation: ConversationSummary;
    assistantMessage: ChatMessage;
  }) => void;
  onError: (err: { status?: number; code?: string; message: string }) => void;
}

async function consumeSseResponse(
  res: Response,
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    handlers.onError({
      status: res.status,
      message:
        typeof (payload as { error?: unknown }).error === 'string'
          ? (payload as { error: string }).error
          : `Server returned status ${res.status}`,
    });
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    handlers.onError({ message: 'Streaming is not supported in this browser environment.' });
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'meta' && handlers.onMeta) {
      handlers.onMeta(
        parsed as {
          conversation: ConversationSummary;
          userMessage?: ChatMessage;
          citations: DocumentCitation[];
          model: string;
        }
      );
    } else if (eventName === 'delta') {
      const text = (parsed as { text?: string }).text ?? '';
      if (text) handlers.onDelta(text);
    } else if (eventName === 'done') {
      handlers.onDone(
        parsed as { conversation: ConversationSummary; assistantMessage: ChatMessage }
      );
    } else if (eventName === 'error') {
      handlers.onError(parsed as { status?: number; code?: string; message: string });
    }
  };

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        break;
      }
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary).trim();
        buffer = buffer.slice(boundary + 2);
        if (block) {
          dispatchBlock(block);
        }
        boundary = buffer.indexOf('\n\n');
      }
    }

    if (buffer.trim()) {
      dispatchBlock(buffer.trim());
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return;
    handlers.onError({
      message: err instanceof Error ? err.message : 'Stream connection interrupted.',
    });
  }
}

export async function streamChat(
  params: {
    conversationId: string | null;
    section: SectionId;
    message: string;
    languageOverride: string;
    images: PendingImageAttachment[];
  },
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      conversationId: params.conversationId,
      section: params.section,
      message: params.message,
      languageOverride: params.languageOverride,
      images: params.images.map((img) => ({
        id: img.id,
        name: img.name,
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        base64Data: img.base64Data,
        dataUrl: img.dataUrl,
      })),
    }),
  });

  await consumeSseResponse(res, handlers, signal);
}

export async function streamRegenerate(
  params: {
    conversationId: string;
    section: SectionId;
    languageOverride: string;
  },
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/chat/regenerate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(params),
  });

  await consumeSseResponse(res, handlers, signal);
}
