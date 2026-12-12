import {useCallback, useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Bell, Search} from 'lucide-react';
import {useAuth} from '../../../auth/AuthContext';
import {
  fetchAdminNotifications,
  fetchAdminUnreadCount,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNotification,
} from '../../../api/adminNotifications';
import styles from './Topbar.module.css';

type TopbarProps = {
  onMenuClick?: () => void;
  /** Pages can hide the global search (default: shown). */
  showSearch?: boolean;
};

/** How often the bell re-checks for new agent approvals. */
const POLL_MS = 30_000;

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function Topbar({onMenuClick, showSearch = true}: TopbarProps) {
  const {admin, logout} = useAuth();
  const navigate = useNavigate();
  const initial = (admin?.name || 'A').charAt(0).toUpperCase();

  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    try {
      const res = await fetchAdminUnreadCount();
      setUnread(Number(res.unreadCount) || 0);
    } catch {
      /* keep the last known count */
    }
  }, []);

  useEffect(() => {
    void refreshCount();
    const timer = window.setInterval(() => void refreshCount(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [refreshCount]);

  // Close the dropdown on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setLoadingList(true);
    try {
      const res = await fetchAdminNotifications();
      setItems(res.notifications);
      setUnread(Number(res.unreadCount) || 0);
    } catch {
      /* list stays as it was */
    } finally {
      setLoadingList(false);
    }
  };

  const openItem = async (item: AdminNotification) => {
    setOpen(false);
    if (!item.read) {
      setItems(prev => prev.map(n => (n.id === item.id ? {...n, read: true} : n)));
      setUnread(prev => Math.max(0, prev - 1));
      try {
        await markAdminNotificationRead(item.id);
      } catch {
        void refreshCount();
      }
    }
    // Agent approvals wait in the Verification queue for the admin's approval.
    navigate('/verification');
  };

  const markAllRead = async () => {
    setItems(prev => prev.map(n => ({...n, read: true})));
    setUnread(0);
    try {
      await markAllAdminNotificationsRead();
    } catch {
      void refreshCount();
    }
  };

  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={styles.menuBtn}
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        ☰
      </button>

      {showSearch ? (
      <label className={styles.search}>
        <Search size={16} strokeWidth={2} className={styles.searchIcon} />
        <input
          type="search"
          placeholder="Search analytics, users, or tickets..."
          aria-label="Search"
        />
      </label>
      ) : null}

      <div className={styles.actions}>
        <div className={styles.notifWrap} ref={wrapRef}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
            aria-expanded={open}
            onClick={() => void toggle()}
          >
            <Bell size={18} strokeWidth={2} />
            {unread > 0 ? (
              <span className={styles.badge}>{unread > 99 ? '99+' : unread}</span>
            ) : null}
          </button>

          {open ? (
            <div className={styles.panel} role="dialog" aria-label="Notifications">
              <div className={styles.panelHead}>
                <strong>Notifications</strong>
                {unread > 0 ? (
                  <button type="button" className={styles.linkBtn} onClick={() => void markAllRead()}>
                    Mark all read
                  </button>
                ) : null}
              </div>
              <div className={styles.panelList}>
                {loadingList && items.length === 0 ? (
                  <p className={styles.empty}>Loading…</p>
                ) : null}
                {!loadingList && items.length === 0 ? (
                  <p className={styles.empty}>No notifications yet.</p>
                ) : null}
                {items.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.item} ${item.read ? '' : styles.itemUnread}`}
                    onClick={() => void openItem(item)}
                  >
                    <span className={styles.itemTitle}>{item.title}</span>
                    <span className={styles.itemBody}>{item.body}</span>
                    <span className={styles.itemTime}>{timeAgo(item.createdAt)}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className={styles.userBtn}
          onClick={() => logout()}
          title="Sign out"
          aria-label="Sign out"
        >
          {initial}
        </button>
      </div>
    </header>
  );
}
