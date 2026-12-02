import { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Maximize2, Sparkles, X } from 'lucide-react';
import { AiChat } from './AiChat.jsx';
import styles from './AssistantLauncher.module.css';

/**
 * A floating "AI Assistant" button on every app page (bottom right; above the
 * bottom bar on phones) that opens the chat in a panel — a full-screen sheet
 * on phones. Hidden on the assistant page itself.
 */
export function AssistantLauncher() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname.startsWith('/app/assistant')) return null;

  return (
    <>
      {open && (
        <section className={styles.panel} role="dialog" aria-modal="false" aria-labelledby={titleId}>
          <header className={styles.head}>
            <span className={styles.mark}><Sparkles size={16} aria-hidden="true" /></span>
            <h2 id={titleId} className={styles.title}>AI Assistant</h2>
            <Link to="/app/assistant" className={styles.headButton} aria-label="Open full page" title="Open full page"><Maximize2 size={16} aria-hidden="true" /></Link>
            <button type="button" className={styles.headButton} onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18} aria-hidden="true" /></button>
          </header>
          <div className={styles.body}><AiChat compact autoFocus /></div>
        </section>
      )}
      <button
        type="button"
        className={`${styles.fab} ${open ? styles.fabOpen : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close AI Assistant' : 'Open AI Assistant'}
      >
        {open ? <X size={22} aria-hidden="true" /> : <Sparkles size={22} aria-hidden="true" />}
        {!open && <span className={styles.fabLabel}>Ask AI</span>}
      </button>
    </>
  );
}
