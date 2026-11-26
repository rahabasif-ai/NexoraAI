import { Eraser, Globe, Menu, Moon, Plus, Sun } from 'lucide-react';
import type { SectionId } from '../types.ts';
import { LANGUAGE_OPTIONS, SECTION_MAP } from '../constants/sections.ts';
import { PWAInstallHeaderButton } from './PWAInstallCard.tsx';

interface TopBarProps {
  activeSection: SectionId;
  conversationTitle: string | null;
  hasMessages: boolean;
  languageOverride: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onLanguageOverrideChange: (lang: string) => void;
  onOpenMobileMenu: () => void;
  onClearConversation: () => void;
  onNewChat: () => void;
}

export function TopBar({
  activeSection,
  conversationTitle,
  hasMessages,
  languageOverride,
  theme,
  onToggleTheme,
  onLanguageOverrideChange,
  onOpenMobileMenu,
  onClearConversation,
  onNewChat,
}: TopBarProps) {
  const meta = SECTION_MAP[activeSection];
  const isDark = theme === 'dark';
  const themeTooltip = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  return (
    <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--nx-border)] bg-[var(--nx-bg)]/95 px-3 pt-[env(safe-area-inset-top)] transition-colors duration-200 sm:gap-3 sm:px-6">
      {/* Left: Mobile Menu + Active Section / Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] text-[var(--nx-text)] transition-colors hover:border-[var(--nx-gold)] hover:text-[var(--nx-heading)] lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
          aria-label="Open menu"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-heading truncate text-sm font-semibold text-[var(--nx-heading)] whitespace-nowrap">
              {meta.name}
            </span>
            {conversationTitle && conversationTitle !== 'New Conversation' && (
              <>
                <span className="hidden text-xs text-[var(--nx-muted)]/60 sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden max-w-[240px] truncate text-xs text-[var(--nx-muted)] sm:inline">
                  {conversationTitle}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Language Selector + Theme Switcher + Clear + Mobile New */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <label className="relative flex items-center">
          <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--nx-gold)]" />
          <select
            aria-label="Response language preference"
            value={languageOverride}
            onChange={(e) => onLanguageOverrideChange(e.target.value)}
            className="h-9 max-w-[132px] sm:max-w-none rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] pr-2.5 pl-8 text-xs font-medium text-[var(--nx-text)] transition-colors hover:border-[var(--nx-gold)]/70 focus:border-[var(--nx-gold)] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[var(--nx-surface)] text-[var(--nx-text)]"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Light / Dark Mode Switcher */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={themeTooltip}
          aria-label={themeTooltip}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] text-[var(--nx-heading)] transition-colors duration-200 hover:border-[var(--nx-gold)] hover:bg-[var(--nx-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <PWAInstallHeaderButton />

        {hasMessages && (
          <button
            type="button"
            onClick={onClearConversation}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] px-2.5 sm:px-3 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:border-[var(--nx-gold)]/70 hover:text-[var(--nx-heading)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
            title="Clear current conversation messages"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--nx-gold)]/50 bg-[var(--nx-gold)]/15 px-2.5 sm:px-3 text-xs font-semibold text-[var(--nx-heading)] transition-colors hover:bg-[var(--nx-gold)]/25 whitespace-nowrap shrink-0 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
          aria-label="Start new chat"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New</span>
        </button>
      </div>
    </header>
  );
}
