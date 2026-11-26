import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, WifiOff, X } from 'lucide-react';
import type {
  AppSettings,
  ChatMessage,
  ConversationSummary,
  HealthStatus,
  PendingImageAttachment,
  SectionId,
  StoredDocument,
} from './types.ts';
import {
  clearAllConversationsApi,
  clearConversationMessagesApi,
  deleteConversationApi,
  deleteDocumentApi,
  fetchConversationDetail,
  fetchConversations,
  fetchHealth,
  fetchSettingsApi,
  streamChat,
  streamRegenerate,
  updateConversationApi,
  updateSettingsApi,
  uploadDocumentsApi,
} from './utils/api.ts';
import { hasUrduScript, stripMarkdownForSpeech } from './utils/language.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { WelcomeCanvas } from './components/WelcomeCanvas.tsx';
import { MessageBubble } from './components/MessageBubble.tsx';
import { DocumentPanel } from './components/DocumentPanel.tsx';
import { ChatComposer } from './components/ChatComposer.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';

const THEME_STORAGE_KEY = 'nexora-theme';
const ACTIVE_CONV_STORAGE_KEY = 'nexora-active-conversation-id';

function getInitialTheme(): 'dark' | 'light' {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function applyThemeToDom(theme: 'dark' | 'light') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
}

const DEFAULT_CLIENT_SETTINGS: AppSettings = {
  theme: 'dark',
  preferredLanguage: 'auto',
  voiceRate: 1.0,
  voiceName: '',
  voiceInputLang: 'en-US',
  messageDensity: 'comfortable',
  showTimestamps: true,
  codeWrap: false,
  profileName: 'Explorer',
  profileRole: 'NEXORA Workspace',
  modelId: 'gemini-4-hydrogen',
};

