import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  codeWrap?: boolean;
}

function parseHljsToReactNodes(html: string): React.ReactNode[] {
  const tokenRegex = /(<span class="([^"]*)">|<\/span>)/g;
  const root: React.ReactNode[] = [];
  const stack: Array<{ className: string; children: React.ReactNode[] }> = [];

  const decodeEntities = (text: string) =>
    text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&#39;/g, "'");

  let lastIndex = 0;
  let keyCounter = 0;
  let match: RegExpExecArray | null;

  const appendText = (raw: string) => {
    if (!raw) return;
    const text = decodeEntities(raw);
    if (stack.length > 0) {
      stack[stack.length - 1].children.push(text);
    } else {
      root.push(text);
    }
  };

  while ((match = tokenRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      appendText(html.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token === '</span>') {
      const completed = stack.pop();
      if (completed) {
        const el = (
          <span key={`tok-${keyCounter++}`} className={completed.className}>
            {completed.children}
          </span>
        );
        if (stack.length > 0) {
          stack[stack.length - 1].children.push(el);
        } else {
          root.push(el);
        }
      }
    } else {
      const className = match[2] ?? '';
      stack.push({ className, children: [] });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < html.length) {
    appendText(html.slice(lastIndex));
  }

  while (stack.length > 0) {
    const leftover = stack.pop();
    if (leftover) {
      root.push(
        <span key={`tok-${keyCounter++}`} className={leftover.className}>
          {leftover.children}
        </span>
      );
    }
  }

  return root;
}

function CodeBlock({
  language,
  code,
  codeWrap,
}: {
  language: string;
  code: string;
  codeWrap?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const highlightedNodes = useMemo(() => {
    try {
      const normalizedLang = language.toLowerCase();
      const result =
        normalizedLang && hljs.getLanguage(normalizedLang)
          ? hljs.highlight(code, { language: normalizedLang, ignoreIllegals: true })
          : hljs.highlightAuto(code);
      return {
        nodes: parseHljsToReactNodes(result.value),
        detectedLang: language || result.language || 'code',
      };
    } catch {
      return {
        nodes: [code],
        detectedLang: language || 'code',
      };
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3 overflow-hidden rounded-xl border border-[var(--nx-border)] bg-[var(--nx-code-bg)] text-left transition-colors duration-200"
    >
      <div className="flex items-center justify-between border-b border-[var(--nx-border)] bg-[var(--nx-code-header)] px-3.5 py-2 transition-colors duration-200">
        <span className="font-mono text-xs font-medium tracking-wide text-[var(--nx-heading)]">
          {highlightedNodes.detectedLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-surface)] hover:text-[var(--nx-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-gold)]"
          aria-label="Copy code block"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--nx-heading)]" />
              <span className="text-[var(--nx-heading)]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={`overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[var(--nx-text)] ${
          codeWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
        }`}
      >
        <code className="hljs">{highlightedNodes.nodes}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content, codeWrap = false }: MarkdownRendererProps) {
  return (
    <div className="nexora-markdown space-y-3 text-[15px] leading-[1.7] text-[var(--nx-text)]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 dir="auto" className="font-heading mt-5 mb-2 text-xl font-semibold text-[var(--nx-heading)]">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 dir="auto" className="font-heading mt-4 mb-2 text-lg font-semibold text-[var(--nx-heading)]">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 dir="auto" className="font-heading mt-3.5 mb-1.5 text-base font-semibold text-[var(--nx-heading)]">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p dir="auto" className="leading-[1.7] text-[var(--nx-text)]">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul dir="auto" className="my-2 list-disc space-y-1.5 ps-5 text-[var(--nx-text)] marker:text-[var(--nx-gold)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol dir="auto" className="my-2 list-decimal space-y-1.5 ps-5 text-[var(--nx-text)] marker:text-[var(--nx-gold)]">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li dir="auto" className="leading-[1.65]">
              {children}
            </li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[var(--nx-heading)]">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-[var(--nx-text)]/95">{children}</em>,
          blockquote: ({ children }) => (
            <blockquote
              dir="auto"
              className="my-3 rounded-lg border border-[var(--nx-border)] bg-[var(--nx-surface-alt)]/80 px-4 py-2.5 text-[var(--nx-muted)]"
            >
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-4 border-[var(--nx-border)]" />,
          a: ({ href, children }) => {
            const safeHref =
              href && /^(https?:|mailto:)/i.test(href) ? href : undefined;
            if (!safeHref) {
              return <span className="text-[var(--nx-heading)] underline">{children}</span>;
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--nx-heading)] underline decoration-[var(--nx-gold)]/60 underline-offset-2 transition-colors hover:text-[var(--nx-text)]"
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-[var(--nx-border)]">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-[var(--nx-border)] bg-[var(--nx-surface-alt)] text-[var(--nx-heading)]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-heading text-xs font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-t border-[var(--nx-border)]/70 px-3.5 py-2.5 text-[var(--nx-text)]">
              {children}
            </td>
          ),
          code: ({ className, children, ...props }) => {
            const rawText = String(children ?? '');
            const match = /language-([\w+-]+)/.exec(className ?? '');
            const isBlock = Boolean(match) || rawText.includes('\n');

            if (isBlock) {
              return (
                <CodeBlock
                  language={match?.[1] ?? ''}
                  code={rawText.replace(/\n$/, '')}
                  codeWrap={codeWrap}
                />
              );
            }

            return (
              <code
                dir="ltr"
                className="rounded-md border border-[var(--nx-border)] bg-[var(--nx-code-bg)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--nx-heading)]"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
