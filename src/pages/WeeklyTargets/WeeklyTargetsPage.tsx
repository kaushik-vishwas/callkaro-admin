import {useEffect, useState, type FormEvent} from 'react';
import {Pencil, Plus, X} from 'lucide-react';
import {DashboardShell} from '../../components/layout/DashboardShell/DashboardShell';
import {ApiError} from '../../api/client';
import {fetchReceivers, formatInr, formatNumber} from '../../api/receivers';
import {
  createWeeklyTarget,
  fetchWeeklyTargetReport,
  fetchWeeklyTargets,
  runWeeklyTargetSettlement,
  updateWeeklyTarget,
  type WeeklyTarget,
  type WeeklyTargetInput,
  type WeeklyTargetReport,
  type WeeklyTargetStatus,
} from '../../api/weeklyTargets';
import styles from './WeeklyTargetsPage.module.css';

type Picked = {id: string; name: string};

type EditorState = {
  id?: string;
  name: string;
  targetCoins: string;
  rewardPercent: string;
  startDate: string;
  endDate: string;
  assignAll: boolean;
  picked: Picked[];
  status: WeeklyTargetStatus;
};

const EMPTY: EditorState = {
  name: '',
  targetCoins: '100000',
  rewardPercent: '35',
  startDate: '',
  endDate: '',
  assignAll: true,
  picked: [],
  status: 'active',
};

function rewardStatusLabel(status: string): string {
  return (
    {
      none: 'Not eligible',
      pending: 'Eligible · pending',
      processing: 'Crediting',
      credited: 'Credited',
    } as Record<string, string>
  )[status] ?? status;
}