function readFileAsImageAttachment(file: File): Promise<PendingImageAttachment> {
  return new Promise((resolve, reject) => {
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error(`Image "${file.name}" exceeds the 10 MB limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
      if (!match) {
        reject(new Error(`Could not read "${file.name}" as an image.`));
        return;
      }
      resolve({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: match[1],
        sizeBytes: file.size,
        base64Data: match[2],
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error(`Failed reading "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('ask');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversationTitle, setActiveConversationTitle] = useState<string | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);

  const [inputValue, setInputValue] = useState('');
  const [pendingImages, setPendingImages] = useState<PendingImageAttachment[]>([]);
  const [languageOverride, setLanguageOverride] = useState('auto');

  const [isStreaming, setIsStreaming] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_CLIENT_SETTINGS,
    theme: getInitialTheme(),
  }));
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync theme class & localStorage whenever theme changes
  useEffect(() => {
    applyThemeToDom(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist active conversation ID so refreshes resume the current conversation cleanly
  useEffect(() => {
    try {
      if (activeConversationId) {
        window.localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, activeConversationId);
      } else {
        window.localStorage.removeItem(ACTIVE_CONV_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeConversationId]);

  const applyAndPersistTheme = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
    applyThemeToDom(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage errors
    }
    void updateSettingsApi({ theme: nextTheme }).catch(() => {
      // localStorage already preserves user choice
    });
  }, []);

  const refreshHistory = useCallback(async (search = historySearch) => {
    try {
      const list = await fetchConversations(search);
      setConversations(list);
    } catch {
      // Keep current list on transient error
    }
  }, [historySearch]);

  // Initial load: health, settings, conversation history, and optional last active conversation
  useEffect(() => {
    void (async () => {
      try {
        const [healthData, settingsData, convList] = await Promise.all([
          fetchHealth(),
          fetchSettingsApi(),
          fetchConversations(),
        ]);
        setHealth(healthData);
        setLanguageOverride(settingsData.preferredLanguage || 'auto');
        setConversations(convList);

        let storedTheme: string | null = null;
        let storedConvId: string | null = null;
        try {
          storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
          storedConvId = window.localStorage.getItem(ACTIVE_CONV_STORAGE_KEY);
        } catch {
          // ignore
        }

        if (storedTheme === 'light' || storedTheme === 'dark') {
          setTheme(storedTheme);
          setSettings({ ...settingsData, theme: storedTheme });
          if (settingsData.theme !== storedTheme) {
            void updateSettingsApi({ theme: storedTheme }).catch(() => {});
          }
        } else {
          const initialTheme = settingsData.theme === 'light' ? 'light' : 'dark';
          setTheme(initialTheme);
          setSettings(settingsData);
        }

        if (storedConvId && convList.some((c) => c.id === storedConvId)) {
          try {
            const detail = await fetchConversationDetail(storedConvId);
            setActiveConversationId(detail.conversation.id);
            setActiveConversationTitle(detail.conversation.title);
            setActiveSection(detail.conversation.section);
            setMessages(detail.messages);
            setDocuments(detail.documents);
          } catch {
            try {
              window.localStorage.removeItem(ACTIVE_CONV_STORAGE_KEY);
            } catch {
              // ignore
            }
          }
        }
      } catch (err) {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Unable to connect to NEXORA AI backend.'
          );
        }
      }
    })();
  }, []);

  // Filtered history search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshHistory(historySearch);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [historySearch, refreshHistory]);

  // Auto-scroll chat viewport on new messages/tokens
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  // Cleanup speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  };

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setErrorBanner('Text-to-speech is not supported in this browser.');
      return;
    }

    if (speakingMessageId === msg.id) {
      stopSpeech();
      return;
    }

    window.speechSynthesis.cancel();
    const spokenText = stripMarkdownForSpeech(msg.content);
    if (!spokenText) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.rate = settings.voiceRate || 1.0;

    const availableVoices = window.speechSynthesis.getVoices();
    if (settings.voiceName) {
      const chosen = availableVoices.find((v) => v.name === settings.voiceName);
      if (chosen) utterance.voice = chosen;
    } else if (hasUrduScript(msg.content)) {
      const urduVoice = availableVoices.find((v) => v.lang.toLowerCase().startsWith('ur'));
      if (urduVoice) {
        utterance.voice = urduVoice;
      } else {
        utterance.lang = 'ur-PK';
      }
    }

    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleNewChat = (targetSection?: SectionId) => {
    abortControllerRef.current?.abort();
    stopSpeech();
    setIsStreaming(false);
    setActiveConversationId(null);
    setActiveConversationTitle(null);
    setMessages([]);
    setDocuments([]);
    setPendingImages([]);
    setErrorBanner(null);
    if (targetSection) {
      setActiveSection(targetSection);
    }
  };

  const handleSelectSection = (section: SectionId) => {
    setActiveSection(section);
    setErrorBanner(null);
  };

  const handleSelectConversation = async (id: string) => {
    abortControllerRef.current?.abort();
    stopSpeech();
    setIsStreaming(false);
    setErrorBanner(null);

    try {
      const detail = await fetchConversationDetail(id);
      setActiveConversationId(detail.conversation.id);
      setActiveConversationTitle(detail.conversation.title);
      setActiveSection(detail.conversation.section);
      setMessages(detail.messages);
      setDocuments(detail.documents);
      setPendingImages([]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    try {
      const updated = await updateConversationApi(id, { title });
      if (activeConversationId === id) {
        setActiveConversationTitle(updated.title);
      }
      await refreshHistory();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to rename conversation.');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversationApi(id);
      if (activeConversationId === id) {
        handleNewChat(activeSection);
      }
      await refreshHistory();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  const handleClearConversation = async () => {
    if (!activeConversationId) {
      setMessages([]);
      setPendingImages([]);
      return;
    }
    try {
      stopSpeech();
      await clearConversationMessagesApi(activeConversationId);
      setMessages([]);
      await refreshHistory();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to clear conversation.');
    }
  };

  const handlePickImages = async (files: File[]) => {
    setErrorBanner(null);
    const remainingSlots = Math.max(0, 4 - pendingImages.length);
    if (remainingSlots === 0) {
      setErrorBanner('You can attach up to 4 images per message.');
      return;
    }
    try {
      const loaded = await Promise.all(files.slice(0, remainingSlots).map(readFileAsImageAttachment));
      setPendingImages((prev) => [...prev, ...loaded]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to attach image.');
    }
  };

  const handleUploadDocuments = async (files: File[]) => {
    setErrorBanner(null);
    setIsUploadingDoc(true);
    try {
      const result = await uploadDocumentsApi(files, activeConversationId, activeSection);
      setActiveConversationId(result.conversation.id);
      setActiveConversationTitle(result.conversation.title);
      setDocuments(result.documents);
      await refreshHistory();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteDocumentApi(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not delete document.');
    }
  };

  const sendMessageText = async (promptOverride?: string) => {
    const textToSend = (promptOverride ?? inputValue).trim();
    const imagesToSend = promptOverride ? [] : pendingImages;

    if ((!textToSend && imagesToSend.length === 0) || isStreaming) return;
    if (!isOnline) {
      setErrorBanner('You are offline. Connect to the internet to get AI responses from NEXORA.');
      return;
    }

    setErrorBanner(null);
    if (!promptOverride) {
      setInputValue('');
      setPendingImages([]);
    }

    const tempUserId = `temp-user-${Date.now()}`;
    const tempAssistantId = `temp-assistant-${Date.now()}`;

    const optimisticUser: ChatMessage = {
      id: tempUserId,
      conversationId: activeConversationId ?? 'pending',
      role: 'user',
      content: textToSend || 'Analyze the attached image(s).',
      attachments: imagesToSend.map((img) => ({
        id: img.id,
        type: 'image',
        name: img.name,
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        dataUrl: img.dataUrl,
      })),
      createdAt: new Date().toISOString(),
    };

    const optimisticAssistant: ChatMessage = {
      id: tempAssistantId,
      conversationId: activeConversationId ?? 'pending',
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUser, optimisticAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    await streamChat(
      {
        conversationId: activeConversationId,
        section: activeSection,
        message: textToSend,
        languageOverride,
        images: imagesToSend,
      },
      {
        onMeta: (meta) => {
          setActiveConversationId(meta.conversation.id);
          setActiveConversationTitle(meta.conversation.title);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id === tempUserId && meta.userMessage) {
                return meta.userMessage;
              }
              if (m.id === tempAssistantId) {
                return {
                  ...m,
                  conversationId: meta.conversation.id,
                  citations: meta.citations.length > 0 ? meta.citations : undefined,
                  model: meta.model,
                };
              }
              return m;
            })
          );
        },
        onDelta: (delta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + delta } : m
            )
          );
        },
        onDone: (payload) => {
          setActiveConversationId(payload.conversation.id);
          setActiveConversationTitle(payload.conversation.title);
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? payload.assistantMessage : m))
          );
          setIsStreaming(false);
          void refreshHistory();
        },
        onError: (err) => {
          setIsStreaming(false);
          setErrorBanner(err.message);
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId || m.content.length > 0));
          void refreshHistory();
        },
      },
      controller.signal
    );

    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isStreaming) return;
    setErrorBanner(null);
    stopSpeech();

    const tempAssistantId = `temp-regen-${Date.now()}`;
    setMessages((prev) => {
      const withoutLastAssistant =
        prev.length > 0 && prev[prev.length - 1].role === 'assistant'
          ? prev.slice(0, -1)
          : prev;
      return [
        ...withoutLastAssistant,
        {
          id: tempAssistantId,
          conversationId: activeConversationId,
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString(),
        },
      ];
    });
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    await streamRegenerate(
      {
        conversationId: activeConversationId,
        section: activeSection,
        languageOverride,
      },
      {
        onMeta: (meta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    citations: meta.citations.length > 0 ? meta.citations : undefined,
                    model: meta.model,
                  }
                : m
            )
          );
        },
        onDelta: (delta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + delta } : m
            )
          );
        },
        onDone: (payload) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempAssistantId ? payload.assistantMessage : m))
          );
          setIsStreaming(false);
          void refreshHistory();
        },
        onError: (err) => {
          setIsStreaming(false);
          setErrorBanner(err.message);
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId || m.content.length > 0));
        },
      },
      controller.signal
    );

    setIsStreaming(false);
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    void refreshHistory();
  };

  const handleSaveSettings = async (partial: Partial<AppSettings>) => {
    const updated = await updateSettingsApi(partial);
    setSettings(updated);
    setLanguageOverride(updated.preferredLanguage || 'auto');
    if (updated.theme === 'light' || updated.theme === 'dark') {
      setTheme(updated.theme);
    }
  };

  const handleClearAllHistory = async () => {
    await clearAllConversationsApi();
    setConversations([]);
    handleNewChat(activeSection);
  };

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return i;
    }
    return -1;
  })();

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--nx-bg)] text-[var(--nx-text)] transition-colors duration-200">
      <Sidebar
        activeSection={activeSection}
        activeConversationId={activeConversationId}
        conversations={conversations}
        historySearch={historySearch}
        onHistorySearchChange={setHistorySearch}
        desktopCollapsed={desktopCollapsed}
        mobileOpen={mobileMenuOpen}
        profileName={settings.profileName}
        profileRole={settings.profileRole}
        onToggleDesktopCollapse={() => setDesktopCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNewChat={handleNewChat}
        onSelectSection={handleSelectSection}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          conversationTitle={activeConversationTitle}
          hasMessages={messages.length > 0}
          languageOverride={languageOverride}
          theme={theme}
          onToggleTheme={() => applyAndPersistTheme(theme === 'dark' ? 'light' : 'dark')}
          onLanguageOverrideChange={setLanguageOverride}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onClearConversation={() => void handleClearConversation()}
          onNewChat={() => handleNewChat(activeSection)}
        />

        {/* Offline Status Notification Banner */}
        {!isOnline && (
          <div
            role="status"
            className="border-b border-[var(--nx-gold)]/40 bg-[var(--nx-sidebar)] px-4 py-2 text-xs text-[var(--nx-heading)] transition-colors duration-200 sm:px-6"
          >
            <div className="mx-auto flex max-w-3xl items-center gap-2.5">
              <WifiOff className="h-4 w-4 shrink-0 text-[var(--nx-gold)]" />
              <span>
                You are offline — an internet connection is required for Gemini AI responses and history sync.
              </span>
            </div>
          </div>
        )}

        {/* Error / Status Notification Banner */}
        {(errorBanner || (isOnline && health && !health.geminiConfigured)) && (
          <div className="border-b border-[var(--nx-gold)]/35 bg-[var(--nx-surface)] px-4 py-2.5 text-xs text-[var(--nx-text)] transition-colors duration-200 sm:px-6">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-[var(--nx-heading)]" />
                <span>
                  {errorBanner ??
                    'GEMINI_API_KEY is missing on the server. Add it in Settings > Secrets to enable live AI responses.'}
                </span>
              </div>
              {errorBanner && (
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="rounded-md p-1 text-[var(--nx-muted)] hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-text)]"
                  aria-label="Dismiss alert"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Chat Viewport */}
        <main className="min-h-0 flex-1 overflow-y-auto px-3 sm:px-6">
          {messages.length === 0 ? (
            <WelcomeCanvas
              section={activeSection}
              documents={documents}
              isUploadingDoc={isUploadingDoc}
              onSelectPrompt={(prompt) => void sendMessageText(prompt)}
              onUploadDocuments={(files) => void handleUploadDocuments(files)}
              onDeleteDocument={(id) => void handleDeleteDocument(id)}
              onPickImages={(files) => void handlePickImages(files)}
            />
          ) : (
            <div className="mx-auto w-full max-w-3xl py-4 sm:py-6">
              {(activeSection === 'document' || documents.length > 0) && (
                <DocumentPanel
                  documents={documents}
                  isUploading={isUploadingDoc}
                  onUploadFiles={(files) => void handleUploadDocuments(files)}
                  onDeleteDocument={(id) => void handleDeleteDocument(id)}
                />
              )}

              <div className="space-y-1">
                {messages.map((msg, idx) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    isStreaming={isStreaming && idx === messages.length - 1 && msg.role === 'assistant'}
                    isLastAssistant={idx === lastAssistantIdx}
                    isSpeaking={speakingMessageId === msg.id}
                    showTimestamps={settings.showTimestamps}
                    compact={settings.messageDensity === 'compact'}
                    codeWrap={settings.codeWrap}
                    onToggleSpeak={handleToggleSpeak}
                    onRegenerate={
                      idx === lastAssistantIdx ? () => void handleRegenerate() : undefined
                    }
                  />
                ))}
              </div>
              <div ref={scrollEndRef} />
            </div>
          )}
        </main>

        <ChatComposer
          section={activeSection}
          inputValue={inputValue}
          onInputChange={setInputValue}
          pendingImages={pendingImages}
          onRemovePendingImage={(id) =>
            setPendingImages((prev) => prev.filter((img) => img.id !== id))
          }
          onPickImages={(files) => void handlePickImages(files)}
          onUploadDocuments={(files) => void handleUploadDocuments(files)}
          documents={documents}
          isUploadingDoc={isUploadingDoc}
          isStreaming={isStreaming}
          isOffline={!isOnline}
          voiceInputLang={settings.voiceInputLang}
          onSend={() => void sendMessageText()}
          onStopStreaming={handleStopStreaming}
          onErrorNotice={(msg) => setErrorBanner(msg)}
        />
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        health={health}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onThemeChangeInstant={applyAndPersistTheme}
        onClearAllHistory={handleClearAllHistory}
      />
    </div>
  );
}
