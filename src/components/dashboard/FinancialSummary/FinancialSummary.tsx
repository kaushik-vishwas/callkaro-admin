import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {
  Banknote,
  Coins,
  Info,
  Landmark,
  Store,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {
  fetchFinancialSummary,
  type FinancialPeriod,
  type FinancialSummary as Summary,
} from '../../../api/dashboard';
import styles from './FinancialSummary.module.css';

const PERIODS: {id: FinancialPeriod; label: string}[] = [
  {id: 'daily', label: 'Today'},
  {id: 'monthly', label: 'This month'},
  {id: 'last90', label: 'Last 90 days'},
  {id: 'all', label: 'All time'},
];

const PERIOD_SUBTITLE: Record<FinancialPeriod, string> = {
  daily: "Today's transactions",
  monthly: "This month's transactions",
  last90: 'Transactions in the last 90 days',
  all: 'Transactions since launch',
};

function inr(value: number): string {
  return `₹${(Number(value) || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
}

function coins(value: number): string {
  return (Number(value) || 0).toLocaleString('en-IN');
}

function pct(value: number): string {
  return `${(Number(value) || 0).toFixed(1).replace(/\.0$/, '')}%`;
}

/** Width for a bar segment, clamped so tiny values still render. */
function barWidth(part: number, total: number): string {
  if (!total || part <= 0) return '0%';
  return `${Math.max(2, Math.min(100, (part / total) * 100))}%`;
}

function Card({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: LucideIcon;
  title: string;
  tone: 'brand' | 'green' | 'amber' | 'blue';
  children: ReactNode;
}) {
  return (
    <section className={styles.card}>
      <header className={styles.cardHead}>
        <span className={`${styles.iconBubble} ${styles[tone]}`} aria-hidden>
          <Icon size={18} strokeWidth={2.25} />
        </span>
        <h3 className={styles.cardTitle}>{title}</h3>
      </header>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: string;
  value: string;
  hint?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <strong className={`${styles.statValue} ${emphasis ? styles.statValueLg : ''}`}>
        {value}
      </strong>
      {hint ? <span className={styles.statHint}>{hint}</span> : null}
    </div>
  );
}

function Skeleton() {
  return (
    <div className={styles.skeletonGrid} aria-hidden>
      {[0, 1, 2, 3].map(i => (
        <div key={i} className={styles.skeletonCard} />
      ))}
    </div>
  );
}

/**
 * Financial summary for the admin dashboard. The period toggle re-fetches every
 * value for the chosen window (today, this week, this month; India time).
 */
export function FinancialSummary() {
  const [period, setPeriod] = useState<FinancialPeriod>('daily');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Only the latest request may update the screen, so a slow earlier response
  // can't overwrite a newer period.
  const latest = useRef(0);

  useEffect(() => {
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    fetchFinancialSummary(period)
      .then(res => {
        if (id === latest.current) setSummary(res.summary);
      })
      .catch(err => {
        if (id === latest.current) {
          setError(err instanceof Error ? err.message : 'Could not load financial summary.');
        }
      })
      .finally(() => {
        if (id === latest.current) setLoading(false);
      });
  }, [period]);

  const activeIndex = PERIODS.findIndex(p => p.id === period);
  const platform = summary?.platform;
  const consumed = summary?.recharge.coinsConsumed;
  const dist = summary?.distribution;
  const receiverPay = summary?.payouts.receiver;
  const payoutTotal = (receiverPay?.paid || 0) + (receiverPay?.pending || 0);
  const isEmpty =
    !!summary &&
    summary.recharge.income === 0 &&
    (consumed?.total || 0) === 0 &&
    (dist?.total || 0) === 0;

  return (
    <section className={styles.wrap} aria-label="Financial summary">
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Financial summary</h2>
          <p className={styles.subtitle}>{PERIOD_SUBTITLE[period]} · India time</p>
        </div>

        <div
          className={styles.segmented}
          role="group"
          aria-label="Reporting period"
          style={{'--active-index': activeIndex} as CSSProperties}>
          <span className={styles.segmentThumb} aria-hidden />
          {PERIODS.map(p => (
            <button
              key={p.id}
              type="button"
              className={`${styles.segment} ${period === p.id ? styles.segmentActive : ''}`}
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {!summary && loading ? <Skeleton /> : null}

      {summary ? (
        <div className={`${styles.body} ${loading ? styles.refreshing : ''}`}>
          {isEmpty ? (
            <p className={styles.emptyNote}>No financial activity in this period yet.</p>
          ) : null}

          <div className={styles.grid}>
            {/* A. Recharge */}
            <Card icon={Wallet} title="Recharge summary" tone="brand">
              <Stat
                label="Total recharge income"
                value={inr(summary.recharge.income)}
                emphasis
              />

              <div className={styles.block}>
                <div className={styles.blockHead}>
                  <span className={styles.statLabel}>Total coin consumption</span>
                  <strong className={styles.blockValue}>
                    {coins(consumed?.total || 0)} coins
                  </strong>
                </div>
                <div className={styles.stackBar} aria-hidden>
                  <span
                    className={styles.segTalk}
                    style={{width: barWidth(consumed?.talk || 0, consumed?.total || 0)}}
                  />
                  <span
                    className={styles.segGift}
                    style={{width: barWidth(consumed?.gifts || 0, consumed?.total || 0)}}
                  />
                </div>
                <div className={styles.legend}>
                  <span>
                    <i className={styles.dotTalk} /> Talk {coins(consumed?.talk || 0)}
                  </span>
                  <span>
                    <i className={styles.dotGift} /> Gifts {coins(consumed?.gifts || 0)}
                  </span>
                </div>
              </div>

              <div className={styles.footnote}>
                <Stat
                  label="Unused user wallet balance"
                  value={`${coins(summary.recharge.unusedWalletBalanceCoins)} coins`}
                  hint="Current balance, all users"
                />
              </div>
            </Card>

            {/* B. Revenue distribution */}
            <Card icon={Coins} title="Revenue distribution" tone="amber">
              <div className={styles.grossRow}>
                <Stat label="Gross revenue" value={inr(platform?.grossInr || 0)} />
                <Stat
                  label="Platform retained"
                  value={inr(platform?.retainedInr || 0)}
                />
                <Stat
                  label="Receiver pool"
                  value={inr(platform?.receiverPoolInr || 0)}
                  hint="Gross minus platform retained"
                />
              </div>

              <div className={styles.stackBar} aria-hidden>
                <span
                  className={styles.segAdmin}
                  style={{width: barWidth(platform?.pool.admin.inr || 0, platform?.receiverPoolInr || 0)}}
                />
                <span
                  className={styles.segAgent}
                  style={{width: barWidth(platform?.pool.agent.inr || 0, platform?.receiverPoolInr || 0)}}
                />
                <span
                  className={styles.segReceiver}
                  style={{width: barWidth(platform?.pool.receiver.inr || 0, platform?.receiverPoolInr || 0)}}
                />
              </div>

              <ul className={styles.shareList}>
                <ShareRow
                  icon={Landmark}
                  label="Admin"
                  configured={platform?.pool.admin.pct ?? 0}
                  amount={platform?.pool.admin.inr || 0}
                  swatch={styles.swatchAdmin}
                />
                <ShareRow
                  icon={Store}
                  label="Agent"
                  configured={platform?.pool.agent.pct ?? 0}
                  amount={platform?.pool.agent.inr || 0}
                  swatch={styles.swatchAgent}
                />
                <ShareRow
                  icon={UserRound}
                  label="Receiver"
                  configured={platform?.pool.receiver.pct ?? 0}
                  amount={platform?.pool.receiver.inr || 0}
                  swatch={styles.swatchReceiver}
                />
              </ul>

              <p className={styles.footnote}>
                <Info size={13} aria-hidden /> Receiver pool split{' '}
                {platform?.pool.admin.pct ?? 0}/{platform?.pool.agent.pct ?? 0}/
                {platform?.pool.receiver.pct ?? 0} (admin / agent / receiver).
              </p>
            </Card>

            {/* C. Payouts */}
            <Card icon={Banknote} title="Payout summary" tone="green">
              <PayoutRow
                label="Receiver payouts"
                paid={receiverPay?.paid || 0}
                pending={receiverPay?.pending || 0}
                paidCount={receiverPay?.paidCount || 0}
                pendingCount={receiverPay?.pendingCount || 0}
                total={payoutTotal}
              />
              <PayoutRow
                label="Agent payouts"
                paid={summary.payouts.agent.paid}
                pending={summary.payouts.agent.pending}
                total={summary.payouts.agent.paid + summary.payouts.agent.pending}
                note={summary.payouts.agent.note}
              />
            </Card>

            {/* D. Admin */}
            <Card icon={Landmark} title="Admin summary" tone="blue">
              <div className={styles.pair}>
                <Stat
                  label="Previous withdrawals"
                  value={inr(summary.admin.previousWithdrawals)}
                />
                <Stat
                  label="Eligible withdrawal"
                  value={inr(summary.admin.eligibleWithdrawal)}
                  emphasis
                />
              </div>
              <p className={styles.footnote}>
                <Info size={13} aria-hidden /> {summary.admin.note}
              </p>
            </Card>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ShareRow({
  icon: Icon,
  label,
  configured,
  amount,
  swatch,
}: {
  icon: LucideIcon;
  label: string;
  configured: number;
  amount: number;
  swatch: string;
}) {
  return (
    <li className={styles.shareRow}>
      <span className={`${styles.swatch} ${swatch}`} aria-hidden />
      <Icon size={15} className={styles.shareIcon} aria-hidden />
      <span className={styles.shareLabel}>
        {label}
        <span className={styles.shareCfg}>{pct(configured)} configured</span>
      </span>
      <span className={styles.shareAmount}>
        {inr(amount)}
      </span>
    </li>
  );
}

function PayoutRow({
  label,
  paid,
  pending,
  paidCount,
  pendingCount,
  total,
  note,
}: {
  label: string;
  paid: number;
  pending: number;
  paidCount?: number;
  pendingCount?: number;
  total: number;
  note?: string;
}) {
  const paidPct = total > 0 ? (paid / total) * 100 : 0;
  return (
    <div className={styles.payout}>
      <div className={styles.payoutHead}>
        <span className={styles.payoutLabel}>{label}</span>
        <span className={styles.payoutTotal}>{inr(total)}</span>
      </div>
      <div className={styles.progress} aria-hidden>
        <span className={styles.progressPaid} style={{width: `${paidPct}%`}} />
      </div>
      <div className={styles.payoutSplit}>
        <span>
          <i className={styles.dotPaid} /> Paid {inr(paid)}
          {paidCount !== undefined ? <em> · {paidCount}</em> : null}
        </span>
        <span>
          <i className={styles.dotPending} /> Pending {inr(pending)}
          {pendingCount !== undefined ? <em> · {pendingCount}</em> : null}
        </span>
      </div>
      {note ? <p className={styles.footnote}>{note}</p> : null}
    </div>
  );
}
