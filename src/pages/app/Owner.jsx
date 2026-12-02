import { useQuery } from '@tanstack/react-query';
import { Bot, FileScan, Receipt, ShieldCheck, Users } from 'lucide-react';
import { api } from '../../lib/api/client.js';
import { useAuth } from '../../providers/AuthProvider.jsx';
import { PageHeader, Avatar } from '../../components/ui/Page.jsx';
import { Card, CardHeader } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { CardSkeleton, EmptyState, ErrorState } from '../../components/ui/Feedback.jsx';
import { DataTable } from '../../components/ui/Table.jsx';
import { formatDate, formatRelativeTime } from '../../lib/format.js';
import styles from './Owner.module.css';

const PROVIDER_NAMES = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter', google_document_ai: 'Google Document AI', free_chain: 'Free AI chain', unknown: 'Unknown' };
const providerName = (id) => PROVIDER_NAMES[id] ?? id;
/** Only the models that actually answer; the chain itself (free_chain) is not a provider. */
const REAL_PROVIDERS = new Set(['gemini', 'groq', 'openrouter']);
const count = (n) => Number(n ?? 0).toLocaleString('en-US');
const plural = (n, one, many) => `${count(n)} ${n === 1 ? one : many}`;

function useOwnerOverview(enabled) {
  return useQuery({
    queryKey: ['owner', 'overview'],
    queryFn: async ({ signal }) => (await api.get('/owner/overview', { signal })).data,
    enabled,
    refetchInterval: 60_000,
  });
}

/** One plain count with its label and a short explanation. */
function Kpi({ icon: Icon, label, value, hint, children }) {
  return (
    <Card size="md" className={styles.kpi}>
      <span className={styles.kpiLabel}><span className={styles.kpiIcon}><Icon size={15} aria-hidden="true" /></span>{label}</span>
      <span className={`${styles.kpiValue} tabular`}>{value}</span>
      {hint && <span className={styles.kpiHint}>{hint}</span>}
      {children}
    </Card>
  );
}

