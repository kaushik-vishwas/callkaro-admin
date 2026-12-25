import {useEffect, useState} from 'react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {fetchAdminEarnings, type AdminEarningsSummary} from '../../api/adminEarnings';
import styles from './AdminEarningsPage.module.css';

const RANGES = [1, 7, 30, 90, 3650];

type Row = {label: string; inr: number; note?: string};

function fmtInr(n: number) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});
}

function Table({rows}: {rows: Row[]}) {
  return (
    <table className={styles.table}>
      <tbody>
        {rows.map(row => (
          <tr key={row.label}>
            <td>
              {row.label}
              {row.note ? <div className={styles.note}>{row.note}</div> : null}
            </td>
            <td className={styles.num}>{fmtInr(row.inr)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AdminEarningsPage() {
  const [days, setDays] = useState(7);
  const [summary, setSummary] = useState<AdminEarningsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAdminEarnings(days)
      .then(res => {
        if (!cancelled) setSummary(res.summary);
      })
      .catch(err => {
        if (!cancelled) setError(err?.message || 'Could not load admin earnings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const cash = summary?.cashBasis;

  return (
    <DashboardShell>
      <div className={styles.page}>
        <header className={styles.header}>
          <h1 className={styles.title}>Admin Earnings</h1>
          <select
            className={styles.select}
            aria-label="Period"
            value={days}
            onChange={e => setDays(Number(e.target.value))}>
            {RANGES.map(r => (
              <option key={r} value={r}>
                {r === 1 ? 'Today' : r === 3650 ? 'Overall' : `Last ${r} Days`}
              </option>
            ))}
          </select>
        </header>

        {error ? <p className={styles.error}>{error}</p> : null}
        {loading && !summary ? <p className={styles.muted}>Loading…</p> : null}

        {summary && cash ? (
          <>
            <section className={styles.final}>
              <p className={styles.finalLabel}>Final admin cash (what the admin actually keeps)</p>
              <p className={styles.finalInr}>{fmtInr(cash.finalAdminCash)}</p>
              <p className={styles.finalLabel}>Withdrawable now (commission only, current rule)</p>
              <p className={styles.finalInr}>{fmtInr(cash.withdrawable)}</p>
            </section>

            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>1. Money in: what callers paid</h2>
              <Table
                rows={[
                  {label: 'Talk-time loss', inr: cash.talkLoss, note: 'Coins not billed for talk time'},
                  {label: 'Calls commission', inr: cash.callsCommission},
                  {label: 'Chat commission', inr: cash.chatCommission},
                  {label: 'Gift commission', inr: cash.giftsCommission},
                ]}
              />
              <table className={styles.table}>
                <tbody>
                  <tr className={styles.totalRow}>
                    <td>Total money in</td>
                    <td className={styles.num}>{fmtInr(cash.moneyIn)}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>2. Deducted</h2>
              <Table
                rows={[
                  {
                    label: 'Receiver top-up',
                    inr: -cash.receiverTopUp,
                    note: 'Receivers credited more than the cash they were paid for (offers and free minutes)',
                  },
                ]}
              />
              <table className={styles.table}>
                <tbody>
                  <tr className={styles.totalRow}>
                    <td>Final admin cash</td>
                    <td className={styles.num}>{fmtInr(cash.finalAdminCash)}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>3. Ledger detail (commission at standard coin rate)</h2>
              <Table
                rows={[
                  {label: 'Commission on paid calls, chat and gifts', inr: summary.actualAdmin},
                  {label: 'Talk-time loss (ledger)', inr: summary.retained},
                  {label: 'Admin share from free minutes (not counted)', inr: summary.freeAdmin},
                  {label: 'Receiver payout on free minutes', inr: summary.freeReceiver},
                  {label: 'Agent payout on free minutes', inr: summary.freeAgent},
                  {label: 'Withdrawal platform fees', inr: summary.withdrawalFees},
                ]}
              />
            </section>

            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>4. Revenue</h2>
              <Table
                rows={[
                  {label: 'Revenue from paid minutes', inr: summary.paidGross},
                  {label: 'Free minutes (not revenue)', inr: summary.freeGross},
                  {label: 'Value of free minutes at caller rate', inr: summary.freeMinutesValue},
                  {label: 'Recharges paid', inr: summary.rechargePaid},
                ]}
              />
            </section>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
