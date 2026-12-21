import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {
  Banknote,
  Coins,
  Info,
  Landmark,
  Store,
  Timer,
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
  {id: 'last7', label: 'Last 7 Days'},
  {id: 'last30', label: 'Last 30 Days'},
  {id: 'last90', label: 'Last 90 Days'},
  {id: 'all', label: 'Overall'},
];

const PERIOD_SUBTITLE: Record<FinancialPeriod, string> = {
  daily: "Today's transactions",
  last7: 'Transactions in the last 7 days',
  last30: 'Transactions in the last 30 days',
  last90: 'Transactions in the last 90 days',
  all: 'Transactions since launch',
};

function inr(value: number): string {
  return `₹${(Number(value) || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
}

function coins(value: number): string {
  return (Number(value) || 0).toLocaleString('en-IN');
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
          style={{'--active-index': activeIndex, '--seg-count': PERIODS.length} as CSSProperties}>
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
                <Stat
                  label="Total talk value"
                  value={inr(platform?.finalSplit.total || 0)}
                  hint="Where every rupee of this period's talk value ends up"
                />
              </div>

              <div className={styles.stackBar} aria-hidden>
                <span
                  className={styles.segAdmin}
                  style={{width: barWidth(platform?.finalSplit.admin || 0, platform?.finalSplit.total || 0)}}
                />
                <span
                  className={styles.segAgent}
                  style={{width: barWidth(platform?.finalSplit.agent || 0, platform?.finalSplit.total || 0)}}
                />
                <span
                  className={styles.segReceiver}
                  style={{width: barWidth(platform?.finalSplit.receiver || 0, platform?.finalSplit.total || 0)}}
                />
              </div>

              <ul className={styles.shareList}>
                <ShareRow
                  icon={Landmark}
                  label="Admin"
                  sub="Talk-time loss + commission earned"
                  amount={platform?.finalSplit.admin || 0}
                  swatch={styles.swatchAdmin}
                />
                <ShareRow
                  icon={Store}
                  label="Agent"
                  sub="Earned this period"
                  amount={platform?.finalSplit.agent || 0}
                  swatch={styles.swatchAgent}
                />
                <ShareRow
                  icon={UserRound}
                  label="Receiver"
                  sub="Earned this period"
                  amount={platform?.finalSplit.receiver || 0}
                  swatch={styles.swatchReceiver}
                />
              </ul>

              <p className={styles.footnote}>
                <Info size={13} aria-hidden /> Admin {inr(platform?.finalSplit.admin || 0)} + agent{' '}
                {inr(platform?.finalSplit.agent || 0)} + receiver{' '}
                {inr(platform?.finalSplit.receiver || 0)} = {inr(platform?.finalSplit.total || 0)}.
              </p>

            </Card>

            {/* B2. Talk time (admin, separate from earnings) */}
            <Card icon={Timer} title="Talk time (admin)" tone="blue">
              <Stat
                label="Total talk value"
                value={inr(platform?.grossInr || 0)}
                hint="Everything callers were charged for calls"
              />
              <div className={styles.footnote}>
                <Stat
                  label="Talk-time loss (admin)"
                  value={inr(platform?.talkLossInr || 0)}
                  hint="Not an earning. The part of the charge not paid to receivers"
                />
              </div>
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
                note={`Earned this period: ${inr(receiverPay?.earned || 0)}. Pending = earned minus paid out.`}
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
  sub,
  amount,
  swatch,
}: {
  icon: LucideIcon;
  label: string;
  sub: string;
  amount: number;
  swatch: string;
}) {
  return (
    <li className={styles.shareRow}>
      <span className={`${styles.swatch} ${swatch}`} aria-hidden />
      <Icon size={15} className={styles.shareIcon} aria-hidden />
      <span className={styles.shareLabel}>
        {label}
        <span className={styles.shareCfg}>{sub}</span>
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
