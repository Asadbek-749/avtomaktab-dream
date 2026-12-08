import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { IconDots, IconChevronRight, IconLogout, IconMoon, IconUserCircle } from '@tabler/icons-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../ui/Button';
import { ProfileSettingsModal } from '../ui/ProfileSettingsModal';
import { NAV, ROLE_LABEL, initials } from './navConfig';

/** Faol tab ikonkasi ortidagi tabletka: tablar orasida silliq siljiydi */
const TabIcon = ({ active, children }: { active: boolean; children: React.ReactNode }) => (
  <span className="relative w-14 h-8 flex items-center justify-center">
    {active && (
      <motion.span
        layoutId="tabbar-pill"
        className="absolute inset-0 rounded-full bg-accent-bg"
        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
      />
    )}
    <motion.span className="relative" animate={{ scale: active ? 1.06 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
      {children}
    </motion.span>
  </span>
);

/** Telefon uchun pastki menyu (md dan kichik ekranlarda). */
export const MobileTabBar = () => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const all = NAV[user?.role ?? ''] ?? [];
  const tabs = all.filter((i) => i.tab);
  const rest = all.filter((i) => !i.tab);
  const restActive = rest.some((i) => location.pathname.startsWith(i.path));

  // Sahifa almashganda «Ko'proq» oynasini yopamiz
  useEffect(() => setMoreOpen(false), [location.pathname]);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  };

  const tabClass = (active: boolean) =>
    cn(
      'press flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold rounded-xl',
      active ? 'text-accent' : 'text-text-muted'
    );

  return (
    <>
      <nav
        aria-label="Asosiy menyu"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-bg-card border-t border-border pb-safe"
      >
        <div className="flex h-[64px] px-1">
          {tabs.map((item) => (
            <NavLink key={item.path} to={item.path} className={({ isActive }) => tabClass(isActive)}>
              {({ isActive }) => (
                <>
                  <TabIcon active={isActive}><item.icon size={24} stroke={isActive ? 2.1 : 1.8} /></TabIcon>
                  <span className="truncate max-w-full px-1">{item.short ?? item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMoreOpen(true)} className={tabClass(restActive || moreOpen)} aria-haspopup="dialog">
            <TabIcon active={restActive}><IconDots size={24} stroke={1.8} /></TabIcon>
            <span>Ko'proq</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <motion.button
            type="button"
            aria-label="Yopish"
            className="absolute inset-0 bg-slate-900/45"
            onClick={() => setMoreOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.div
            role="dialog"
            aria-label="Ko'proq"
            className="relative bg-bg-base rounded-t-3xl px-4 pt-2 pb-6 pb-safe flex flex-col gap-3 max-h-[85vh] overflow-y-auto"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 500) setMoreOpen(false); }}
          >
            <div className="w-10 h-1.5 rounded-full bg-border mx-auto my-1.5" />
            <div className="bg-bg-card rounded-2xl p-4 flex items-center gap-3">
              <span className="w-12 h-12 rounded-full bg-accent-bg text-accent font-bold flex items-center justify-center">{initials(user?.name)}</span>
              <div className="flex-1 min-w-0">
                <div className="font-display font-extrabold truncate">{user?.name}</div>
                <div className="text-sm text-text-secondary">{ROLE_LABEL[user?.role ?? '']}</div>
              </div>
            </div>
            {rest.length > 0 && <ul className="bg-bg-card rounded-2xl overflow-hidden">
              {rest.map((item) => (
                <li key={item.path} className="border-b border-border last:border-0">
                  <NavLink to={item.path} className="press flex items-center gap-3.5 min-h-[56px] px-4 active:bg-bg-hover">
                    <span className="w-9 h-9 rounded-[10px] bg-accent-bg text-accent flex items-center justify-center">
                      <item.icon size={20} stroke={1.8} />
                    </span>
                    <span className="flex-1 text-base font-medium">{item.label}</span>
                    <IconChevronRight size={18} className="text-text-muted" />
                  </NavLink>
                </li>
              ))}
            </ul>}
            <ul className="bg-bg-card rounded-2xl overflow-hidden">
              <li className="border-b border-border">
                <button type="button" onClick={() => { setMoreOpen(false); setProfileOpen(true); }} className="w-full flex items-center gap-3.5 min-h-[56px] px-4 text-left">
                  <IconUserCircle size={22} className="text-text-secondary" /><span className="flex-1 text-base font-medium">Profil sozlamalari</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={toggleTheme} className="w-full flex items-center gap-3.5 min-h-[56px] px-4 text-left">
                  <IconMoon size={22} className="text-text-secondary" /><span className="flex-1 text-base font-medium">Tungi rejim</span>
                </button>
              </li>
            </ul>
            <button type="button" onClick={logout} className="min-h-[52px] rounded-2xl bg-bg-card text-danger font-semibold flex items-center justify-center gap-2">
              <IconLogout size={20} /> Tizimdan chiqish
            </button>
          </motion.div>
        </div>
      )}
      </AnimatePresence>

      <ProfileSettingsModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
};
