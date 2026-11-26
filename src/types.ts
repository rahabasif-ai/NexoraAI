export type SectionId =
  | 'ask'
  | 'study'
  | 'language'
  | 'coding'
  | 'document'
  | 'image';

export interface MessageAttachment {
  id: string;
  type: 'image' | 'document';
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  documentId?: string;
  pageCount?: number;
}

export interface DocumentCitation {
  documentId: string;
  filename: string;
  chunkIndex: number;
  pageNumber: number | null;
  excerpt: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: MessageAttachment[];
  citations?: DocumentCitation[];
  model?: string;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  section: SectionId;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessagePreview: string | null;
}

export interface StoredDocument {
  id: string;
  conversationId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  charCount: number;
  chunkCount: number;
  preview: string;
  createdAt: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  preferredLanguage: string;
  voiceRate: number;
  voiceName: string;
  voiceInputLang: string;
  messageDensity: 'comfortable' | 'compact';
  showTimestamps: boolean;
  codeWrap: boolean;
  profileName: string;
  profileRole: string;
  modelId: string;
}

export interface HealthStatus {
  ok: boolean;
  database: 'connected' | 'error';
  geminiConfigured: boolean;
  defaultModel: string;
  availableModels: Array<{ id: string; label: string; description: string }>;
}

export interface PendingImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  dataUrl: string;
}