export function WeeklyTargetsPage() {
  const [targets, setTargets] = useState<WeeklyTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState('');
  const [saving, setSaving] = useState(false);

  const [receiverQuery, setReceiverQuery] = useState('');
  const [receiverResults, setReceiverResults] = useState<Picked[]>([]);

  const [reportFor, setReportFor] = useState<WeeklyTarget | null>(null);
  const [report, setReport] = useState<WeeklyTargetReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchWeeklyTargets();
      setTargets(res.targets || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load weekly targets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    const q = receiverQuery.trim();
    if (!q) {
      setReceiverResults([]);
      return;
    }
    const id = window.setTimeout(() => {
      fetchReceivers({q, limit: 20})
        .then(res => setReceiverResults(res.receivers.map(r => ({id: r.id, name: r.name}))))
        .catch(() => setReceiverResults([]));
    }, 300);
    return () => window.clearTimeout(id);
  }, [receiverQuery]);

  function openCreate() {
    setEditorError('');
    setEditor({...EMPTY});
  }

  function openEdit(t: WeeklyTarget) {
    setEditorError('');
    setEditor({
      id: t.id,
      name: t.name,
      targetCoins: String(t.targetCoins),
      rewardPercent: String(t.rewardPercent),
      startDate: t.startDate,
      endDate: t.endDate,
      assignAll: t.assignAll,
      picked: t.receiverIds.map(id => ({id, name: id})),
      status: t.status,
    });
  }

  function patchEditor(patch: Partial<EditorState>) {
    setEditor(current => (current ? {...current, ...patch} : current));
  }

  function pickReceiver(r: Picked) {
    if (!editor) return;
    if (editor.picked.some(p => p.id === r.id)) return;
    patchEditor({picked: [...editor.picked, r]});
  }

  function validate(e: EditorState): string {
    if (!e.name.trim()) return 'Target name is required.';
    const coins = Number(e.targetCoins);
    if (!Number.isInteger(coins) || coins < 1) return 'Target coins must be a whole number above 0.';
    const pct = Number(e.rewardPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return 'Reward percent must be between 0 and 100.';
    if (!e.startDate || !e.endDate) return 'Start and end dates are required.';
    if (e.endDate < e.startDate) return 'End date must be on or after the start date.';
    if (!e.assignAll && e.picked.length === 0) return 'Select at least one receiver, or assign to all receivers.';
    return '';
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const problem = validate(editor);
    if (problem) {
      setEditorError(problem);
      return;
    }
    const payload: WeeklyTargetInput = {
      name: editor.name.trim(),
      targetCoins: Number(editor.targetCoins),
      rewardPercent: Number(editor.rewardPercent),
      startDate: editor.startDate,
      endDate: editor.endDate,
      assignAll: editor.assignAll,
      receiverIds: editor.assignAll ? [] : editor.picked.map(p => p.id),
      status: editor.status,
    };
    setSaving(true);
    setEditorError('');
    try {
      if (editor.id) {
        await updateWeeklyTarget(editor.id, payload);
        setNotice('Weekly target updated.');
      } else {
        await createWeeklyTarget(payload);
        setNotice('Weekly target created.');
      }
      setEditor(null);
      await load();
    } catch (err) {
      setEditorError(err instanceof ApiError ? err.message : 'Could not save weekly target.');
    } finally {
      setSaving(false);
    }
  }

  async function openReport(t: WeeklyTarget) {
    setReportFor(t);
    setReport(null);
    setReportLoading(true);
    try {
      setReport(await fetchWeeklyTargetReport(t.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load report.');
    } finally {
      setReportLoading(false);
    }
  }

  async function handleSettle() {
    try {
      const res = await runWeeklyTargetSettlement();
      setNotice(`Settlement run: ${res.targetsSettled} window(s), ${res.rewardsCredited} reward(s) credited.`);
      await load();
      if (reportFor) await openReport(reportFor);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Settlement failed.');
    }
  }

  return (
    <DashboardShell>
      <div className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Weekly Targets</h1>
            <p className={styles.subtitle}>
              Company-assigned coin targets. Receivers who reach the target earn the reward
              percent of their gift value, credited once the window ends.
            </p>
          </div>
          <div className={styles.headerActions}>
            <button type="button" className={styles.secondaryBtn} onClick={handleSettle}>
              Run settlement
            </button>
            <button type="button" className={styles.primaryBtn} onClick={openCreate}>
              <Plus size={16} /> New target
            </button>
          </div>
        </header>

        {error ? <p className={styles.errorBanner}>{error}</p> : null}
        {notice ? <p className={styles.noticeBanner}>{notice}</p> : null}

        {editor ? (
          <form className={styles.panel} onSubmit={handleSave}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{editor.id ? 'Edit target' : 'New target'}</h2>
              <button type="button" className={styles.iconBtn} onClick={() => setEditor(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className={styles.grid}>
              <label className={styles.field}>
                <span>Name</span>
                <input className={styles.input} value={editor.name}
                  onChange={e => patchEditor({name: e.target.value})} maxLength={80} />
              </label>
              <label className={styles.field}>
                <span>Target coins</span>
                <input className={styles.input} type="number" min={1} value={editor.targetCoins}
                  onChange={e => patchEditor({targetCoins: e.target.value})} />
              </label>
              <label className={styles.field}>
                <span>Reward %</span>
                <input className={styles.input} type="number" min={0} max={100} value={editor.rewardPercent}
                  onChange={e => patchEditor({rewardPercent: e.target.value})} />
              </label>
              <label className={styles.field}>
                <span>Start date (IST)</span>
                <input className={styles.input} type="date" value={editor.startDate}
                  onChange={e => patchEditor({startDate: e.target.value})} />
              </label>
              <label className={styles.field}>
                <span>End date (IST)</span>
                <input className={styles.input} type="date" value={editor.endDate}
                  onChange={e => patchEditor({endDate: e.target.value})} />
              </label>
              <label className={styles.field}>
                <span>Status</span>
                <select className={styles.input} value={editor.status}
                  onChange={e => patchEditor({status: e.target.value as WeeklyTargetStatus})}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </div>

            <div className={styles.assignRow}>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={editor.assignAll}
                  onChange={e => patchEditor({assignAll: e.target.checked})} />
                <span>Assign to all active receivers</span>
              </label>
            </div>

            {!editor.assignAll ? (
              <div className={styles.picker}>
                <input className={styles.input} placeholder="Search receivers by name or ID"
                  value={receiverQuery} onChange={e => setReceiverQuery(e.target.value)} />
                {receiverResults.length ? (
                  <ul className={styles.results}>
                    {receiverResults.map(r => (
                      <li key={r.id}>
                        <span>{r.name} <small>{r.id}</small></span>
                        <button type="button" className={styles.linkBtn} onClick={() => pickReceiver(r)}>Add</button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className={styles.chips}>
                  {editor.picked.map(p => (
                    <span key={p.id} className={styles.chip}>
                      {p.name}
                      <button type="button" aria-label="Remove"
                        onClick={() => patchEditor({picked: editor.picked.filter(x => x.id !== p.id)})}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {editorError ? <p className={styles.errorBanner}>{editorError}</p> : null}
            <div className={styles.formActions}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setEditor(null)}>Cancel</button>
              <button type="submit" className={styles.primaryBtn} disabled={saving}>
                {saving ? 'Saving…' : 'Save target'}
              </button>
            </div>
          </form>
        ) : null}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Target</th>
                <th>Window (IST)</th>
                <th>Coins</th>
                <th>Reward %</th>
                <th>Receivers</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className={styles.muted}>Loading…</td></tr>
              ) : targets.length === 0 ? (
                <tr><td colSpan={7} className={styles.muted}>No weekly targets yet.</td></tr>
              ) : (
                targets.map(t => (
                  <tr key={t.id}>
                    <td><strong>{t.name}</strong></td>
                    <td>{t.startDate} → {t.endDate}</td>
                    <td>{formatNumber(t.targetCoins)}</td>
                    <td>{t.rewardPercent}%</td>
                    <td>{t.assignAll ? 'All active' : `${t.receiverCount} selected`}</td>
                    <td>{t.status === 'active' ? 'Active' : 'Inactive'}{t.settledAt ? ' · settled' : ''}</td>
                    <td className={styles.actionsCell}>
                      <button type="button" className={styles.linkBtn} onClick={() => openReport(t)}>Report</button>
                      <button type="button" className={styles.iconBtn} onClick={() => openEdit(t)} aria-label="Edit">
                        <Pencil size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {reportFor ? (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Report · {reportFor.name}</h2>
              <button type="button" className={styles.iconBtn} onClick={() => { setReportFor(null); setReport(null); }} aria-label="Close report">
                <X size={18} />
              </button>
            </div>

            {reportLoading || !report ? (
              <p className={styles.muted}>Loading report…</p>
            ) : (
              <>
                <div className={styles.totals}>
                  <div><span>Total gift value</span><strong>{formatInr(report.totals.totalGiftValueInr)}</strong></div>
                  <div><span>Receiver reward</span><strong>{formatInr(report.totals.receiverRewardInr)}</strong></div>
                  <div><span>Company share</span><strong>{formatInr(report.totals.companyShareInr)}</strong></div>
                  <div><span>Eligible</span><strong>{report.totals.eligibleCount}</strong></div>
                  <div><span>Credited</span><strong>{report.totals.creditedCount}</strong></div>
                </div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Receiver</th>
                        <th>Coins achieved</th>
                        <th>Completion</th>
                        <th>Gift value</th>
                        <th>Receiver reward</th>
                        <th>Company share</th>
                        <th>Reward status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.items.length === 0 ? (
                        <tr><td colSpan={7} className={styles.muted}>No receivers in this target.</td></tr>
                      ) : report.items.map(item => (
                        <tr key={item.receiverId}>
                          <td><strong>{item.receiverName || item.receiverId}</strong><small className={styles.idText}>{item.receiverId}</small></td>
                          <td>{formatNumber(item.achievedCoins)} / {formatNumber(item.targetCoins)}</td>
                          <td>{item.completionPercent}%</td>
                          <td>{formatInr(item.totalGiftValueInr)}</td>
                          <td>{formatInr(item.receiverRewardInr)}</td>
                          <td>{formatInr(item.companyShareInr)}</td>
                          <td>{item.eligible ? rewardStatusLabel(item.rewardStatus) : 'Not eligible'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        ) : null}
      </div>
    </DashboardShell>
  );
}
