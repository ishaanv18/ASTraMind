import { useStore } from '../lib/store';

export default function ThemeButton() {
  const { theme, toggleTheme } = useStore();
  return (
    <button type="button" className="theme-btn" onClick={toggleTheme} aria-label={theme === 'day' ? 'Switch to night colours' : 'Switch to day colours'}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        {theme === 'day'
          ? <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" fill="currentColor" />
          : <><circle cx="12" cy="12" r="4.6" fill="currentColor" /><path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M4.9 19.1l1.9-1.9M17.2 6.8l1.9-1.9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>}
      </svg>
    </button>
  );
}
