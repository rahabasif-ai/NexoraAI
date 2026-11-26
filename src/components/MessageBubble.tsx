import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types.ts';
import { detectTextDirection, formatTimestamp } from '../utils/language.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { NexoraLogo } from './NexoraLogo.tsx';

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  isLastAssistant?: boolean;
  isSpeaking?: boolean;
  showTimestamps?: boolean;
  compact?: boolean;
  codeWrap?: boolean;
  onToggleSpeak: (message: ChatMessage) => void;
  onRegenerate?: () => void;
}

export function MessageBubble({
  message,
  isStreaming = false,
  isLastAssistant = false,
  isSpeaking = false,
  showTimestamps = true,
  compact = false,
  codeWrap = false,
  onToggleSpeak,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [showCitations, setShowCitations] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);

  const isUser = message.role === 'user';
  const dir = detectTextDirection(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (isUser) {
    return (
      <div className={`flex justify-end ${compact ? 'py-1.5' : 'py-2.5'}`}>
        <div className="max-w-[85%] sm:max-w-[76%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.type === 'image' && att.dataUrl ? (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setPreviewImage({ src: att.dataUrl!, name: att.name })}
                    className="group overflow-hidden rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] transition-colors hover:border-[var(--nx-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
                  >
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="h-36 w-auto max-w-[220px] object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-3 py-1.5 text-xs text-[var(--nx-muted)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                    <span className="max-w-[180px] truncate">{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}

          <div
            dir={dir}
            className="rounded-2xl rounded-br-md border border-[var(--nx-gold)]/35 bg-[var(--nx-surface)] px-4 py-3 text-[15px] leading-[1.65] text-[var(--nx-text)] nexora-card-shadow transition-colors duration-200"
          >
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>

          {showTimestamps && (
            <div className="mt-1 flex justify-end px-1 text-[11px] text-[var(--nx-muted)]/75 tabular-nums">
              {formatTimestamp(message.createdAt)}
            </div>
          )}
        </div>

        {previewImage && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
            onClick={() => setPreviewImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label={previewImage.name}
          >
            <div
              className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-[var(--nx-border)] bg-[var(--nx-surface)] p-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-3 py-2">
                <span className="truncate text-sm font-medium text-[var(--nx-text)]">
                  {previewImage.name}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="rounded-lg p-1.5 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-text)]"
                  aria-label="Close image preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <img
                src={previewImage.src}
                alt={previewImage.name}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Assistant Message
  const citations = message.citations ?? [];

  return (
    <div className={`flex items-start gap-3 sm:gap-4 ${compact ? 'py-2' : 'py-3'}`}>
      <div className="mt-0.5 shrink-0">
        <NexoraLogo size={30} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2 text-xs text-[var(--nx-muted)]">
          <span className="font-heading font-semibold text-[var(--nx-heading)]">NEXORA AI</span>
          {showTimestamps && message.createdAt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatTimestamp(message.createdAt)}</span>
            </>
          )}
          {isStreaming && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--nx-gold)]">Generating response…</span>
            </>
          )}
        </div>

        <div className="rounded-2xl rounded-tl-md border border-[var(--nx-border)] bg-[var(--nx-surface)] px-4 py-3.5 transition-colors duration-200 sm:px-5 sm:py-4">
          {message.content ? (
            <MarkdownRenderer content={message.content} codeWrap={codeWrap} />
          ) : (
            <div className="flex items-center gap-2 py-1 text-sm text-[var(--nx-muted)]">
              <span>Thinking through your request…</span>
            </div>
          )}

          {citations.length > 0 && (
            <div className="mt-4 border-t border-[var(--nx-border)] pt-3">
              <button
                type="button"
                onClick={() => setShowCitations((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded text-xs font-medium text-[var(--nx-heading)] transition-colors hover:text-[var(--nx-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
              >
                <FileText className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                <span>
                  Document Grounding ({citations.length} retrieved{' '}
                  {citations.length === 1 ? 'passage' : 'passages'})
                </span>
                {showCitations ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showCitations && (
                <div className="mt-2.5 space-y-2">
                  {citations.map((c, idx) => (
                    <div
                      key={`${c.documentId}-${c.chunkIndex}-${idx}`}
                      className="rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)]/85 p-3 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-[var(--nx-heading)]">
                        <span className="truncate font-medium">{c.filename}</span>
                        <span className="shrink-0 text-[var(--nx-muted)] tabular-nums">
                          {c.pageNumber ? `Page ${c.pageNumber}` : `Section ${c.chunkIndex + 1}`}
                        </span>
                      </div>
                      <p className="line-clamp-3 leading-relaxed text-[var(--nx-muted)]">{c.excerpt}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {!isStreaming && message.content && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleSpeak(message)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
                isSpeaking
                  ? 'border border-[var(--nx-gold)]/45 bg-[var(--nx-gold)]/20 text-[var(--nx-heading)]'
                  : 'text-[var(--nx-muted)] hover:bg-[var(--nx-surface)] hover:text-[var(--nx-text)]'
              }`}
              aria-label={isSpeaking ? 'Stop reading response' : 'Listen to response'}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Listen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
              aria-label="Copy AI response"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--nx-heading)]" />
                  <span className="text-[var(--nx-heading)]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {isLastAssistant && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
                aria-label="Regenerate response"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
