import React, { useRef, useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import type { StoredDocument } from '../types.ts';
import { formatBytes } from '../utils/language.ts';

interface DocumentPanelProps {
  documents: StoredDocument[];
  isUploading: boolean;
  onUploadFiles: (files: File[]) => void;
  onDeleteDocument: (id: string) => void;
}

export function DocumentPanel({
  documents,
  isUploading,
  onUploadFiles,
  onDeleteDocument,
}: DocumentPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length > 0) {
      onUploadFiles(dropped);
    }
  };

  return (
    <div className="mb-4 rounded-2xl border border-[var(--nx-border)] bg-[var(--nx-surface)]/85 p-4 transition-colors duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-sm font-semibold text-[var(--nx-heading)]">
            Indexed Knowledge Documents
          </h3>
          <p className="mt-0.5 text-xs text-[var(--nx-muted)]">
            Upload PDF, TXT, Markdown, CSV, JSON, or code files. Answers cite exact retrieved passages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--nx-gold)]/50 bg-[var(--nx-gold)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--nx-heading)] transition-colors hover:bg-[var(--nx-gold)]/25 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
        >
          {isUploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Indexing…</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Document</span>
            </>
          )}
        </button>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.markdown,.csv,.json,.py,.js,.ts,.tsx,.jsx,.html,.css,.sql,.cpp,.c,.h,.java"
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files ? Array.from(e.target.files) : [];
            if (selected.length > 0) onUploadFiles(selected);
            e.target.value = '';
          }}
        />
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`mt-3 rounded-xl border border-dashed transition-colors ${
          dragOver
            ? 'border-[var(--nx-gold)] bg-[var(--nx-gold)]/10'
            : 'border-[var(--nx-border)] bg-[var(--nx-surface-alt)]/70'
        } p-3`}
      >
        {documents.length === 0 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center py-3 text-center text-xs text-[var(--nx-muted)] hover:text-[var(--nx-text)]"
          >
            <span>Drag & drop a PDF or text file here, or click to browse (max 15 MB)</span>
          </button>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)]/80 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--nx-gold)]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[var(--nx-text)]">
                      {doc.filename}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--nx-muted)] tabular-nums">
                      <span>{doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.chunkCount} chunks</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(doc.sizeBytes)}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteDocument(doc.id)}
                  className="rounded-lg p-1.5 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
                  aria-label={`Remove ${doc.filename}`}
                  title="Remove document"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
