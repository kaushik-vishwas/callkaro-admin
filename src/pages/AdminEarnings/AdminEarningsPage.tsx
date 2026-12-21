import {useEffect, useState} from 'react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {fetchAdminEarnings, type AdminEarningsSummary} from '../../api/adminEarnings';
import styles from './AdminEarningsPage.module.css';

const RANGES = [1, 7, 30, 90, 3650];

type Line = {
  label: string;
  inr: number;
  /** Exact coins for this line. Defaults to inr × coins-per-rupee. */
  coins?: number;
};

type Section = {title: string; lines: Line[]};

function coinsOf(line: Line, rate: number) {
  return Math.round(line.coins ?? line.inr * rate);
}

function fmtCoins(n: number) {
  return n.toLocaleString('en-IN');
}

function fmtInr(n: number) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});
}

function buildSections(s: AdminEarningsSummary): Section[] {
  return [
    {
      title: 'Admin earnings',
      lines: [
        {label: 'Actual admin earnings (paid)', inr: s.actualAdmin},
        {label: 'Talk-time loss (paid minutes)', inr: s.retained},
      ],
    },
    {
      title: 'Not counted in final',
      lines: [
        {label: 'Admin share from free minutes', inr: s.freeAdmin},
        {label: 'Withdrawal platform fees', inr: s.withdrawalFees},
        {label: 'Receiver payout on free minutes', inr: s.freeReceiver},
        {label: 'Agent payout on free minutes', inr: s.freeAgent},
        {label: 'Value at caller rate (free minutes)', inr: s.freeMinutesValue},
      ],
    },
    {
      title: 'Revenue',
      lines: [
        {label: 'Total revenue (paid minutes)', inr: s.paidGross},
        {label: 'Free minutes gross (not revenue)', inr: s.freeGross},
      ],
    },
    {
      title: 'Recharges',
      lines: [{label: 'Recharges paid', inr: s.rechargePaid, coins: s.rechargedCoins}],
    },
  ];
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

  const rate = summary?.coinsPerRupee ?? 25;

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

        {summary ? (
          <>
            {buildSections(summary).map(section => (
              <section key={section.title} className={styles.section}>
                <h2 className={styles.sectionTitle}>{section.title}</h2>
                <table className={styles.table}>
                  <tbody>
                    {section.lines.map(line => (
                      <tr key={line.label}>
                        <td>{line.label}</td>
                        <td className={styles.num}>{fmtCoins(coinsOf(line, rate))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}

            <section className={styles.final}>
              <p className={styles.finalLabel}>Final admin earnings (actual + talk-time loss)</p>
              <p className={styles.finalCoins}>{fmtCoins(Math.round(summary.netAdmin * rate))} coins</p>
              <p className={styles.finalInr}>{fmtInr(summary.netAdmin)}</p>
              <p className={styles.finalLabel}>After deducting free-minute payouts (receiver + agent)</p>
              <p className={styles.finalCoins}>
                {fmtCoins(Math.round(summary.netAdminAfterDeductions * rate))} coins
              </p>
              <p className={styles.finalInr}>{fmtInr(summary.netAdminAfterDeductions)}</p>
            </section>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
