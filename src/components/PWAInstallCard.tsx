import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallHeaderButton() {
  const { isInstallable, isInstalled, isInstalling, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        disabled={isInstalling}
        title="Install NEXORA AI as an app"
        aria-label="Install NEXORA AI"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] px-2.5 sm:px-3 text-xs font-semibold text-[var(--nx-btn-ink)] transition-all hover:brightness-105 disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden xs:inline sm:inline">
          {isInstalling ? 'Installing…' : 'Install'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          title="Install NEXORA AI on iPhone or iPad"
          aria-label="Install NEXORA AI on iOS"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--nx-gold)]/55 bg-[var(--nx-surface-alt)] px-2.5 text-xs font-medium text-[var(--nx-heading)] transition-colors hover:border-[var(--nx-gold)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nexora-ios-install-title"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[var(--nx-border)] bg-[var(--nx-surface)] p-5 text-[var(--nx-text)] nexora-card-shadow"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3
                  id="nexora-ios-install-title"
                  className="font-heading text-sm font-semibold text-[var(--nx-heading)]"
                >
                  Install NEXORA AI on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="rounded-lg p-1 text-[var(--nx-muted)] hover:bg-[var(--nx-surface-alt)] hover:text-[var(--nx-text)]"
                  aria-label="Close install instructions"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs leading-relaxed text-[var(--nx-muted)]">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[var(--nx-heading)]">1.</span>
                  <span>
                    Tap the <strong className="text-[var(--nx-text)]">Share</strong> icon{' '}
                    <Share className="inline h-3.5 w-3.5 text-[var(--nx-gold)]" /> in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[var(--nx-heading)]">2.</span>
                  <span>
                    Scroll down and tap{' '}
                    <strong className="text-[var(--nx-text)]">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[var(--nx-heading)]">3.</span>
                  <span>
                    Tap <strong className="text-[var(--nx-text)]">Add</strong> to launch NEXORA AI as a standalone mobile app.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] py-2 text-xs font-semibold text-[var(--nx-btn-ink)]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function PWAInstallSettingsSection() {
  const { isInstallable, isInstalled, isInstalling, isIOS, isAndroid, install } = usePWAInstall();
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  const handleInstallClick = async () => {
    setInstallFeedback(null);
    const result = await install();
    if (result === 'accepted') {
      setInstallFeedback('NEXORA AI installation started.');
    } else if (result === 'dismissed') {
      setInstallFeedback('Installation prompt dismissed. You can install anytime from here or your browser menu.');
    } else {
      setInstallFeedback('Automatic prompt is unavailable in this browser context. Follow the steps below.');
    }
  };

  return (
    <section className="space-y-3 border-t border-[var(--nx-border)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--nx-heading)]">
          Mobile &amp; Desktop App Installation (PWA)
        </h3>
        {isInstalled && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--nx-gold)]/45 bg-[var(--nx-gold)]/15 px-2.5 py-0.5 text-[11px] font-medium text-[var(--nx-heading)]">
            <CheckCircle2 className="h-3 w-3" />
            Installed
          </span>
        )}
      </div>

      {isInstalled ? (
        <div className="rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] p-3.5 text-xs leading-relaxed text-[var(--nx-muted)]">
          NEXORA AI is currently running as an installed standalone app. Updates are applied automatically when online.
        </div>
      ) : isInstallable ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--nx-gold)]/40 bg-[var(--nx-surface-alt)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--nx-gold)]" />
            <div className="text-xs leading-relaxed text-[var(--nx-muted)]">
              <div className="font-semibold text-[var(--nx-text)]">Install NEXORA AI</div>
              <div>Add NEXORA AI to your home screen or desktop for a standalone app launch experience.</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleInstallClick()}
            disabled={isInstalling}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--nx-gold-soft)] to-[var(--nx-gold)] px-4 py-2 text-xs font-semibold text-[var(--nx-btn-ink)] transition-all hover:brightness-105 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isInstalling ? 'Installing…' : 'Install NEXORA AI'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border border-[var(--nx-border)] bg-[var(--nx-surface-alt)] p-3.5 text-xs leading-relaxed text-[var(--nx-muted)]">
          <div className="flex items-center gap-2 font-semibold text-[var(--nx-text)]">
            <Smartphone className="h-4 w-4 shrink-0 text-[var(--nx-gold)]" />
            <span>Install NEXORA AI on Your Device</span>
          </div>
          {isIOS ? (
            <p>
              In <strong className="text-[var(--nx-text)]">Safari</strong>, tap the{' '}
              <strong className="text-[var(--nx-text)]">Share</strong> button and choose{' '}
              <strong className="text-[var(--nx-text)]">Add to Home Screen</strong>.
            </p>
          ) : isAndroid ? (
            <p>
              In <strong className="text-[var(--nx-text)]">Chrome</strong>, tap the browser menu (
              <strong className="text-[var(--nx-text)]">⋮</strong>) in the top-right corner and select{' '}
              <strong className="text-[var(--nx-text)]">Install app</strong> or{' '}
              <strong className="text-[var(--nx-text)]">Add to Home screen</strong>.
            </p>
          ) : (
            <p>
              Automatic installation is not offered in this browser window (or preview iframe). Open the app URL directly in{' '}
              <strong className="text-[var(--nx-text)]">Chrome / Edge</strong> on mobile or desktop and select{' '}
              <strong className="text-[var(--nx-text)]">Install app</strong> from the address bar or browser menu (⋮).
            </p>
          )}
        </div>
      )}

      {installFeedback && (
        <p className="text-xs text-[var(--nx-heading)]">{installFeedback}</p>
      )}
    </section>
  );
}
