import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ui/Overlay.jsx';
import { useToast } from '../../providers/ToastProvider.jsx';
import { describeError } from '../../lib/api/errors.js';
import { useAsk, useClearConversation, useConversation } from '../intelligence/api.js';
import styles from './AiChat.module.css';

/** Starter questions in the three languages the assistant answers in. */
export const STARTERS = [
  { lang: 'uz', text: 'Shu oy foyda qildimmi?' },
  { lang: 'uz', text: 'Kim qarzdor?' },
  { lang: 'uz', text: 'Pul qachon tugaydi?' },
  { lang: 'ru', text: 'Я в прибыли в этом месяце?' },
  { lang: 'ru', text: 'Кто мне должен?' },
  { lang: 'ru', text: 'Когда закончатся деньги?' },
  { lang: 'en', text: 'Did I make a profit this month?' },
  { lang: 'en', text: 'Who owes me money?' },
  { lang: 'en', text: 'When will cash run out?' },
];

const PROVIDER_NAMES = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter' };
const MAX_INPUT_HEIGHT = 160;

function SourceBadge({ message }) {
  if (message.method === 'llm') {
    return <span className={styles.badge}><Sparkles size={12} aria-hidden="true" />AI · {PROVIDER_NAMES[message.provider] ?? 'model'}</span>;
  }
  return <span className={`${styles.badge} ${styles.badgeQuiet}`}>From your figures</span>;
}

function Typing() {
  return (
    <div className={`${styles.row} ${styles.rowAssistant}`} role="status" aria-label="The assistant is writing">
      <div className={`${styles.bubble} ${styles.assistant} ${styles.typing}`}>
        <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
        <span className={styles.typingText}>yozmoqda…</span>
      </div>
    </div>
  );
}

/**
 * The AI CFO conversation: bubbles, a typing state while the model works,
 * starter chips in Uzbek, Russian and English, an input that grows with the
 * text (Enter sends, Shift+Enter adds a line), and a retry when sending fails.
 * `compact` is the floating-panel layout.
 */
export function AiChat({ compact = false, autoFocus = false }) {
  const toast = useToast();
  const conversation = useConversation();
  const ask = useAsk();
  const clear = useClearConversation();
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(null);
  const [failed, setFailed] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const messages = conversation.data?.data ?? [];

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: messages.length ? 'smooth' : 'auto' });
  }, [messages.length, pending, failed]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > MAX_INPUT_HEIGHT ? 'auto' : 'hidden';
  }, [draft]);

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  const send = (text) => {
    const message = text.trim();
    if (!message || ask.isPending) return;
    setFailed(null);
    setPending(message);
    setDraft('');
    ask.mutate(message, {
      onSettled: () => setPending(null),
      onError: (error) => setFailed({ message, reason: describeError(error) }),
    });
  };

  const empty = messages.length === 0 && !pending && !failed;

  return (
    <div className={`${styles.chat} ${compact ? styles.compact : ''}`}>
      <div ref={scrollRef} className={styles.scroll} aria-live="polite">
        {conversation.isPending && <p className={styles.note}>Loading the conversation…</p>}
        {conversation.isError && (
          <div className={styles.errorBox} role="alert">
            <span>The conversation could not be loaded. {describeError(conversation.error)}</span>
            <button type="button" className={styles.linkButton} onClick={() => conversation.refetch()}><RotateCcw size={14} aria-hidden="true" />Try again</button>
          </div>
        )}
        {empty && conversation.isSuccess && (
          <div className={styles.intro}>
            <span className={styles.introIcon}><Sparkles size={20} aria-hidden="true" /></span>
            <h2 className={styles.introTitle}>Ask your AI CFO</h2>
            <p className={styles.introText}>Answers in Uzbek, Russian or English, from your own figures only. It never changes your data.</p>
          </div>
        )}
        {messages.map((m) => (m.role === 'user'
          ? (
            <div key={m.id} className={`${styles.row} ${styles.rowUser}`}>
              <div className={`${styles.bubble} ${styles.user}`}>{m.content}</div>
            </div>
          ) : (
            <div key={m.id} className={`${styles.row} ${styles.rowAssistant}`}>
              <div className={`${styles.bubble} ${styles.assistant}`}>
                <span>{m.content}</span>
                <SourceBadge message={m} />
              </div>
            </div>
          )))}
        {pending && (
          <div className={`${styles.row} ${styles.rowUser}`}>
            <div className={`${styles.bubble} ${styles.user}`}>{pending}</div>
          </div>
        )}
        {pending && <Typing />}
        {failed && (
          <>
            <div className={`${styles.row} ${styles.rowUser}`}>
              <div className={`${styles.bubble} ${styles.user} ${styles.userFailed}`}>{failed.message}</div>
            </div>
            <div className={`${styles.errorBox} ${styles.errorInline}`} role="alert">
              <span>Not sent. {failed.reason}</span>
              <button type="button" className={styles.linkButton} onClick={() => send(failed.message)}><RotateCcw size={14} aria-hidden="true" />Retry</button>
            </div>
          </>
        )}
      </div>

      {(empty || messages.length < 2) && (
        <div className={styles.chips} aria-label="Suggested questions">
          {STARTERS.map((s) => (
            <button key={s.text} type="button" lang={s.lang} className={styles.chip} onClick={() => send(s.text)} disabled={ask.isPending}>{s.text}</button>
          ))}
        </div>
      )}

      <form className={styles.composer} onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <textarea
          ref={inputRef}
          rows={1}
          aria-label="Your question"
          maxLength={1000}
          placeholder="Ask about your money…"
          className={styles.input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }}
        />
        {messages.length > 0 && (
          <button type="button" className={styles.iconButton} onClick={() => setConfirming(true)} aria-label="Clear conversation" title="Clear conversation">
            <Trash2 size={18} aria-hidden="true" />
          </button>
        )}
        <button type="submit" className={styles.send} disabled={!draft.trim() || ask.isPending} aria-label="Send">
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      </form>
      <p className={styles.hint}>Enter to send · Shift+Enter for a new line</p>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => clear.mutate(undefined, {
          onSuccess: () => { setConfirming(false); setFailed(null); toast.success('Conversation cleared'); },
          onError: (error) => toast.error('Could not clear', describeError(error)),
        })}
        loading={clear.isPending}
        destructive
        title="Clear this conversation?"
        description="Your questions and the answers are deleted for you. Your financial data is not affected."
        confirmLabel="Clear"
      />
    </div>
  );
}
