import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Eye, Pencil, Plus, Trash2, X} from 'lucide-react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {EmptyTableState} from '../../components/shared/EmptyTableState/EmptyTableState';
import {ApiError} from '../../api/client';
import {formatInr, formatNumber} from '../../api/receivers';
import {
  createRechargeOffer,
  deleteRechargeOffer,
  fetchRechargeOfferCallerHistory,
  fetchRechargeOfferCallers,
  fetchRechargeOffers,
  fetchRechargeOfferStats,
  updateRechargeOffer,
  updateRechargeOfferSettings,
  type CallerOfferHistory,
  type CallerOfferRow,
  type CallerOfferStatus,
  type RechargeOffer,
  type RechargeOfferInput,
  type RechargeOfferSettings,
  type RechargeOfferStats,
} from '../../api/rechargeOffers';
import styles from './RechargeOffersPage.module.css';

const PAGE_SIZE = 25;

const STATUS_LABEL: Record<CallerOfferStatus, string> = {
  active: 'Active',
  waiting: 'Waiting to unlock',
  completed: 'Completed',
  expired: 'Expired',
};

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

// ---------------------------------------------------------------------------
// Settings card
// ---------------------------------------------------------------------------

function SettingsPanel({
  settings,
  onSaved,
}: {
  settings: RechargeOfferSettings;
  onSaved: (next: RechargeOfferSettings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => setDraft(settings), [settings]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const wait = Number(draft.waitMinutes);
    const validity = Number(draft.validityMinutes);
    if (!Number.isInteger(wait) || wait < 0 || wait > 1440) {
      setError('Waiting time must be between 0 and 1440 minutes.');
      return;
    }
    if (!Number.isInteger(validity) || validity < 1 || validity > 1440) {
      setError('Validity must be between 1 and 1440 minutes.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await updateRechargeOfferSettings({
        enabled: draft.enabled,
        waitMinutes: wait,
        validityMinutes: validity,
        firstOfferOncePerDay: draft.firstOfferOncePerDay,
      });
      onSaved(result.settings);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Offer timing</h2>
          <p className={styles.panelHint}>
            Applies to every caller's next unlock. Offers already active keep
            the validity they started with.
          </p>
        </div>
      </div>
      <form className={styles.settingsGrid} onSubmit={onSubmit}>
        <label className={styles.field}>
          <span>Progressive offers</span>
          <select
            value={draft.enabled ? 'on' : 'off'}
            onChange={event =>
              setDraft({...draft, enabled: event.target.value === 'on'})
            }
          >
            <option value="on">Enabled</option>
            <option value="off">Disabled</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Wait between offers (min)</span>
          <input
            type="number"
            min={0}
            max={1440}
            step={1}
            value={draft.waitMinutes}
            onChange={event =>
              setDraft({...draft, waitMinutes: Number(event.target.value)})
            }
          />
        </label>
        <label className={styles.field}>
          <span>Offer validity (min)</span>
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            value={draft.validityMinutes}
            onChange={event =>
              setDraft({...draft, validityMinutes: Number(event.target.value)})
            }
          />
        </label>
        <label className={styles.field}>
          <span>First offer</span>
          <select
            value={draft.firstOfferOncePerDay ? 'daily' : 'anytime'}
            onChange={event =>
              setDraft({
                ...draft,
                firstOfferOncePerDay: event.target.value === 'daily',
              })
            }
          >
            <option value="daily">Once per day</option>
            <option value="anytime">Again after the wait</option>
          </select>
        </label>
        <div className={styles.settingsActions}>
          {error ? <span className={styles.inlineError}>{error}</span> : null}
          {saved ? <span className={styles.inlineOk}>Saved</span> : null}
          <button type="submit" className={styles.primaryBtn} disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Sequence editor
// ---------------------------------------------------------------------------

type OfferForm = {
  id?: string;
  position: string;
  amount: string;
  coins: string;
  status: 'active' | 'inactive';
};

const EMPTY_OFFER_FORM: OfferForm = {
  position: '',
  amount: '',
  coins: '',
  status: 'active',
};

function validateOffer(form: OfferForm): string {
  const amount = Number(form.amount);
  const coins = Number(form.coins);
  if (form.position && (!Number.isInteger(Number(form.position)) || Number(form.position) < 1)) {
    return 'Position must be a whole number, 1 or more.';
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return 'Amount must be a whole rupee value greater than 0.';
  }
  if (!Number.isInteger(coins) || coins <= 0) {
    return 'Coins must be a whole number greater than 0.';
  }
  return '';
}

function SequencePanel({
  offers,
  onChanged,
  onNotice,
}: {
  offers: RechargeOffer[];
  onChanged: () => Promise<void>;
  onNotice: (message: string) => void;
}) {
  const [form, setForm] = useState<OfferForm | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  function openCreate() {
    setFormError('');
    setForm({...EMPTY_OFFER_FORM});
  }

  function openEdit(offer: RechargeOffer) {
    setFormError('');
    setForm({
      id: offer.id,
      position: String(offer.position),
      amount: String(offer.amountInr),
      coins: String(offer.coins),
      status: offer.status,
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    const problem = validateOffer(form);
    if (problem) {
      setFormError(problem);
      return;
    }
    const payload: RechargeOfferInput = {
      amountInr: Number(form.amount),
      coins: Number(form.coins),
      status: form.status,
      ...(form.position ? {position: Number(form.position)} : {}),
    };
    setSaving(true);
    setFormError('');
    try {
      if (form.id) {
        await updateRechargeOffer(form.id, payload);
        onNotice('Offer updated.');
      } else {
        await createRechargeOffer(payload);
        onNotice('Offer added to the sequence.');
      }
      setForm(null);
      await onChanged();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save offer.');
    } finally {
      setSaving(false);
    }
  }

  async function onToggle(offer: RechargeOffer) {
    setBusyId(offer.id);
    setError('');
    try {
      await updateRechargeOffer(offer.id, {
        status: offer.status === 'active' ? 'inactive' : 'active',
      });
      await onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update offer.');
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(offer: RechargeOffer) {
    if (
      !window.confirm(
        `Remove offer ${offer.position} (${formatInr(offer.amountInr)} / ${formatNumber(offer.coins)} coins) from the sequence?`,
      )
    ) {
      return;
    }
    setBusyId(offer.id);
    setError('');
    try {
      await deleteRechargeOffer(offer.id);
      onNotice('Offer removed from the sequence.');
      await onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to remove offer.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Offer sequence</h2>
          <p className={styles.panelHint}>
            Callers unlock these in order. Inactive offers are skipped.
          </p>
        </div>
        <button type="button" className={styles.primaryBtn} onClick={openCreate}>
          <Plus size={16} /> Add offer
        </button>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Step</th>
              <th>Recharge</th>
              <th>Coins</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {offers.length === 0 ? (
              <tr>
                <td colSpan={5} className={styles.emptyCell}>
                  <EmptyTableState label="No offers in the sequence. Click Add offer." />
                </td>
              </tr>
            ) : null}
            {offers.map(offer => (
              <tr key={offer.id}>
                <td className={styles.stepCell}>Offer {offer.position}</td>
                <td className={styles.amount}>{formatInr(offer.amountInr)}</td>
                <td className={styles.coins}>{formatNumber(offer.coins)}</td>
                <td>
                  <button
                    type="button"
                    className={
                      offer.status === 'active' ? styles.statusActive : styles.statusInactive
                    }
                    onClick={() => void onToggle(offer)}
                    disabled={busyId === offer.id}
                    title="Click to toggle"
                  >
                    {offer.status === 'active' ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Edit"
                      aria-label={`Edit offer ${offer.position}`}
                      onClick={() => openEdit(offer)}
                      disabled={busyId === offer.id}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtnDanger}
                      title="Remove from sequence"
                      aria-label={`Remove offer ${offer.position}`}
                      onClick={() => void onDelete(offer)}
                      disabled={busyId === offer.id}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form ? (
        <div className={styles.overlay} role="dialog" aria-modal="true">
          <form className={styles.modal} onSubmit={onSubmit}>
            <div className={styles.modalHeader}>
              <h2>{form.id ? 'Edit offer' : 'Add offer'}</h2>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setForm(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <label className={styles.fieldCol}>
              <span>Position in sequence</span>
              <input
                type="number"
                min={1}
                step={1}
                placeholder="Leave empty to add at the end"
                value={form.position}
                onChange={event => setForm({...form, position: event.target.value})}
              />
            </label>
            <label className={styles.fieldCol}>
              <span>Recharge amount (₹)</span>
              <input
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 159"
                value={form.amount}
                onChange={event => setForm({...form, amount: event.target.value})}
                required
              />
            </label>
            <label className={styles.fieldCol}>
              <span>Coins</span>
              <input
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 5000"
                value={form.coins}
                onChange={event => setForm({...form, coins: event.target.value})}
                required
              />
            </label>
            <label className={styles.fieldCol}>
              <span>Status</span>
              <select
                value={form.status}
                onChange={event =>
                  setForm({...form, status: event.target.value as 'active' | 'inactive'})
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>

            {formError ? <p className={styles.errorBanner}>{formError}</p> : null}

            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className={styles.primaryBtn} disabled={saving}>
                {saving ? 'Saving…' : form.id ? 'Save changes' : 'Add offer'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Caller-wise status
// ---------------------------------------------------------------------------

function CallerHistoryModal({callerId, onClose}: {callerId: string; onClose: () => void}) {
  const [history, setHistory] = useState<CallerOfferHistory | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchRechargeOfferCallerHistory(callerId)
      .then(setHistory)
      .catch(err =>
        setError(err instanceof ApiError ? err.message : 'Failed to load history.'),
      );
  }, [callerId]);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.modalWide}>
        <div className={styles.modalHeader}>
          <h2>
            Offer history{history?.caller ? ` · ${history.caller.name}` : ''}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {!history && !error ? <p className={styles.panelHint}>Loading…</p> : null}
        {history ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Day (IST)</th>
                  <th>Step</th>
                  <th>Recharge</th>
                  <th>Status</th>
                  <th>Unlocked</th>
                  <th>Expires / Completed</th>
                  <th>Coins granted</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {history.attempts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className={styles.emptyCell}>
                      <EmptyTableState label="No offers for this caller yet." />
                    </td>
                  </tr>
                ) : null}
                {history.attempts.map(row => (
                  <tr key={row.attemptId}>
                    <td>{row.dayKey}</td>
                    <td>Offer {row.position}</td>
                    <td className={styles.amount}>{formatInr(row.amountInr)}</td>
                    <td>
                      <span className={styles[`pill_${row.status}`]}>
                        {STATUS_LABEL[row.status]}
                      </span>
                    </td>
                    <td>{formatIst(row.activatedAt)}</td>
                    <td>
                      {row.status === 'completed'
                        ? formatIst(row.completedAt)
                        : formatIst(row.expiresAt)}
                    </td>
                    <td className={styles.coins}>
                      {row.coinsGranted ? formatNumber(row.coinsGranted) : '—'}
                    </td>
                    <td className={styles.mono}>{row.paymentId || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CallersPanel() {
  const [status, setStatus] = useState<CallerOfferStatus | ''>('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CallerOfferRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyFor, setHistoryFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchRechargeOfferCallers({status, page, limit: PAGE_SIZE});
      setRows(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load callers.');
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Caller status</h2>
          <p className={styles.panelHint}>
            Each caller's most recent offer, with totals across all their offers.
          </p>
        </div>
        <label className={styles.filterField}>
          <span>Current status</span>
          <select
            value={status}
            onChange={event => {
              setStatus(event.target.value as CallerOfferStatus | '');
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="waiting">Waiting to unlock</option>
            <option value="completed">Completed</option>
            <option value="expired">Expired</option>
          </select>
        </label>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Caller</th>
              <th>Current status</th>
              <th>Latest offer</th>
              <th>Timing (IST)</th>
              <th>Unlocked</th>
              <th>Completed</th>
              <th>Expired</th>
              <th>Revenue</th>
              <th>Coins granted</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className={styles.emptyCell}>
                  Loading callers…
                </td>
              </tr>
            ) : null}
            {!loading && rows.length === 0 ? (
              <tr>
                <td colSpan={10} className={styles.emptyCell}>
                  <EmptyTableState label="No caller has been offered a recharge yet." />
                </td>
              </tr>
            ) : null}
            {!loading
              ? rows.map(row => (
                  <tr key={row.callerId}>
                    <td>
                      <div className={styles.callerName}>{row.name || 'Unknown caller'}</div>
                      <div className={styles.callerMeta}>{row.phone || row.email}</div>
                    </td>
                    <td>
                      <span className={styles[`pill_${row.latestStatus}`]}>
                        {STATUS_LABEL[row.latestStatus]}
                      </span>
                    </td>
                    <td>
                      <span className={styles.amount}>{formatInr(row.latestAmountInr)}</span>
                      <span className={styles.callerMeta}>
                        {' '}· Offer {row.latestPosition} · {formatNumber(row.latestCoins)} coins
                      </span>
                    </td>
                    <td>
                      {row.latestStatus === 'waiting'
                        ? `Unlocks ${formatIst(row.unlockAt)}`
                        : row.latestStatus === 'active'
                          ? `Expires ${formatIst(row.expiresAt)}`
                          : formatIst(row.lastActivityAt)}
                    </td>
                    <td>{row.unlocked}</td>
                    <td>{row.completed}</td>
                    <td>{row.expired}</td>
                    <td className={styles.amount}>{formatInr(row.revenueInr)}</td>
                    <td className={styles.coins}>{formatNumber(row.coinsGranted)}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        title="View history"
                        aria-label={`View offer history for ${row.name || 'caller'}`}
                        onClick={() => setHistoryFor(row.callerId)}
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
          {total} caller{total === 1 ? '' : 's'}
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

      {historyFor ? (
        <CallerHistoryModal callerId={historyFor} onClose={() => setHistoryFor(null)} />
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function RechargeOffersPage() {
  const [settings, setSettings] = useState<RechargeOfferSettings | null>(null);
  const [offers, setOffers] = useState<RechargeOffer[]>([]);
  const [stats, setStats] = useState<RechargeOfferStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadConfig = useCallback(async () => {
    const [config, statsResult] = await Promise.all([
      fetchRechargeOffers(),
      fetchRechargeOfferStats(),
    ]);
    setSettings(config.settings);
    setOffers(config.offers);
    setStats(statsResult.stats);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadConfig()
      .catch(err =>
        setError(err instanceof ApiError ? err.message : 'Failed to load recharge offers.'),
      )
      .finally(() => setLoading(false));
  }, [loadConfig]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const statTiles: Array<{label: string; value: string}> = stats
    ? [
        {label: 'Successful recharges', value: formatNumber(stats.successfulRecharges)},
        {label: 'Offers unlocked', value: formatNumber(stats.unlockedOffers)},
        {label: 'Expired offers', value: formatNumber(stats.expiredOffers)},
        {label: 'Live now', value: formatNumber(stats.activeOffers)},
        {label: 'Waiting to unlock', value: formatNumber(stats.waitingOffers)},
        {label: 'Revenue', value: formatInr(stats.revenueInr)},
        {label: 'Coins granted', value: formatNumber(stats.coinsGranted)},
      ]
    : [];

  return (
    <DashboardShell>
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Recharge Offers</h1>
            <p className={styles.subtitle}>
              Progressive offers unlock one after another for each caller. Each
              unlocked offer is valid for a countdown window.
            </p>
          </div>
        </header>

        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {notice ? (
          <p className={styles.noticeBanner} role="status">
            {notice}
          </p>
        ) : null}

        {loading ? <p className={styles.panelHint}>Loading offer configuration…</p> : null}

        {stats ? (
          <div className={styles.statsGrid}>
            {statTiles.map(tile => (
              <div key={tile.label} className={styles.statTile}>
                <span className={styles.statLabel}>{tile.label}</span>
                <strong className={styles.statValue}>{tile.value}</strong>
              </div>
            ))}
          </div>
        ) : null}

        {settings ? (
          <SettingsPanel
            settings={settings}
            onSaved={next => {
              setSettings(next);
              setNotice('Offer timing saved.');
            }}
          />
        ) : null}

        <SequencePanel
          offers={offers}
          onNotice={setNotice}
          onChanged={async () => {
            setError('');
            try {
              await loadConfig();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : 'Failed to refresh offers.');
            }
          }}
        />

        <CallersPanel />
      </div>
    </DashboardShell>
  );
}
