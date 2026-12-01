import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Eye, X} from 'lucide-react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {EmptyTableState} from '../../components/shared/EmptyTableState/EmptyTableState';
import {ApiError} from '../../api/client';
import {formatInr, formatNumber} from '../../api/receivers';
import {
  fetchReceiverWithdrawalDetail,
  fetchReceiverWithdrawals,
  fetchWithdrawalRules,
  updateWithdrawalRules,
  type ReceiverWithdrawalDetail,
  type ReceiverWithdrawalRow,
  type WithdrawalRules,
} from '../../api/withdrawalRules';
import styles from './WithdrawalRulesPage.module.css';

const PAGE_SIZE = 25;

function formatIst(value: string | null | undefined) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatRemaining(seconds: number) {
  if (seconds <= 0) return 'now';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

function RulesPanel({rules, onSaved}: {rules: WithdrawalRules; onSaved: (next: WithdrawalRules) => void}) {
  const [draft, setDraft] = useState<WithdrawalRules>(rules);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => setDraft(rules), [rules]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(draft.thresholdCoins) || draft.thresholdCoins < 1) {
      setError('Threshold must be a whole number of coins, 1 or more.');
      return;
    }
    if (draft.immediatePct + draft.lockedPct !== 100) {
      setError('Immediate % and locked % must add up to 100.');
      return;
    }
    if (!Number.isInteger(draft.lockHours) || draft.lockHours < 0) {
      setError('Waiting period must be a whole number of hours, 0 or more.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await updateWithdrawalRules({
        enabled: draft.enabled,
        thresholdCoins: draft.thresholdCoins,
        immediatePct: draft.immediatePct,
        lockedPct: draft.lockedPct,
        lockHours: draft.lockHours,
      });
      onSaved(result.rules);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save rules.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Withdrawal rules</h2>
          <p className={styles.panelHint}>
            A receiver unlocks withdrawals after earning the threshold in coins. At that point, the locked share of
            their balance is held until the waiting period ends. Changes apply to the next check.
          </p>
        </div>
      </div>

      <form className={styles.settingsGrid} onSubmit={onSubmit}>
        <label className={styles.field}>
          <span>Withdrawal system</span>
          <select
            value={draft.enabled ? 'on' : 'off'}
            onChange={e => setDraft({...draft, enabled: e.target.value === 'on'})}
          >
            <option value="on">Enabled</option>
            <option value="off">Disabled</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Eligibility threshold (coins)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={draft.thresholdCoins}
            onChange={e => setDraft({...draft, thresholdCoins: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Immediate withdrawal (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={draft.immediatePct}
            onChange={e => setDraft({...draft, immediatePct: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Locked share (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={draft.lockedPct}
            onChange={e => setDraft({...draft, lockedPct: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Waiting period (hours)</span>
          <input
            type="number"
            min={0}
            max={8760}
            step={1}
            value={draft.lockHours}
            onChange={e => setDraft({...draft, lockHours: Number(e.target.value)})}
          />
        </label>
        <div className={styles.settingsActions}>
          {error ? <span className={styles.inlineError}>{error}</span> : null}
          {saved ? <span className={styles.inlineOk}>Saved</span> : null}
          <button type="submit" className={styles.primaryBtn} disabled={saving}>
            {saving ? 'Saving…' : 'Save rules'}
          </button>
        </div>
      </form>
      <p className={styles.panelHint}>
        Minimum balance that must stay in the wallet: {formatInr(rules.minBalanceInr)} (set in Monetary Config).
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Receiver detail
// ---------------------------------------------------------------------------

function ReceiverDetailModal({receiverId, onClose}: {receiverId: string; onClose: () => void}) {
  const [detail, setDetail] = useState<ReceiverWithdrawalDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReceiverWithdrawalDetail(receiverId)
      .then(setDetail)
      .catch(err => setError(err instanceof ApiError ? err.message : 'Failed to load detail.'));
  }, [receiverId]);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.modalWide}>
        <div className={styles.modalHeader}>
          <h2>Withdrawals · {detail?.receiver.name || 'Receiver'}</h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {!detail && !error ? <p className={styles.panelHint}>Loading…</p> : null}
        {detail ? (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Eligibility</span>
                <strong className={styles.statValue}>
                  {detail.state.eligible ? `Eligible since ${formatIst(detail.state.eligibleAt)}` : 'Not yet eligible'}
                </strong>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Credited coins</span>
                <strong className={styles.statValue}>
                  {formatNumber(detail.state.creditedCoins)} / {formatNumber(detail.state.thresholdCoins)}
                </strong>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Wallet</span>
                <strong className={styles.statValue}>{formatInr(detail.state.walletBalanceInr)}</strong>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Locked</span>
                <strong className={styles.statValue}>
                  {formatInr(detail.state.lockedInr)}
                  {detail.state.nextUnlockAt ? ` · unlocks ${formatRemaining(detail.state.nextUnlockInSeconds)}` : ''}
                </strong>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Available</span>
                <strong className={styles.statValue}>{formatInr(detail.state.availableInr)}</strong>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statLabel}>Max withdrawable now</span>
                <strong className={styles.statValue}>{formatInr(detail.state.maxWithdrawableInr)}</strong>
              </div>
            </div>

            <h3 className={styles.panelTitle}>Holds</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Unlocks (IST)</th>
                    <th>Released</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.holds.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={styles.emptyCell}>
                        <EmptyTableState label="No holds for this receiver." />
                      </td>
                    </tr>
                  ) : null}
                  {detail.holds.map(hold => (
                    <tr key={hold.id}>
                      <td className={styles.amount}>{formatInr(hold.amountInr)}</td>
                      <td>
                        <span className={hold.status === 'locked' ? styles.pill_locked : styles.pill_eligible}>
                          {hold.status === 'locked' ? 'Locked' : 'Released'}
                        </span>
                      </td>
                      <td>{formatIst(hold.unlockAt)}</td>
                      <td>{formatIst(hold.releasedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className={styles.panelTitle}>Withdrawal history</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Requested (IST)</th>
                    <th>Amount</th>
                    <th>Net</th>
                    <th>Status</th>
                    <th>UTR</th>
                    <th>Paid (IST)</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.withdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className={styles.emptyCell}>
                        <EmptyTableState label="No withdrawals yet." />
                      </td>
                    </tr>
                  ) : null}
                  {detail.withdrawals.map(w => (
                    <tr key={w.id}>
                      <td>{formatIst(w.createdAt)}</td>
                      <td className={styles.amount}>{formatInr(w.amountInr)}</td>
                      <td>{formatInr(w.netInr)}</td>
                      <td>{w.status}</td>
                      <td className={styles.mono}>{w.utr || '—'}</td>
                      <td>{formatIst(w.paidAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Receiver-wise status
// ---------------------------------------------------------------------------

function ReceiverPanel() {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ReceiverWithdrawalRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchReceiverWithdrawals({search: term, filter, page, limit: PAGE_SIZE});
      setRows(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load receivers.');
    } finally {
      setLoading(false);
    }
  }, [term, filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Receiver withdrawal status</h2>
          <p className={styles.panelHint}>Eligibility, balances and locks for every receiver.</p>
        </div>
        <form
          className={styles.rangeRow}
          onSubmit={e => {
            e.preventDefault();
            setTerm(search.trim());
            setPage(1);
          }}
        >
          <label className={styles.filterField}>
            <span>Search name</span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Receiver name" />
          </label>
          <label className={styles.filterField}>
            <span>Show</span>
            <select
              value={filter}
              onChange={e => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="eligible">Eligible</option>
              <option value="not_eligible">Not eligible</option>
              <option value="locked">Has locked balance</option>
            </select>
          </label>
          <button type="submit" className={styles.secondaryBtn}>
            Search
          </button>
        </form>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Receiver</th>
              <th>Credited coins</th>
              <th>Status</th>
              <th>Wallet</th>
              <th>Locked</th>
              <th>Available</th>
              <th>Next unlock (IST)</th>
              <th>Withdrawn</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className={styles.emptyCell}>
                  Loading receivers…
                </td>
              </tr>
            ) : null}
            {!loading && rows.length === 0 ? (
              <tr>
                <td colSpan={9} className={styles.emptyCell}>
                  <EmptyTableState label="No receivers match these filters." />
                </td>
              </tr>
            ) : null}
            {!loading
              ? rows.map(row => (
                  <tr key={row.receiverId}>
                    <td className={styles.callerName}>{row.name || row.receiverId}</td>
                    <td>
                      {formatNumber(row.creditedCoins)} / {formatNumber(row.thresholdCoins)}
                    </td>
                    <td>
                      <span className={row.eligible ? styles.pill_eligible : styles.pill_notEligible}>
                        {row.eligible ? 'Eligible' : 'Not eligible'}
                      </span>
                      {row.eligibleAt ? <div className={styles.callerMeta}>since {formatIst(row.eligibleAt)}</div> : null}
                    </td>
                    <td>{formatInr(row.walletBalanceInr)}</td>
                    <td>{formatInr(row.lockedInr)}</td>
                    <td className={styles.amount}>{formatInr(row.availableInr)}</td>
                    <td>{row.lockedInr > 0 ? formatIst(row.nextUnlockAt) : '—'}</td>
                    <td>{formatInr(row.withdrawnInr)}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        title="View withdrawals"
                        aria-label={`View withdrawals for ${row.name || 'receiver'}`}
                        onClick={() => setOpenId(row.receiverId)}
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
      </div>

      <div className={styles.pager}>
        <span className={styles.panelHint}>
          {total} receiver{total === 1 ? '' : 's'}
        </span>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={page <= 1 || loading}
            onClick={() => setPage(p => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span className={styles.panelHint}>
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={page >= pages || loading}
            onClick={() => setPage(p => p + 1)}
          >
            Next
          </button>
        </div>
      </div>

      {openId ? <ReceiverDetailModal receiverId={openId} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function WithdrawalRulesPage() {
  const [rules, setRules] = useState<WithdrawalRules | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWithdrawalRules()
      .then(result => setRules(result.rules))
      .catch(err => setError(err instanceof ApiError ? err.message : 'Failed to load rules.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell>
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Withdrawal Rules</h1>
            <p className={styles.subtitle}>
              Control when receivers can withdraw, how much is released straight away, and how long the rest is held.
            </p>
          </div>
        </header>

        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {loading ? <p className={styles.panelHint}>Loading rules…</p> : null}

        {rules ? (
          <>
            <p className={styles.panelHint}>
              {rules.enabled ? 'Withdrawals are on.' : 'Withdrawals are off.'} Unlock at{' '}
              {formatNumber(rules.thresholdCoins)} coins. Then {rules.immediatePct}% is available at once and{' '}
              {rules.lockedPct}% unlocks after {rules.lockHours} hours.
            </p>
            <RulesPanel rules={rules} onSaved={setRules} />
          </>
        ) : null}

        <ReceiverPanel />
      </div>
    </DashboardShell>
  );
}
