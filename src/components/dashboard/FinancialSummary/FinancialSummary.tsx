import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {
  Banknote,
  Coins,
  Gift,
  Info,
  Landmark,
  MessageSquare,
  Phone,
  Store,
  Timer,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {
  fetchFinancialSummary,
  type CashTrail,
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

type CashSource = 'all' | 'calls' | 'chat' | 'gifts';

const SOURCE_LABEL: Record<CashSource, string> = {
  all: 'Total used cash',
  calls: 'Talk calls cash',
  chat: 'Chat cash',
  gifts: 'Gifts cash',
};

function inr(value: number): string {
  return `₹${(Number(value) || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
}

function coins(value: number): string {
  return (Number(value) || 0).toLocaleString('en-IN');
}

/** Share of a total as a whole percentage. */
function pctOf(part: number, total: number): string {
  if (!total || part <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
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
 * Financial summary for the admin dashboard. Money is shown as cash: what callers paid,
 * how much of it was used, and where the used cash went. The coin-rate value is only a
 * footnote reference. The period toggle re-fetches every value for the chosen window.
 */
export function FinancialSummary() {
  const [period, setPeriod] = useState<FinancialPeriod>('daily');
  const [source, setSource] = useState<CashSource>('all');
  const [party, setParty] = useState<'receiver' | 'agent'>('receiver');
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
  const trail: CashTrail | undefined = summary?.cashTrail;
  const receiverPay = summary?.payouts.receiver;
  const payoutTotal = (receiverPay?.paid || 0) + (receiverPay?.pending || 0);
  const isEmpty =
    !!summary &&
    summary.recharge.income === 0 &&
    (summary.recharge.coinsConsumed.total || 0) === 0;

  const cashIn = trail?.cashReceived || 0;
  const usedCash = trail?.usedCash || 0;
  const unusedCash = trail?.unusedCash || 0;
  const receiverCashShare = trail
    ? round2(
        trail.bySource.calls.receiver + trail.bySource.chat.receiver + trail.bySource.gifts.receiver,
      )
    : 0;

  // Selected view: one source, or all three added together (with their splits added too).
  const bySource = trail?.bySource;
  const shown = bySource
    ? source === 'all'
      ? {
          cash: round2(bySource.calls.cash + bySource.chat.cash + bySource.gifts.cash),
          admin: round2(bySource.calls.admin + bySource.chat.admin + bySource.gifts.admin),
          agent: round2(bySource.calls.agent + bySource.chat.agent + bySource.gifts.agent),
          receiver: round2(
            bySource.calls.receiver + bySource.chat.receiver + bySource.gifts.receiver,
          ),
        }
      : bySource[source]
    : {cash: 0, admin: 0, agent: 0, receiver: 0};
  const topUp = round2((trail?.receiverEarned.total || 0) - receiverCashShare);
  const finalAdminCash = round2((trail?.adminCash.total || 0) - topUp);
  const agentCashShare = trail
    ? round2(trail.bySource.calls.agent + trail.bySource.chat.agent + trail.bySource.gifts.agent)
    : 0;
  const isAgent = party === 'agent';
  const partyCash = isAgent ? agentCashShare : receiverCashShare;
  const partyCredited = trail ? (isAgent ? trail.agentEarned.total : trail.receiverEarned.total) : 0;
  const partyTopUp = round2(partyCredited - partyCash);
  const partyRows = trail ? (isAgent ? trail.agentEarned : trail.receiverEarned) : null;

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

      {summary && trail ? (
        <div className={`${styles.body} ${loading ? styles.refreshing : ''}`}>
          {isEmpty ? (
            <p className={styles.emptyNote}>No financial activity in this period yet.</p>
          ) : null}

          <div className={styles.grid}>
            {/* A. Cash trail: cash in, used and unused */}
            <Card icon={Wallet} title="Cash trail" tone="brand">
              <Stat label="Total cash received" value={inr(cashIn)} emphasis />

              <div className={styles.block}>
                <div className={styles.blockHead}>
                  <span className={styles.statLabel}>Used or unused</span>
                  <strong className={styles.blockValue}>{pctOf(usedCash, cashIn)} used</strong>
                </div>
                <div className={styles.stackBar} aria-hidden>
                  <span className={styles.segTalk} style={{width: barWidth(usedCash, cashIn)}} />
                  <span className={styles.segGift} style={{width: barWidth(unusedCash, cashIn)}} />
                </div>
                <div className={styles.legend}>
                  <span>
                    <i className={styles.dotTalk} /> Used {inr(usedCash)}
                  </span>
                  <span>
                    <i className={styles.dotGift} /> Unused {inr(unusedCash)}
                  </span>
                </div>
              </div>

              <div className={styles.pair}>
                <Stat label="Cash used by callers" value={inr(usedCash)} />
                <Stat label="Unused wallet cash (owed)" value={inr(unusedCash)} />
              </div>

              {trail.freeRewardCoins > 0 ? (
                <p className={styles.footnote}>
                  <Info size={13} aria-hidden /> Free reward coins in wallets (promo, reward and
                  milestone bonuses): {coins(trail.freeRewardCoins)}. Not counted as cash owed.
                </p>
              ) : null}

              {trail.reconciliation.otherCoins !== 0 ? (
                <p className={styles.footnote}>
                  <Info size={13} aria-hidden /> Other coin credits not traced to a purchase:{' '}
                  {coins(trail.reconciliation.otherCoins)} coins (all-time check).
                </p>
              ) : null}
            </Card>

            {/* B. Used cash breakdown, with a source dropdown */}
            <Card icon={Coins} title="Used cash breakdown" tone="amber">
              <div className={styles.block}>
                <label htmlFor="cash-source" className={styles.statLabel}>
                  Show
                </label>
                <select
                  id="cash-source"
                  value={source}
                  onChange={e => setSource(e.target.value as CashSource)}
                  style={{
                    marginTop: 6,
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #E5E7EB',
                    fontSize: 14,
                    background: '#FFFFFF',
                  }}>
                  <option value="all">All (calls + chat + gifts)</option>
                  <option value="calls">Calls</option>
                  <option value="chat">Chat</option>
                  <option value="gifts">Gifts</option>
                </select>
              </div>

              <Stat label={SOURCE_LABEL[source]} value={inr(shown.cash)} />

              <ul className={styles.shareList}>
                <ShareRow
                  icon={Landmark}
                  label="Admin"
                  amount={shown.admin}
                  swatch={styles.swatchAdmin}
                />
                <ShareRow
                  icon={Store}
                  label="Agent"
                  amount={shown.agent}
                  swatch={styles.swatchAgent}
                />
                <ShareRow
                  icon={UserRound}
                  label="Receiver"
                  amount={shown.receiver}
                  swatch={styles.swatchReceiver}
                />
              </ul>

            </Card>

            {/* C. Receiver earnings: cash share, with the platform top-up shown as a cost */}
            <Card icon={UserRound} title={isAgent ? 'Agent earnings' : 'Receiver earnings'} tone="blue">
              <div role="tablist" aria-label="Earnings view" style={{display: 'flex', gap: 8, marginBottom: 12}}>
                {(['receiver', 'agent'] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={party === p}
                    onClick={() => setParty(p)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 8,
                      border: '1px solid #E5E7EB',
                      background: party === p ? '#111827' : '#FFFFFF',
                      color: party === p ? '#FFFFFF' : '#111827',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}>
                    {p === 'receiver' ? 'Receiver' : 'Agent'}
                  </button>
                ))}
              </div>

              <Stat label={`${isAgent ? 'Agent' : 'Receiver'} gets from used cash`} value={inr(partyCash)} />
              <Stat
                label="Credited above cash collected"
                value={inr(partyTopUp)}
                hint="Earnings are credited at the standard coin rate. Callers who paid with offers received more coins per ₹1, so cash collected is lower. Free welcome minutes are also included."
              />
              <Stat label={`Total credited to ${isAgent ? 'agents' : 'receivers'}`} value={inr(partyCredited)} emphasis />

              <ul className={styles.shareList}>
                <ShareRow
                  icon={Phone}
                  label="Calls"
                  amount={partyRows?.calls || 0}
                  swatch={styles.swatchReceiver}
                />
                <ShareRow
                  icon={MessageSquare}
                  label="Chat"
                  amount={partyRows?.chat || 0}
                  swatch={styles.swatchReceiver}
                />
                <ShareRow
                  icon={Gift}
                  label="Gifts"
                  amount={partyRows?.gifts || 0}
                  swatch={styles.swatchReceiver}
                />
                <ShareRow
                  icon={Timer}
                  label="Free talk time"
                  amount={partyRows?.freeMinutes || 0}
                  swatch={styles.swatchReceiver}
                />
              </ul>

              <p className={styles.footnote}>
                <Info size={13} aria-hidden /> The platform covers the top-up.
              </p>
            </Card>

            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            {/* D. Payouts */}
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
              />
            </Card>

            {/* E. Admin */}
            <Card icon={Landmark} title="Admin summary" tone="blue">
              <div className={styles.pair}>
                <Stat
                  label="Previous withdrawals"
                  value={inr(summary.admin.previousWithdrawals)}
                />
                <Stat
                  label="Admin total (cash)"
                  value={inr(trail.adminCash.total)}
                />
              </div>
              <div style={{display: 'grid', gap: 6, marginTop: 4}}>
                <div style={{fontSize: 12, fontWeight: 700, color: '#15803D'}}>Money in</div>
                <FlowRow label="Talk-time loss" amount={trail.adminCash.talkLoss} color="#16A34A" />
                <FlowRow label="Calls commission" amount={trail.adminCash.callsCommission} color="#16A34A" />
                <FlowRow label="Chat commission" amount={trail.adminCash.chatCommission} color="#16A34A" />
                <FlowRow label="Gifts commission" amount={trail.adminCash.giftsCommission} color="#16A34A" />
                <FlowRow label="Total in" amount={trail.adminCash.total} color="#15803D" bold />

                <div style={{fontSize: 12, fontWeight: 700, color: '#B91C1C', marginTop: 6}}>Deducted</div>
                <FlowRow label="Receiver top-up" amount={-topUp} color="#DC2626" />

                <div style={{borderTop: '1px solid #E5E7EB', marginTop: 6, paddingTop: 6}}>
                  <FlowRow label="Final admin cash" amount={finalAdminCash} color="#111827" bold />
                </div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginTop: 8}}>
                  <span style={{fontSize: 14, fontWeight: 600, color: '#1D4ED8'}}>Withdrawable (current rule: commission only)</span>
                  <span style={{fontSize: 28, fontWeight: 800, color: '#1D4ED8'}}>{inr(summary.admin.eligibleWithdrawal)}</span>
                </div>
              </div>
            </Card>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function round2(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** One line of the admin money flow: label on the left, amount on the right, in a colour. */
function FlowRow({
  label,
  amount,
  color,
  bold = false,
}: {
  label: string;
  amount: number;
  color: string;
  bold?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        fontSize: 14,
        color,
        fontWeight: bold ? 700 : 500,
      }}>
      <span>{label}</span>
      <span>{amount < 0 ? `− ${inr(Math.abs(amount))}` : inr(amount)}</span>
    </div>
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
  sub?: string;
  amount: number;
  swatch: string;
}) {
  return (
    <li className={styles.shareRow}>
      <span className={`${styles.swatch} ${swatch}`} aria-hidden />
      <Icon size={15} className={styles.shareIcon} aria-hidden />
      <span className={styles.shareLabel}>
        {label}
        {sub ? <span className={styles.shareCfg}>{sub}</span> : null}
      </span>
      <span className={styles.shareAmount}>{inr(amount)}</span>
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
