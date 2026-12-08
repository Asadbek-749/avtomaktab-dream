import { useLocation } from 'react-router-dom';
import { IconMoon, IconSun, IconBell } from '@tabler/icons-react';
import { useAuthStore } from '../../store/authStore';
import { NAV, ROLE_LABEL, initials } from './navConfig';

/** Yuqori panel. Telefonda: joriy bo'lim nomi; kompyuterda: rol, tungi rejim, foydalanuvchi. */
export const Header = () => {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const items = NAV[user?.role ?? ''] ?? [];
  const current = items
    .filter((i) => pathname.startsWith(i.path))
    .sort((a, b) => b.path.length - a.path.length)[0];

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  };

  const iconBtn =
    'w-11 h-11 rounded-[10px] flex items-center justify-center text-text-secondary hover:bg-bg-hover transition-colors';

  return (
    <header className="sticky top-0 z-30 bg-bg-card/95 backdrop-blur border-b border-border">
      <div className="h-14 md:h-[72px] px-4 md:px-8 flex items-center gap-3">
        <img src="/assets/logo-light.png" className="md:hidden block dark:hidden h-8 w-auto" alt="" />
        <img src="/assets/logo-dark.png" className="md:hidden hidden dark:block h-8 w-auto" alt="" />
        <div className="flex-1 min-w-0">
          <div className="font-display font-extrabold text-[17px] md:text-lg truncate">
            {current?.label ?? 'Avtomaktab Dream'}
          </div>
        </div>
        <button type="button" className={iconBtn} aria-label="Bildirishnomalar">
          <IconBell size={22} stroke={1.8} />
        </button>
        <button type="button" onClick={toggleTheme} className={`${iconBtn} hidden md:flex`} aria-label="Tungi rejim">
          <IconMoon size={22} stroke={1.8} className="block dark:hidden" />
          <IconSun size={22} stroke={1.8} className="hidden dark:block" />
        </button>
        <div className="hidden md:flex items-center gap-3 pl-3 ml-1 border-l border-border">
          <div className="text-right">
            <div className="text-sm font-semibold leading-tight">{user?.name}</div>
            <div className="text-xs text-text-secondary">{ROLE_LABEL[user?.role ?? '']}</div>
          </div>
          <span className="w-10 h-10 rounded-full bg-accent-bg text-accent font-bold text-sm flex items-center justify-center">
            {initials(user?.name)}
          </span>
        </div>
      </div>
    </header>
  );
};
