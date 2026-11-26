import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Info,
  Moon,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { AppSettings, HealthStatus } from '../types.ts';
import { LANGUAGE_OPTIONS } from '../constants/sections.ts';
import { NexoraLogo } from './NexoraLogo.tsx';
import { PWAInstallSettingsSection } from './PWAInstallCard.tsx';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  health: HealthStatus | null;
  onClose: () => void;
  onSaveSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onThemeChangeInstant: (theme: 'dark' | 'light') => void;
  onClearAllHistory: () => Promise<void>;
}

const VOICE_INPUT_LANGS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'ur-PK', label: 'Urdu (Pakistan)' },
  { value: 'ar-SA', label: 'Arabic' },
  { value: 'es-ES', label: 'Spanish' },
  { value: 'fr-FR', label: 'French' },
  { value: 'de-DE', label: 'German' },
];

export function SettingsModal({
  isOpen,
  settings,
  health,
  onClose,
  onSaveSettings,
  onThemeChangeInstant,
  onClearAllHistory,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    setDraft(settings);
    setConfirmClearAll(false);
  }, [settings, isOpen]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSettings(draft);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleTestVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      'Hello from NEXORA AI. Your world, your language, your intelligence.'
    );
    utterance.rate = draft.voiceRate;
    if (draft.voiceName) {
      const selected = voices.find((v) => v.name === draft.voiceName);
      if (selected) utterance.voice = selected;
    }
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nexora-settings-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--nx-border)] bg-[var(--nx-surface)] text-[var(--nx-text)] nexora-card-shadow transition-colors duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-5 py-4">
          <div className="flex items-center gap-3">
            <NexoraLogo size={28} />
            <div>
              <h2 id="nexora-settings-title" className="font-heading text-base font-semibold text-[var(--nx-heading)]">
                NEXORA AI Settings
              </h2>
              <p className="text-xs text-[var(--nx-muted)]">
                Theme, profile, language, voice, history, and model configuration
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-text)]"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Profile & Language */}
          <section className="space-y-3">
            <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
              Profile & Language Preference
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs text-[var(--nx-muted)]">Display Name</span>
                <input
                  type="text"
                  value={draft.profileName}
                  onChange={(e) => setDraft({ ...draft, profileName: e.target.value })}
                  className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-[var(--nx-muted)]">Workspace Label</span>
                <input
                  type="text"
                  value={draft.profileRole}
                  onChange={(e) => setDraft({ ...draft, profileRole: e.target.value })}
                  className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs text-[var(--nx-muted)]">
                Default Response Language
              </span>
              <select
                value={draft.preferredLanguage}
                onChange={(e) => setDraft({ ...draft, preferredLanguage: e.target.value })}
                className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Voice Preferences */}
          <section className="space-y-3 border-t border-[var(--nx-border)] pt-5">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
                Voice Input & Output
              </h3>
              <button
                type="button"
                onClick={handleTestVoice}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--nx-heading)] hover:border-[var(--nx-gold)]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Test Voice</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs text-[var(--nx-muted)]">Voice Output Selection</span>
                <select
                  value={draft.voiceName}
                  onChange={(e) => setDraft({ ...draft, voiceName: e.target.value })}
                  className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
                >
                  <option value="">System Default (Auto by language)</option>
                  {voices.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-[var(--nx-muted)]">Voice Input Recognition</span>
                <select
                  value={draft.voiceInputLang}
                  onChange={(e) => setDraft({ ...draft, voiceInputLang: e.target.value })}
                  className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
                >
                  {VOICE_INPUT_LANGS.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <div className="mb-1 flex items-center justify-between text-xs text-[var(--nx-muted)]">
                <span>Speech Rate</span>
                <span className="font-mono text-[var(--nx-heading)] tabular-nums">
                  {draft.voiceRate.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.05}
                value={draft.voiceRate}
                onChange={(e) => setDraft({ ...draft, voiceRate: Number(e.target.value) })}
                className="w-full accent-[var(--nx-gold)]"
              />
            </label>
          </section>

          {/* Appearance & Theme */}
          <section className="space-y-3 border-t border-[var(--nx-border)] pt-5">
            <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
              Interface & Theme
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] p-3">
              <div className="text-xs text-[var(--nx-muted)]">
                Active Theme:{' '}
                <span className="font-medium text-[var(--nx-heading)]">
                  {draft.theme === 'dark'
                    ? 'Dark Mode (Midnight Burgundy & Champagne Gold)'
                    : 'Light Mode (Warm Ivory & Champagne Gold)'}
                </span>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-bg)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...draft, theme: 'dark' });
                    onThemeChangeInstant('dark');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    draft.theme === 'dark'
                      ? 'bg-[var(--nx-gold)] text-[var(--nx-btn-ink)]'
                      : 'text-[var(--nx-muted)] hover:text-[var(--nx-text)]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...draft, theme: 'light' });
                    onThemeChangeInstant('light');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    draft.theme === 'light'
                      ? 'bg-[var(--nx-gold)] text-[var(--nx-btn-ink)]'
                      : 'text-[var(--nx-muted)] hover:text-[var(--nx-text)]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex items-center justify-between rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2.5 text-xs">
                <span>Compact spacing</span>
                <input
                  type="checkbox"
                  checked={draft.messageDensity === 'compact'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      messageDensity: e.target.checked ? 'compact' : 'comfortable',
                    })
                  }
                  className="h-4 w-4 accent-[var(--nx-gold)]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2.5 text-xs">
                <span>Show timestamps</span>
                <input
                  type="checkbox"
                  checked={draft.showTimestamps}
                  onChange={(e) => setDraft({ ...draft, showTimestamps: e.target.checked })}
                  className="h-4 w-4 accent-[var(--nx-gold)]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2.5 text-xs">
                <span>Wrap code lines</span>
                <input
                  type="checkbox"
                  checked={draft.codeWrap}
                  onChange={(e) => setDraft({ ...draft, codeWrap: e.target.checked })}
                  className="h-4 w-4 accent-[var(--nx-gold)]"
                />
              </label>
            </div>
          </section>

          {/* AI Model & System Info */}
          <section className="space-y-3 border-t border-[var(--nx-border)] pt-5">
            <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
              AI Model & Application Info
            </h3>

            <label className="block">
              <span className="mb-1 block text-xs text-[var(--nx-muted)]">Active Gemini Model</span>
              <select
                value={draft.modelId}
                onChange={(e) => setDraft({ ...draft, modelId: e.target.value })}
                className="w-full rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3 py-2 text-sm text-[var(--nx-text)] focus:border-[var(--nx-gold)] focus:outline-none"
              >
                {(health?.availableModels ?? [
                  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', description: '' },
                  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', description: '' },
                ]).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.id})
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)]/85 p-3.5 text-xs text-[var(--nx-muted)]">
              <div className="flex items-center gap-2 font-medium text-[var(--nx-heading)]">
                <Info className="h-3.5 w-3.5" />
                <span>NEXORA AI — Your World. Your Language. Your Intelligence.</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Gemini API:{' '}
                  <strong className="text-[var(--nx-text)]">
                    {health?.geminiConfigured ? 'Configured on Server' : 'Missing GEMINI_API_KEY'}
                  </strong>
                </span>
                <span>
                  Persistent Storage:{' '}
                  <strong className="text-[var(--nx-text)]">
                    {health?.database === 'connected' ? 'SQLite Active' : 'Unavailable'}
                  </strong>
                </span>
              </div>
            </div>
          </section>

          {/* Mobile & Desktop PWA Installation */}
          <PWAInstallSettingsSection />

          {/* Chat History Management */}
          <section className="space-y-3 border-t border-[var(--nx-border)] pt-5">
            <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
              Chat History Management
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/api/export"
                download="nexora-ai-history.json"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-3.5 py-2 text-xs font-medium text-[var(--nx-text)] transition-colors hover:border-[var(--nx-gold)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                <span>Export Conversations (JSON)</span>
              </a>

              {!confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3.5 py-2 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:border-[var(--nx-gold)]/70 hover:text-[var(--nx-heading)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear All History</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-[var(--nx-gold)]/60 bg-[var(--nx-bg)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--nx-text)]">Delete all saved chats?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAllHistory();
                      setConfirmClearAll(false);
                    }}
                    className="rounded-lg bg-[var(--nx-gold)] px-2.5 py-1 font-semibold text-[var(--nx-btn-ink)]"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg px-2 py-1 text-[var(--nx-muted)] hover:text-[var(--nx-text)]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-5 py-3.5">
          <div className="text-xs text-[var(--nx-heading)]">
            {savedToast && (
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                Settings saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--nx-border)] px-4 py-2 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:text-[var(--nx-text)]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] px-4 py-2 text-xs font-semibold text-[var(--nx-btn-ink)] transition-all hover:brightness-105 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
