import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Square,
  X,
} from 'lucide-react';
import type { PendingImageAttachment, SectionId, StoredDocument } from '../types.ts';
import { SECTION_MAP } from '../constants/sections.ts';
import { detectTextDirection } from '../utils/language.ts';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface ChatComposerProps {
  section: SectionId;
  inputValue: string;
  onInputChange: (val: string) => void;
  pendingImages: PendingImageAttachment[];
  onRemovePendingImage: (id: string) => void;
  onPickImages: (files: File[]) => void;
  onUploadDocuments: (files: File[]) => void;
  documents: StoredDocument[];
  isUploadingDoc: boolean;
  isStreaming: boolean;
  isOffline?: boolean;
  voiceInputLang: string;
  onSend: () => void;
  onStopStreaming: () => void;
  onErrorNotice: (msg: string) => void;
}

export function ChatComposer({
  section,
  inputValue,
  onInputChange,
  pendingImages,
  onRemovePendingImage,
  onPickImages,
  onUploadDocuments,
  documents,
  isUploadingDoc,
  isStreaming,
  isOffline = false,
  voiceInputLang,
  onSend,
  onStopStreaming,
  onErrorNotice,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseTextBeforeSpeechRef = useRef<string>('');

  const [isListening, setIsListening] = useState(false);

  const meta = SECTION_MAP[section];
  const inputDir = detectTextDirection(inputValue);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [inputValue]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const handleToggleVoiceInput = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      onErrorNotice(
        'Voice input is not supported in this browser. Try Chrome, Edge, or Safari, or type your message directly.'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = voiceInputLang || 'en-US';
      baseTextBeforeSpeechRef.current = inputValue.trim() ? `${inputValue.trim()} ` : '';

      recognition.onresult = (event: SpeechRecognitionResultEvent) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalTranscript += text;
          } else {
            interimTranscript += text;
          }
        }
        const combined = `${baseTextBeforeSpeechRef.current}${finalTranscript}${interimTranscript}`;
        onInputChange(combined);
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          onErrorNotice(
            'Microphone permission was denied. Please allow microphone access in your browser settings.'
          );
        } else if (ev.error !== 'aborted') {
          onErrorNotice(`Voice recognition error (${ev.error || 'unknown'}). You can edit or type manually.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      onErrorNotice('Unable to start voice recognition in this browser.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && !isOffline && (inputValue.trim() || pendingImages.length > 0)) {
        if (isListening) {
          recognitionRef.current?.stop();
          setIsListening(false);
        }
        onSend();
      }
    }
  };

  const handleFilesSelected = (files: File[]) => {
    const images: File[] = [];
    const docs: File[] = [];
    for (const f of files) {
      if (f.type.startsWith('image/')) {
        images.push(f);
      } else {
        docs.push(f);
      }
    }
    if (images.length > 0) onPickImages(images);
    if (docs.length > 0) onUploadDocuments(docs);
  };

  const handleQuickAction = (prefix: string) => {
    const next = inputValue.trim()
      ? prefix.endsWith(' ') || prefix.endsWith('\n')
        ? `${prefix}${inputValue}`
        : `${prefix}\n${inputValue}`
      : prefix;
    onInputChange(next);
    textareaRef.current?.focus();
  };

  const canSend =
    !isStreaming && !isOffline && (inputValue.trim().length > 0 || pendingImages.length > 0);

  return (
    <div className="shrink-0 border-t border-[var(--nx-border)] bg-[var(--nx-bg)]/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-colors duration-200 sm:px-6 sm:pb-4">
      <div className="mx-auto max-w-3xl">
        {/* Quick mode action buttons */}
        {meta.quickActions.length > 0 && (
          <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1">
            {meta.quickActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => handleQuickAction(action.promptPrefix)}
                className="rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-2.5 py-1 text-[11px] font-medium text-[var(--nx-muted)] transition-colors hover:border-[var(--nx-gold)]/70 hover:text-[var(--nx-heading)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
              >
                {action.label}
              </button>
            ))}
          </div>
        )}

        {/* Pending images & indexed document summary strip */}
        {(pendingImages.length > 0 || documents.length > 0 || isUploadingDoc) && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {pendingImages.map((img) => (
              <div
                key={img.id}
                className="group relative overflow-hidden rounded-xl border border-[var(--nx-gold)]/60 bg-[var(--nx-surface)]"
              >
                <img
                  src={img.dataUrl}
                  alt={img.name}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 object-cover"
                />
                <button
                  type="button"
                  onClick={() => onRemovePendingImage(img.id)}
                  className="absolute top-1 right-1 rounded-full bg-[var(--nx-bg)]/90 p-1 text-[var(--nx-text)] transition-colors hover:bg-[var(--nx-gold)] hover:text-[var(--nx-btn-ink)]"
                  aria-label={`Remove ${img.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}

            {documents.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--nx-heading)]">
                <FileText className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                <span className="tabular-nums">
                  {documents.length} {documents.length === 1 ? 'document' : 'documents'} active in context
                </span>
              </div>
            )}

            {isUploadingDoc && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--nx-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--nx-gold)]" />
                <span>Indexing document…</span>
              </div>
            )}
          </div>
        )}

        {/* Composer Card */}
        <div
          className={`flex items-end gap-1.5 sm:gap-2 rounded-2xl border bg-[var(--nx-surface)] p-2 transition-colors duration-200 nexora-card-shadow ${
            isListening
              ? 'border-[var(--nx-gold)] nexora-gold-glow'
              : 'border-[var(--nx-border)] focus-within:border-[var(--nx-gold)]/80'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.txt,.md,.markdown,.csv,.json,.py,.js,.ts,.tsx,.jsx,.html,.css,.sql,.cpp,.c,.h,.java"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files ? Array.from(e.target.files) : [];
              if (selected.length > 0) handleFilesSelected(selected);
              e.target.value = '';
            }}
          />

          {/* Attachment button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingDoc}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-heading)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
            aria-label="Attach image or document"
            title="Attach image or PDF/text document"
          >
            <Paperclip className="h-4.5 w-4.5" />
          </button>

          {/* Multiline Input */}
          <textarea
            ref={textareaRef}
            rows={1}
            dir={inputDir}
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isOffline
                ? 'Offline — connect to the internet for NEXORA AI responses'
                : isListening
                  ? 'Listening… speak now, then review or edit before sending'
                  : meta.placeholder
            }
            className="max-h-[180px] min-h-[40px] min-w-0 flex-1 resize-none bg-transparent py-2 text-base leading-relaxed text-[var(--nx-text)] placeholder:text-[var(--nx-muted)]/65 focus:outline-none sm:text-[15px]"
          />

          {/* Voice Input Button */}
          <button
            type="button"
            onClick={handleToggleVoiceInput}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
              isListening
                ? 'bg-[var(--nx-gold)] text-[var(--nx-btn-ink)]'
                : 'text-[var(--nx-muted)] hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-heading)]'
            }`}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            title={isListening ? 'Stop listening (review text before sending)' : 'Voice input'}
          >
            {isListening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>

          {/* Send / Stop Button */}
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--nx-gold)]/60 bg-[var(--nx-surface-alt)] px-3.5 text-xs font-semibold text-[var(--nx-heading)] transition-colors hover:bg-[var(--nx-bg)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
              aria-label="Stop generating response"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  recognitionRef.current?.stop();
                  setIsListening(false);
                }
                onSend();
              }}
              disabled={!canSend}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--nx-gold-soft)] to-[var(--nx-gold)] text-[var(--nx-btn-ink)] transition-all duration-150 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
              aria-label="Send message"
              title="Send message (Enter)"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-[var(--nx-muted)]/75">
          <span>Enter to send · Shift+Enter for new line</span>
          {isListening && (
            <span className="font-medium text-[var(--nx-heading)]">
              Microphone active — review text before sending
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
