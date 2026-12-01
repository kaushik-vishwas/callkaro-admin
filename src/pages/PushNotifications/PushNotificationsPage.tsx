import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Plus, Trash2} from 'lucide-react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {EmptyTableState} from '../../components/shared/EmptyTableState/EmptyTableState';
import {ApiError} from '../../api/client';
import {formatNumber} from '../../api/receivers';
import {
  fetchPushDeliveries,
  fetchPushReport,
  fetchPushSettings,
  updatePushSettings,
  type PushDeliveryRow,
  type PushReport,
  type PushSettings,
  type PushTemplate,
} from '../../api/pushNotifications';
import styles from './PushNotificationsPage.module.css';

const PAGE_SIZE = 25;
const MAX_TEMPLATES = 10;

function istDay(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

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

function hourLabel(hour: number) {
  const h = hour % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:00 ${suffix}`;
}

// ---------------------------------------------------------------------------
// Settings and templates
// ---------------------------------------------------------------------------

function SettingsPanel({settings, onSaved}: {settings: PushSettings; onSaved: (next: PushSettings) => void}) {
  const [draft, setDraft] = useState<PushSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => setDraft(settings), [settings]);

  function setTemplate(index: number, patch: Partial<PushTemplate>) {
    setDraft({
      ...draft,
      templates: draft.templates.map((t, i) => (i === index ? {...t, ...patch} : t)),
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (draft.windowEndHour <= draft.windowStartHour) {
      setError('The window must end later than it starts.');
      return;
    }
    if (draft.templates.length === 0) {
      setError('Add at least one message template.');
      return;
    }
    if (draft.templates.some(t => !t.title.trim() || !t.body.trim())) {
      setError('Every template needs a title and a message.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await updatePushSettings({
        enabled: draft.enabled,
        dailyCount: Number(draft.dailyCount),
        windowStartHour: Number(draft.windowStartHour),
        windowEndHour: Number(draft.windowEndHour),
        selectionMode: draft.selectionMode,
        prioritizeOnline: draft.prioritizeOnline,
        requirePhoto: draft.requirePhoto,
        attributionWindowHours: Number(draft.attributionWindowHours),
        templates: draft.templates.map(t => ({id: t.id, title: t.title.trim(), body: t.body.trim()})),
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
          <h2 className={styles.panelTitle}>Daily connection notifications</h2>
          <p className={styles.panelHint}>
            Each eligible caller gets this many pushes a day, each featuring a different receiver.
            Times are IST and spread across the window.
          </p>
        </div>
      </div>
      <form className={styles.settingsGrid} onSubmit={onSubmit}>
        <label className={styles.field}>
          <span>Campaign</span>
          <select
            value={draft.enabled ? 'on' : 'off'}
            onChange={e => setDraft({...draft, enabled: e.target.value === 'on'})}
          >
            <option value="on">Enabled</option>
            <option value="off">Disabled</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Notifications per day</span>
          <input
            type="number"
            min={1}
            max={10}
            value={draft.dailyCount}
            onChange={e => setDraft({...draft, dailyCount: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Window start (IST hour)</span>
          <input
            type="number"
            min={0}
            max={23}
            value={draft.windowStartHour}
            onChange={e => setDraft({...draft, windowStartHour: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Window end (IST hour)</span>
          <input
            type="number"
            min={1}
            max={24}
            value={draft.windowEndHour}
            onChange={e => setDraft({...draft, windowEndHour: Number(e.target.value)})}
          />
        </label>
        <label className={styles.field}>
          <span>Receiver order</span>
          <select
            value={draft.selectionMode}
            onChange={e => setDraft({...draft, selectionMode: e.target.value as PushSettings['selectionMode']})}
          >
            <option value="random">Random</option>
            <option value="ranked">Leaderboard rank</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Credit engagement within (hours)</span>
          <input
            type="number"
            min={1}
            max={48}
            value={draft.attributionWindowHours}
            onChange={e => setDraft({...draft, attributionWindowHours: Number(e.target.value)})}
          />
        </label>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={draft.prioritizeOnline}
            onChange={e => setDraft({...draft, prioritizeOnline: e.target.checked})}
          />
          Offer available (online) receivers first
        </label>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={draft.requirePhoto}
            onChange={e => setDraft({...draft, requirePhoto: e.target.checked})}
          />
          Only receivers with a profile photo
        </label>

        <div className={styles.settingsActions}>
          {error ? <span className={styles.inlineError}>{error}</span> : null}
          {saved ? <span className={styles.inlineOk}>Saved</span> : null}
          <button type="submit" className={styles.primaryBtn} disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>

        <div className={styles.templatesBlock}>
          <div className={styles.panelHeader}>
            <div>
              <h3 className={styles.panelTitle}>Message templates</h3>
              <p className={styles.panelHint}>
                Slot 1 uses the first template, slot 2 the second, and so on. Templates repeat if there are more slots than templates.
              </p>
            </div>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={draft.templates.length >= MAX_TEMPLATES}
              onClick={() =>
                setDraft({
                  ...draft,
                  templates: [
                    ...draft.templates,
                    {id: `t${Date.now()}`, title: 'Callkaro', body: ''},
                  ],
                })
              }
            >
              <Plus size={14} /> Add template
            </button>
          </div>
          {draft.templates.map((template, index) => (
            <div key={template.id} className={styles.templateRow}>
              <input
                aria-label={`Template ${index + 1} title`}
                maxLength={60}
                value={template.title}
                onChange={e => setTemplate(index, {title: e.target.value})}
              />
              <textarea
                aria-label={`Template ${index + 1} message`}
                className={styles.textarea}
                maxLength={200}
                value={template.body}
                onChange={e => setTemplate(index, {body: e.target.value})}
              />
              <button
                type="button"
                className={styles.iconBtnDanger}
                title="Remove template"
                aria-label={`Remove template ${index + 1}`}
                disabled={draft.templates.length <= 1}
                onClick={() =>
                  setDraft({...draft, templates: draft.templates.filter((_, i) => i !== index)})
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

function ReportPanel() {
  const [from, setFrom] = useState(istDay(-6));
  const [to, setTo] = useState(istDay(0));
  const [report, setReport] = useState<PushReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchPushReport({from, to});
      setReport(result.report);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const t = report?.totals;
  const tiles = t
    ? [
        {label: 'Sent', value: formatNumber(t.sent)},
        {label: 'Delivered (receipt)', value: formatNumber(t.delivered)},
        {label: 'Clicked', value: `${formatNumber(t.clicked)} · ${t.clickRate}%`},
        {label: 'Profile visits', value: `${formatNumber(t.profileVisited)} · ${t.profileVisitRate}%`},
        {label: 'Chats & calls after push', value: `${formatNumber(t.interacted)} · ${t.interactionRate}%`},
        {label: 'Callers who engaged', value: formatNumber(t.interactedCallers)},
        {label: 'Chats / calls', value: `${formatNumber(t.chats)} / ${formatNumber(t.calls)}`},
        {label: 'Failed / skipped', value: `${formatNumber(t.failed)} / ${formatNumber(t.skipped)}`},
        {label: 'Active devices', value: formatNumber(t.activeDevices)},
        {label: 'Opted out', value: formatNumber(t.callersOptedOut)},
      ]
    : [];

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Delivery report</h2>
          <p className={styles.panelHint}>
            Clicks and profile visits are counted when they happen. Chats and calls are credited to a notification when they start within the attribution window.
          </p>
        </div>
        <div className={styles.rangeRow}>
          <label>
            From
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </label>
          <button type="button" className={styles.secondaryBtn} onClick={() => void load()} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      {tiles.length ? (
        <div className={styles.statsGrid}>
          {tiles.map(tile => (
            <div key={tile.label} className={styles.statTile}>
              <span className={styles.statLabel}>{tile.label}</span>
              <strong className={styles.statValue}>{tile.value}</strong>
            </div>
          ))}
        </div>
      ) : null}

      {report ? (
        <>
          <h3 className={styles.panelTitle}>By day</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Day (IST)</th>
                  <th>Sent</th>
                  <th>Delivered</th>
                  <th>Clicked</th>
                  <th>Profile visits</th>
                  <th>Chats</th>
                  <th>Calls</th>
                  <th>Callers engaged</th>
                  <th>Failed / skipped</th>
                </tr>
              </thead>
              <tbody>
                {report.days.length === 0 ? (
                  <tr>
                    <td colSpan={9} className={styles.emptyCell}>
                      <EmptyTableState label="No notifications in this range." />
                    </td>
                  </tr>
                ) : null}
                {report.days.map(row => (
                  <tr key={row.dayKey}>
                    <td>{row.dayKey}</td>
                    <td>{formatNumber(row.sent)}</td>
                    <td>{formatNumber(row.delivered)}</td>
                    <td>{formatNumber(row.clicked)}</td>
                    <td>{formatNumber(row.profileVisited)}</td>
                    <td>{formatNumber(row.chats)}</td>
                    <td>{formatNumber(row.calls)}</td>
                    <td>{formatNumber(row.interactedCallers)}</td>
                    <td>{formatNumber(row.failed)} / {formatNumber(row.skipped)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className={styles.panelTitle}>By slot</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Slot</th>
                  <th>Template</th>
                  <th>Sent</th>
                  <th>Clicked</th>
                  <th>Profile visits</th>
                  <th>Chats / calls</th>
                </tr>
              </thead>
              <tbody>
                {report.bySlot.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={styles.emptyCell}>
                      <EmptyTableState label="No slots in this range." />
                    </td>
                  </tr>
                ) : null}
                {report.bySlot.map(row => (
                  <tr key={row.slot}>
                    <td>Slot {row.slot}</td>
                    <td className={styles.textCell}>Template {row.slot}</td>
                    <td>{formatNumber(row.sent)}</td>
                    <td>{formatNumber(row.clicked)}</td>
                    <td>{formatNumber(row.profileVisited)}</td>
                    <td>
                      {formatNumber(row.chats)} / {formatNumber(row.calls)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Deliveries
// ---------------------------------------------------------------------------

function DeliveriesPanel() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<PushDeliveryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchPushDeliveries({
        from: istDay(-6),
        to: istDay(0),
        status,
        page,
        limit: PAGE_SIZE,
      });
      setRows(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load deliveries.');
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
          <h2 className={styles.panelTitle}>Recent notifications</h2>
          <p className={styles.panelHint}>Last 7 IST days, newest first.</p>
        </div>
        <label className={styles.filterField}>
          <span>Status</span>
          <select
            value={status}
            onChange={e => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="scheduled">Scheduled</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="skipped">Skipped</option>
          </select>
        </label>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Caller</th>
              <th>Slot</th>
              <th>Receiver</th>
              <th>Message</th>
              <th>Scheduled / sent (IST)</th>
              <th>Status</th>
              <th>Receipt</th>
              <th>Clicked</th>
              <th>Profile</th>
              <th>Engaged</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className={styles.emptyCell}>
                  Loading…
                </td>
              </tr>
            ) : null}
            {!loading && rows.length === 0 ? (
              <tr>
                <td colSpan={10} className={styles.emptyCell}>
                  <EmptyTableState label="No notifications match these filters." />
                </td>
              </tr>
            ) : null}
            {!loading
              ? rows.map(row => (
                  <tr key={row.id}>
                    <td>
                      <div className={styles.callerName}>{row.callerName || '—'}</div>
                      <div className={styles.callerMeta}>{row.callerPhone}</div>
                    </td>
                    <td>{row.slot}</td>
                    <td>{row.receiverName || row.receiverId}</td>
                    <td className={styles.textCell}>{row.body}</td>
                    <td>
                      {formatIst(row.scheduledAt)}
                      <div className={styles.callerMeta}>{row.sentAt ? formatIst(row.sentAt) : ''}</div>
                    </td>
                    <td>
                      <span className={styles[`pill_${row.status}`]}>{row.status}</span>
                      {row.skipReason ? <div className={styles.callerMeta}>{row.skipReason}</div> : null}
                    </td>
                    <td>
                      {row.receiptStatus}
                      {row.receiptError ? <div className={styles.callerMeta}>{row.receiptError}</div> : null}
                    </td>
                    <td>{row.clickedAt ? formatIst(row.clickedAt) : '—'}</td>
                    <td>{row.profileVisitedAt ? formatIst(row.profileVisitedAt) : '—'}</td>
                    <td>
                      {row.interactionType
                        ? `${row.interactionType === 'chat' ? 'Chat' : 'Call'} · ${formatIst(row.interactedAt)}`
                        : '—'}
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
      </div>

      <div className={styles.pager}>
        <span className={styles.panelHint}>
          {total} notification{total === 1 ? '' : 's'}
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
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function PushNotificationsPage() {
  const [settings, setSettings] = useState<PushSettings | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPushSettings()
      .then(result => setSettings(result.settings))
      .catch(err => setError(err instanceof ApiError ? err.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell>
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Push Notifications</h1>
            <p className={styles.subtitle}>
              Daily connection pushes that point callers to receiver profiles, with delivery and engagement tracking.
            </p>
          </div>
        </header>

        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {loading ? <p className={styles.panelHint}>Loading settings…</p> : null}

        {settings ? (
          <>
            <p className={styles.panelHint}>
              Notifications run from {hourLabel(settings.windowStartHour)} to {hourLabel(settings.windowEndHour)} IST.
            </p>
            <SettingsPanel settings={settings} onSaved={setSettings} />
          </>
        ) : null}

        <ReportPanel />
        <DeliveriesPanel />
      </div>
    </DashboardShell>
  );
}