/** Daily AI calls for the last 7 days as stacked bars (assistant answers + document reads). */
function UsageChart({ daily }) {
  const max = Math.max(1, ...daily.map((d) => d.total));
  return (
    <figure className={styles.chart}>
      <div className={styles.bars} role="img" aria-label={`AI calls per day, last 7 days: ${daily.map((d) => `${formatDate(d.date, { month: 'short', day: 'numeric' })} ${d.total}`).join(', ')}`}>
        {daily.map((d) => (
          <div key={d.date} className={styles.barCol}>
            <span className={`${styles.barValue} tabular`}>{d.total || ''}</span>
            <div className={styles.barTrack}>
              <span className={styles.barDocument} style={{ height: `${(d.document / max) * 100}%` }} />
              <span className={styles.barAssistant} style={{ height: `${(d.assistant / max) * 100}%` }} />
            </div>
            <span className={styles.barDay}>{formatDate(d.date, { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
      <figcaption className={styles.legend}>
        <span><i className={styles.swatchAssistant} aria-hidden="true" />AI Assistant answers</span>
        <span><i className={styles.swatchDocument} aria-hidden="true" />Document reads</span>
      </figcaption>
    </figure>
  );
}

const memberColumns = [
  {
    key: 'name', header: 'Member', render: (m) => (
      <span className={styles.member}>
        <Avatar name={m.user.name} size={32} />
        <span className={styles.memberText}>
          <span className={styles.memberName}>{m.user.name}</span>
          <span className={styles.memberEmail}>{m.user.email}</span>
        </span>
      </span>
    ),
  },
  { key: 'role', header: 'Role', render: (m) => <Badge tone={m.role === 'owner' ? 'primary' : 'neutral'}>{m.role === 'owner' ? 'Owner' : 'Member'}</Badge> },
  { key: 'lastLoginAt', header: 'Last sign-in', render: (m) => (m.lastLoginAt ? <time dateTime={m.lastLoginAt} title={new Date(m.lastLoginAt).toLocaleString()}>{formatRelativeTime(m.lastLoginAt)}</time> : <span className={styles.muted}>Never</span>) },
  { key: 'lastActiveAt', header: 'Last active', render: (m) => (m.lastActiveAt ? <time dateTime={m.lastActiveAt}>{formatRelativeTime(m.lastActiveAt)}</time> : <span className={styles.muted}>—</span>) },
  { key: 'assistantQuestions', header: 'AI questions', align: 'end', render: (m) => <span className="tabular">{count(m.assistantQuestions)}</span> },
];

/**
 * Owner panel: who uses the workspace and how much AI it consumes. Owners
 * only — the menu hides it from members and the API answers them with 403.
 */
export default function Owner() {
  const { role } = useAuth();
  const isOwner = role === 'owner';
  const overview = useOwnerOverview(isOwner);
  const d = overview.data;

  if (!isOwner) {
    return (
      <>
        <PageHeader title="Owner panel" />
        <Card><EmptyState icon={ShieldCheck} title="Only the company owner can open this page" description="Ask the owner of this workspace if you need usage figures." /></Card>
      </>
    );
  }

  const cap = d?.ai.assistantCap;
  const capPercent = cap ? Math.round((cap.used / Math.max(cap.limit, 1)) * 100) : 0;

  return (
    <>
      <PageHeader title="Owner panel" description="Who uses your workspace and how much AI it uses. Updated every minute." />

      {overview.isError ? (
        <Card><ErrorState error={overview.error} onRetry={() => overview.refetch()} title="The overview could not be loaded" /></Card>
      ) : (
        <div className={styles.page}>
          <div className={styles.kpis}>
            {overview.isPending ? Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />) : (
              <>
                <Kpi icon={Users} label="Members" value={count(d.members.length)} hint={`${plural(d.members.filter((m) => m.role === 'owner').length, 'owner', 'owners')} · ${plural(d.members.filter((m) => m.role !== 'owner').length, 'member', 'members')}`} />
                <Kpi icon={FileScan} label="Documents" value={count(d.documents.total)} hint={`${count(d.documents.ready)} ready · ${count(d.documents.processing)} reading · ${count(d.documents.failed)} need review`} />
                <Kpi icon={Receipt} label="Transactions" value={count(d.transactions.total)} hint="All recorded, any date" />
                <Kpi icon={Bot} label="AI calls today" value={count(d.ai.today)} hint={`${count(d.ai.last7Days)} in the last 7 days`}>
                  <div className={styles.cap}>
                    <div className={styles.capTrack} role="progressbar" aria-label="AI Assistant daily limit used" aria-valuemin={0} aria-valuemax={cap.limit} aria-valuenow={cap.used}>
                      <span className={`${styles.capFill} ${capPercent >= 80 ? styles.capHigh : ''}`} style={{ width: `${capPercent}%` }} />
                    </div>
                    <span className={styles.kpiHint}>Assistant limit: {count(cap.used)} of {count(cap.limit)} used today</span>
                  </div>
                </Kpi>
              </>
            )}
          </div>

          <div className={styles.split}>
            <Card className={styles.members}>
              <CardHeader title="Members activity" description="Sign-ins and AI Assistant questions per person." />
              <DataTable
                columns={memberColumns}
                rows={d?.members}
                loading={overview.isPending}
                caption="Members of this company"
                empty={<EmptyState icon={Users} title="No members yet" compact />}
              />
            </Card>

            <Card className={styles.usage}>
              <CardHeader title="AI usage" description="Model calls in the last 7 days." />
              {overview.isPending ? <CardSkeleton lines={4} /> : (
                <>
                  <UsageChart daily={d.ai.daily} />
                  <div className={styles.providers}>
                    <h3 className={styles.providersTitle}>By provider</h3>
                    {d.ai.byProvider.some((p) => REAL_PROVIDERS.has(p.provider)) ? (
                      <ul className={styles.providerList}>
                        {d.ai.byProvider.filter((p) => REAL_PROVIDERS.has(p.provider)).map((p) => (
                          <li key={p.provider}><span>{providerName(p.provider)}</span><span className="tabular">{count(p.count)}</span></li>
                        ))}
                      </ul>
                    ) : <p className={styles.muted}>No AI calls in the last 7 days.</p>}
                  </div>
                </>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
