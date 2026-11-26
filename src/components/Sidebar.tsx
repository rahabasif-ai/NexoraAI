import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  ExternalLink,
  FileSearch,
  Image as ImageIcon,
  Languages,
  MessageSquare,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { ConversationSummary, SectionId } from '../types.ts';
import { ASSISTANT_SECTIONS } from '../constants/sections.ts';
import { formatRelativeDate } from '../utils/language.ts';
import { NexoraLogo } from './NexoraLogo.tsx';

interface SidebarProps {
  activeSection: SectionId;
  activeConversationId: string | null;
  conversations: ConversationSummary[];
  historySearch: string;
  onHistorySearchChange: (val: string) => void;
  desktopCollapsed: boolean;
  mobileOpen: boolean;
  profileName: string;
  profileRole: string;
  onToggleDesktopCollapse: () => void;
  onCloseMobile: () => void;
  onNewChat: (section?: SectionId) => void;
  onSelectSection: (section: SectionId) => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onOpenSettings: () => void;
}

const SECTION_ICON: Record<SectionId, React.ComponentType<{ className?: string }>> = {
  ask: MessageSquare,
  study: BookOpen,
  language: Languages,
  coding: Code2,
  document: FileSearch,
  image: ImageIcon,
};

export function Sidebar({
  activeSection,
  activeConversationId,
  conversations,
  historySearch,
  onHistorySearchChange,
  desktopCollapsed,
  mobileOpen,
  profileName,
  profileRole,
  onToggleDesktopCollapse,
  onCloseMobile,
  onNewChat,
  onSelectSection,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onOpenSettings,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const startRename = (conv: ConversationSummary) => {
    setOpenMenuId(null);
    setDeleteTarget(null);
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const submitRename = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      await onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteConversation(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const renderSidebarBody = (isCollapsed: boolean) => (
    <div className="flex h-full min-h-0 flex-col bg-[var(--nx-sidebar)] text-[var(--nx-text)] transition-colors duration-200">
      {/* Brand Header */}
      <div
        className={`flex shrink-0 items-center border-b border-[var(--nx-border)] px-3.5 py-3.5 ${
          isCollapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        {!isCollapsed && (
          <div className="flex min-w-0 items-center gap-2.5">
            <NexoraLogo size={32} />
            <div className="min-w-0">
              <div className="font-heading truncate text-sm font-bold tracking-wide text-[var(--nx-heading)]">
                NEXORA AI
              </div>
              <div className="truncate text-[11px] text-[var(--nx-muted)]">
                Intelligent Workspace
              </div>
            </div>
          </div>
        )}

        {isCollapsed && <NexoraLogo size={30} />}

        {/* Desktop collapse toggle */}
        <button
          type="button"
          onClick={onToggleDesktopCollapse}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] lg:inline-flex"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-heading)] lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* New Chat Button (pinned at top below brand) */}
      <div className="shrink-0 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat(activeSection);
            onCloseMobile();
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] px-3 py-2.5 text-xs font-semibold text-[var(--nx-btn-ink)] transition-all duration-150 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
            isCollapsed ? 'px-0' : ''
          }`}
          title="New Chat"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span className="whitespace-nowrap">New Chat</span>}
        </button>
      </div>

      {/* Independent Vertical Scroll Area: Sections + Chat History + Settings + Explorer */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
        {/* Six Assistant Sections */}
        <nav aria-label="Assistant Sections" className="px-2.5">
          {!isCollapsed && (
            <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--nx-muted)]/85">
              Assistants
            </div>
          )}
          <div className="space-y-1">
            {ASSISTANT_SECTIONS.map((sec) => {
              const Icon = SECTION_ICON[sec.id];
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(sec.id);
                    onCloseMobile();
                  }}
                  title={sec.name}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
                    isCollapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive
                      ? 'border-[var(--nx-gold)]/55 bg-[var(--nx-surface)] text-[var(--nx-heading)] shadow-xs'
                      : 'border-transparent text-[var(--nx-muted)] hover:bg-[var(--nx-surface)]/65 hover:text-[var(--nx-text)]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--nx-heading)]' : 'text-[var(--nx-muted)]'
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate whitespace-nowrap">{sec.name}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Chat History Section */}
        {!isCollapsed && (
          <div className="mt-4 border-t border-[var(--nx-border)] pt-3">
            <div className="px-3.5 pb-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--nx-muted)]/85">
                  Chat History
                </span>
                <span className="text-[11px] text-[var(--nx-muted)]/75 tabular-nums">
                  {conversations.length}
                </span>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--nx-muted)]/70" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => onHistorySearchChange(e.target.value)}
                  placeholder="Search conversations…"
                  aria-label="Search conversations"
                  className="w-full rounded-lg border border-[var(--nx-border)] bg-[var(--nx-bg)]/80 py-1.5 pr-7 pl-8 text-xs text-[var(--nx-text)] placeholder:text-[var(--nx-muted)]/60 transition-colors focus:border-[var(--nx-gold)] focus:outline-none"
                />
                {historySearch.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onHistorySearchChange('')}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-[var(--nx-muted)] hover:bg-[var(--nx-surface)] hover:text-[var(--nx-text)]"
                    aria-label="Clear search"
                    title="Clear search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1 px-2.5">
              {conversations.length === 0 ? (
                <div className="px-2 py-5 text-center text-xs text-[var(--nx-muted)]/80">
                  {historySearch.trim() ? (
                    <div className="space-y-2">
                      <p>No matching conversations found.</p>
                      <button
                        type="button"
                        onClick={() => onHistorySearchChange('')}
                        className="inline-flex items-center rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nx-heading)] hover:border-[var(--nx-gold)]"
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    'Your saved conversations will appear here.'
                  )}
                </div>
              ) : (
                conversations.map((conv) => {
                  const Icon = SECTION_ICON[conv.section] ?? MessageSquare;
                  const isSelected = activeConversationId === conv.id;
                  const isEditing = editingId === conv.id;
                  const isMenuOpen = openMenuId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      ref={isMenuOpen ? menuContainerRef : undefined}
                      className={`group relative rounded-xl border transition-colors ${
                        isSelected
                          ? 'border-[var(--nx-gold)]/55 bg-[var(--nx-surface)] shadow-xs'
                          : 'border-transparent hover:bg-[var(--nx-surface)]/65'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1 p-1.5">
                          <input
                            type="text"
                            value={editingTitle}
                            autoFocus
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void submitRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            aria-label="Rename conversation"
                            className="min-w-0 flex-1 rounded-lg border border-[var(--nx-gold)] bg-[var(--nx-bg)] px-2 py-1 text-xs text-[var(--nx-text)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void submitRename(conv.id)}
                            className="rounded-lg p-1 text-[var(--nx-heading)] hover:bg-[var(--nx-bg)]"
                            aria-label="Save conversation name"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg p-1 text-[var(--nx-muted)] hover:bg-[var(--nx-bg)] hover:text-[var(--nx-text)]"
                            aria-label="Cancel rename"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 pr-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
                          >
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected
                                  ? 'text-[var(--nx-heading)]'
                                  : 'text-[var(--nx-muted)]/85'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`truncate text-xs font-medium ${
                                  isSelected
                                    ? 'text-[var(--nx-text)]'
                                    : 'text-[var(--nx-muted)] group-hover:text-[var(--nx-text)]'
                                }`}
                              >
                                {conv.title}
                              </div>
                              <div className="text-[10px] text-[var(--nx-muted)]/70 tabular-nums">
                                {formatRelativeDate(conv.updatedAt)}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((prev) => (prev === conv.id ? null : conv.id));
                            }}
                            aria-label={`Conversation actions for ${conv.title}`}
                            aria-expanded={isMenuOpen}
                            aria-haspopup="menu"
                            title="More actions"
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-bg)] hover:text-[var(--nx-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
                              isMenuOpen || isSelected
                                ? 'opacity-100'
                                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
                            }`}
                          >
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Three-dot dropdown menu */}
                      {isMenuOpen && !isEditing && (
                        <div
                          role="menu"
                          aria-label={`Actions for ${conv.title}`}
                          className="absolute top-9 right-1.5 z-30 w-40 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface)] p-1 text-xs text-[var(--nx-text)] nexora-card-shadow"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[var(--nx-text)] transition-colors hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-heading)]"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                            <span>Open</span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => startRename(conv)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[var(--nx-text)] transition-colors hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-heading)]"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                            <span>Rename</span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingId(null);
                              setDeleteTarget(conv);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[var(--nx-text)] transition-colors hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-heading)]"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--nx-gold)]" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Settings & Explorer Workspace Section (inside scrollable region so never clipped) */}
        <div className="mt-4 space-y-1.5 border-t border-[var(--nx-border)] px-2.5 pt-3">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            title="Settings"
            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Settings</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            title={`${profileName} · ${profileRole}`}
            className={`flex w-full items-center gap-2.5 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)]/70 p-2 text-left transition-colors hover:border-[var(--nx-gold)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)] ${
              isCollapsed ? 'justify-center' : ''
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--nx-gold)]/35 bg-[var(--nx-surface)] text-[var(--nx-heading)]">
              <User className="h-4 w-4" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[var(--nx-text)]">
                  {profileName}
                </div>
                <div className="truncate text-[11px] text-[var(--nx-muted)]">
                  {profileRole}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden h-full shrink-0 border-r border-[var(--nx-border)] transition-[width,colors] duration-200 lg:block ${
          desktopCollapsed ? 'w-[68px]' : 'w-[276px]'
        }`}
      >
        {renderSidebarBody(desktopCollapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-[var(--nx-border)]">
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      {/* Delete Conversation Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nexora-delete-title"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--nx-border)] bg-[var(--nx-surface)] p-5 text-[var(--nx-text)] nexora-card-shadow transition-colors duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--nx-gold)]/40 bg-[var(--nx-surface-alt)] text-[var(--nx-heading)]">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="nexora-delete-title"
                  className="font-heading text-sm font-semibold text-[var(--nx-heading)]"
                >
                  Delete Conversation?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--nx-muted)]">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-[var(--nx-text)]">
                    “{deleteTarget.title}”
                  </span>
                  ? This permanently removes all messages in this chat.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[var(--nx-border)] bg-[var(--nx-bg)] px-3.5 py-2 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:text-[var(--nx-text)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] px-3.5 py-2 text-xs font-semibold text-[var(--nx-btn-ink)] transition-all hover:brightness-105 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete Conversation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
