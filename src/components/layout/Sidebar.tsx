import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconLogout, IconSettings } from '@tabler/icons-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../ui/Button';
import { ProfileSettingsModal } from '../ui/ProfileSettingsModal';
import { NAV, ROLE_LABEL, initials } from './navConfig';

/** Kompyuter va planshet uchun yon menyu (md va undan katta ekranlarda). */
export const Sidebar = () => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [profileOpen, setProfileOpen] = useState(false);
  const items = NAV[user?.role ?? ''] ?? [];

  return (
    <aside className="hidden md:flex w-[248px] lg:w-[264px] flex-shrink-0 flex-col gap-6 bg-bg-card border-r border-border px-4 py-5">
      <div className="flex items-center gap-2.5 px-2">
        <img src="/assets/logo-light.png" className="block dark:hidden h-9 w-auto object-contain" alt="" />
        <img src="/assets/logo-dark.png" className="hidden dark:block h-9 w-auto object-contain" alt="" />
        <div className="min-w-0">
          <div className="font-display font-extrabold text-[15px] leading-tight">Avtomaktab Dream</div>
          <div className="text-xs text-text-secondary">{ROLE_LABEL[user?.role ?? ''] ?? ''}</div>
        </div>
      </div>

      <nav aria-label="Asosiy menyu" className="flex-1 overflow-y-auto no-scrollbar">
        <div className="px-3 pb-2 text-xs font-semibold text-text-muted">Menyu</div>
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-sm transition-colors',
                    isActive
                      ? 'text-accent font-semibold'
                      : 'text-text-secondary font-medium hover:bg-bg-hover hover:text-text-primary'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active"
                        className="absolute inset-0 rounded-[10px] bg-accent-bg"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                    <item.icon size={20} stroke={1.8} className="relative flex-shrink-0" />
                    <span className="relative truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex items-center gap-2.5 p-2.5 border border-border rounded-xl">
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex flex-1 min-w-0 items-center gap-2.5 text-left rounded-lg"
          aria-label="Profil sozlamalari"
        >
          <span className="w-10 h-10 rounded-full bg-accent-bg text-accent font-bold text-sm flex items-center justify-center flex-shrink-0">
            {initials(user?.name)}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold truncate">{user?.name || 'Foydalanuvchi'}</span>
            <span className="block text-xs text-text-secondary">{ROLE_LABEL[user?.role ?? ''] ?? ''}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="hidden lg:flex w-9 h-9 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-hover"
          aria-label="Sozlamalar"
        >
          <IconSettings size={18} />
        </button>
        <button
          type="button"
          onClick={logout}
          className="w-9 h-9 flex items-center justify-center rounded-lg text-text-secondary hover:bg-bg-hover hover:text-danger"
          aria-label="Tizimdan chiqish"
          title="Tizimdan chiqish"
        >
          <IconLogout size={18} />
        </button>
      </div>

      <ProfileSettingsModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </aside>
  );
};
