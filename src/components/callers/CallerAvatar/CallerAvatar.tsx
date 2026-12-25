import styles from './CallerAvatar.module.css';

/**
 * Caller picture. Admin does not store caller photos here, so every caller shows the same
 * blue outline person (the same fallback as the apps).
 */
export function CallerAvatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span className={[styles.avatar, styles[size]].join(' ')} role="img" aria-label={name || 'Caller'}>
      <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
        <circle cx="32" cy="22" r="11" fill="#2563EB" />
        <path d="M12 60 C12 44 20 36 32 36 C44 36 52 44 52 60 Z" fill="#2563EB" />
      </svg>
    </span>
  );
}
