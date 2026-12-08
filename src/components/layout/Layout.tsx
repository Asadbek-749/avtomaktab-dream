import React from 'react';
import { Navigate, useLocation, useOutlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileTabBar } from './MobileTabBar';

export const Layout = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();
  const element = useOutlet();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-[100dvh] bg-bg-base overflow-hidden">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-28 md:px-8 md:pt-8 md:pb-10">
          <div className="max-w-[1280px] mx-auto w-full">
            <AnimatePresence mode="wait" initial={false}>
              {element && (
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                >
                  {React.cloneElement(element as React.ReactElement, { key: location.pathname })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
};
