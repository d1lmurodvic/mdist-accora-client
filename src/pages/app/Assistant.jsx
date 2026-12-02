import { PageHeader } from '../../components/ui/Page.jsx';
import { AiChat } from '../../features/assistant/AiChat.jsx';
import styles from '../../features/assistant/AssistantPage.module.css';

/** The AI CFO on its own page: the same conversation as the floating panel. */
export default function Assistant() {
  return (
    <>
      <PageHeader title="AI Assistant" description="Ask about your cash, profit, debts and forecast in Uzbek, Russian or English. Answers use only your own figures." />
      <div className={styles.frame}><AiChat autoFocus /></div>
    </>
  );
}
