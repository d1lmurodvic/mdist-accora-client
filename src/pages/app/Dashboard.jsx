import { Link } from 'react-router-dom';
import { ArrowRight, FileScan, Receipt, Scale, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { PageHeader } from '../../components/ui/Page.jsx';
import { Card, CardHeader } from '../../components/ui/Card.jsx';
import { Alert, CardSkeleton, EmptyState, ErrorState } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../providers/AuthProvider.jsx';
import { UploadZone } from '../../features/documents/UploadZone.jsx';
import { DocumentStatus } from '../../features/documents/Review.jsx';
import { useDocuments } from '../../features/documents/api.js';
import { DateRangeSelector } from '../../components/ui/DateRangeSelector.jsx';
import { StatCard } from '../../components/finance/StatCard.jsx';
import { formatPeriod } from '../../lib/format.js';
import { drilldownPath } from '../../lib/links.js';
import { CashChart } from '../../features/dashboard/CashChart.jsx';
import { useDashboard, usePeriodParam } from '../../features/dashboard/api.js';
import { useCashSeries } from '../../features/reports/api.js';
import styles from './Dashboard.module.css';

/** Balance, income, expenses and the cash trend for the period: every figure as the API returned it. */
function Overview() {
  // Default: the last 3 months, so a new or demo workspace opens on a meaningful picture.
  const [period, setPeriod] = usePeriodParam('last_3_months');
  const summary = useDashboard(period);
  const cash = useCashSeries(period);
  const d = summary.data;
  const hint = d ? `vs ${formatPeriod(d.previousPeriod)}` : undefined;
  const linkFor = (type) => d && drilldownPath({ path: '/api/v1/transactions', query: { type, from: d.period.start, to: d.period.end } });
  return (
    <section aria-labelledby="overview-heading" className={styles.overview}>
      <div className={styles.overviewHead}>
        <h2 id="overview-heading" className={styles.heading}>Overview</h2>
        <DateRangeSelector value={period} onChange={setPeriod} />
      </div>
      {summary.isError ? <Card><ErrorState error={summary.error} onRetry={() => summary.refetch()} title="Figures could not be loaded" /></Card> : (
        <div className={styles.stats}>
          <StatCard loading={summary.isPending} label="Cash balance" icon={Wallet} money={d?.cash.current} hint={d ? 'Today, all accounts' : undefined} to="/app/reports?tab=cash-flow" />
          <StatCard loading={summary.isPending} label="Income" icon={TrendingUp} money={d?.income.amount} change={d?.income.change.basisPoints} goodWhen="up" hint={hint} to={linkFor('income')} />
          <StatCard loading={summary.isPending} label="Expenses" icon={TrendingDown} money={d?.expenses.amount} change={d?.expenses.change.basisPoints} goodWhen="down" hint={hint} to={linkFor('expense')} />
          <StatCard loading={summary.isPending} label="Net result" icon={Scale} money={d?.netResult.amount} change={d?.netResult.change.basisPoints} goodWhen="up" hint={d ? `${d.transactionCount} transactions` : undefined} to="/app/reports" />
        </div>
      )}
      <Card>
        <CardHeader title="Cash balance" description={cash.data ? formatPeriod(cash.data.period) : undefined} />
        {cash.isPending ? <CardSkeleton lines={4} />
          : cash.isError ? <ErrorState error={cash.error} compact onRetry={() => cash.refetch()} />
          : <div className={styles.chartBox}><CashChart flow={cash.data} /></div>}
      </Card>
    </section>
  );
}

/** Home: the period at a glance, then upload, review and approve, then track the saved transaction. */
export default function Dashboard() {
  const { company } = useAuth();
  const documents = useDocuments({ page: 1, limit: 5, sort: 'createdAt:desc' });
  const rows = documents.data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow={company?.name} title="Your workspace"
        description="Upload a receipt or invoice, review the details, and approve it to update your records." />
      <div className={styles.layout}>
        {company?.isDemo && <Alert tone="warning" title="Demo workspace">This workspace contains fictional sample records.</Alert>}
        <Overview />
        <section aria-labelledby="upload-heading">
          <h2 id="upload-heading" className={styles.heading}>1. Upload a document</h2>
          <UploadZone />
        </section>
        <Card>
          <CardHeader title="2. Review and approve" description="Your latest uploads. Check the details before saving."
            action={<Link to="/app/documents">All documents</Link>} />
          {documents.isPending ? <CardSkeleton lines={3} />
            : documents.isError ? <ErrorState error={documents.error} onRetry={() => documents.refetch()} title="Documents could not be loaded" />
            : rows.length === 0 ? <EmptyState icon={FileScan} title="No documents yet" description="Upload your first invoice or receipt above to get started." compact />
            : <ul className={styles.documents}>
              {rows.map((document) => (
                <li key={document.id}>
                  <Link to={'/app/documents/' + document.id} className={styles.document}>
                    <FileScan size={20} aria-hidden="true" />
                    <span className={styles.filename}>{document.originalFilename ?? 'Untitled document'}</span>
                    <DocumentStatus document={document} />
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>}
        </Card>
        <Card>
          <CardHeader title="3. Track your transactions" description="Find approved expenses and income in your transaction list." />
          <Link to="/app/transactions" className={styles.transactions}><Receipt size={18} aria-hidden="true" /> View transactions <ArrowRight size={16} aria-hidden="true" /></Link>
        </Card>
      </div>
    </>
  );
}
