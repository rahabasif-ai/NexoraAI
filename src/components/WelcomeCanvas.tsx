import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Code2,
  FileSearch,
  Image as ImageIcon,
  Languages,
  MessageSquare,
  Upload,
} from 'lucide-react';
import type { SectionId, StoredDocument } from '../types.ts';
import { SECTION_MAP } from '../constants/sections.ts';
import { NexoraLogo } from './NexoraLogo.tsx';
import { DocumentPanel } from './DocumentPanel.tsx';

interface WelcomeCanvasProps {
  section: SectionId;
  documents: StoredDocument[];
  isUploadingDoc: boolean;
  onSelectPrompt: (prompt: string) => void;
  onUploadDocuments: (files: File[]) => void;
  onDeleteDocument: (id: string) => void;
  onPickImages: (files: File[]) => void;
}

const SECTION_ICON: Record<SectionId, React.ComponentType<{ className?: string }>> = {
  ask: MessageSquare,
  study: BookOpen,
  language: Languages,
  coding: Code2,
  document: FileSearch,
  image: ImageIcon,
};

export function WelcomeCanvas({
  section,
  documents,
  isUploadingDoc,
  onSelectPrompt,
  onUploadDocuments,
  onDeleteDocument,
  onPickImages,
}: WelcomeCanvasProps) {
  const meta = SECTION_MAP[section];
  const Icon = SECTION_ICON[section];
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageDragOver, setImageDragOver] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col justify-center py-6 sm:py-10">
      <div className="mb-6 flex items-center gap-3.5">
        <NexoraLogo size={42} />
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--nx-gold)]">
            NEXORA AI · Your World. Your Language. Your Intelligence.
          </p>
          <h1 className="font-heading mt-0.5 text-2xl font-semibold tracking-tight text-[var(--nx-heading)] sm:text-3xl text-balance">
            {meta.name}
          </h1>
        </div>
      </div>

      <p className="max-w-2xl text-sm leading-relaxed text-[var(--nx-muted)] sm:text-[15px]">
        {meta.description}
      </p>

      {/* Capabilities summary */}
      <div className="mt-5 grid grid-cols-1 gap-2 border-y border-[var(--nx-border)] py-4 sm:grid-cols-2">
        {meta.capabilities.map((cap) => (
          <div key={cap} className="flex items-center gap-2.5 text-xs text-[var(--nx-text)]/90">
            <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--nx-gold)]" />
            <span>{cap}</span>
          </div>
        ))}
      </div>

      {/* Specialized Dropzones for Document & Image sections */}
      {section === 'document' && (
        <div className="mt-5">
          <DocumentPanel
            documents={documents}
            isUploading={isUploadingDoc}
            onUploadFiles={onUploadDocuments}
            onDeleteDocument={onDeleteDocument}
          />
        </div>
      )}

      {section === 'image' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setImageDragOver(true);
          }}
          onDragLeave={() => setImageDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setImageDragOver(false);
            const dropped = Array.from(e.dataTransfer.files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (dropped.length > 0) onPickImages(dropped);
          }}
          className={`mt-5 rounded-2xl border border-dashed p-5 text-center transition-colors ${
            imageDragOver
              ? 'border-[var(--nx-gold)] bg-[var(--nx-gold)]/10'
              : 'border-[var(--nx-border)] bg-[var(--nx-surface)]/80'
          }`}
        >
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files ? Array.from(e.target.files) : [];
              if (selected.length > 0) onPickImages(selected);
              e.target.value = '';
            }}
          />
          <ImageIcon className="mx-auto mb-2 h-6 w-6 text-[var(--nx-gold)]" />
          <p className="text-sm font-medium text-[var(--nx-text)]">
            Upload an image, chart, or diagram to analyze
          </p>
          <p className="mt-1 text-xs text-[var(--nx-muted)]">
            Supports PNG, JPG, WEBP, and GIF. You can also drag and drop images here.
          </p>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[var(--nx-gold)]/50 bg-[var(--nx-gold)]/15 px-4 py-2 text-xs font-semibold text-[var(--nx-heading)] transition-colors hover:bg-[var(--nx-gold)]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Select Image</span>
          </button>
        </div>
      )}

      {/* Starter Prompts */}
      <div className="mt-6">
        <p className="mb-2.5 text-xs font-medium text-[var(--nx-muted)]">
          Start directly below or try a prompt:
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {meta.starterPrompts.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group flex flex-col justify-between rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface)]/90 p-3.5 text-left transition-all duration-150 hover:border-[var(--nx-gold)]/70 hover:bg-[var(--nx-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-xs font-semibold text-[var(--nx-heading)]">
                  {item.label}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--nx-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--nx-heading)]" />
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--nx-muted)]">
                {item.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
