import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { BookOpen, Menu, Settings as SettingsIcon, Share } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuideModal } from './components/GuideModal';
import { InstallModal } from './components/InstallModal';
import { QuickAddModal } from './components/QuickAddModal';
import { Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { SyncStatusPill } from './components/SyncStatusPill';
import { PlannerProvider, usePlanner } from './context/PlannerContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { usePWAInstall } from './hooks/usePWAInstall';
import { CalendarPage } from './pages/CalendarPage';
import { DailyPlannerPage } from './pages/DailyPlannerPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FinancePage } from './pages/FinancePage';
import { FocusPage } from './pages/FocusPage';
import { GoalsPage } from './pages/GoalsPage';
import { HabitsPage } from './pages/HabitsPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { NotesPage } from './pages/NotesPage';
import { SettingsPage } from './pages/SettingsPage';
import { YearlyPlannerPage } from './pages/YearlyPlannerPage';
import { formatDayHeading } from './utils/dateUtils';

function PlannerShell() {
  const { settings, user, authLoading, inviteStatus, recheckInvite, isFirebaseConfigured, signIn, signOut, todayKey } = usePlanner();
  const { showToast } = useToast();
  const { canPrompt, isInstalled, triggerInstall } = usePWAInstall();

  const [activePage, setActivePage] = useState(() => {
    try {
      const hash = window.location.hash.replace('#', '');
      if (['home', 'daily', 'calendar', 'habits', 'notes', 'goals', 'focus', 'finance', 'favorites', 'yearly', 'library', 'settings'].includes(hash)) return hash;
    } catch {
      // ignore
    }
    return 'home';
  });

  const [pageParams, setPageParams] = useState({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [splashTimedOut, setSplashTimedOut] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setMinSplashDone(true), 680);
    const t2 = setTimeout(() => setSplashTimedOut(true), 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const showSplash = !minSplashDone || (authLoading && !splashTimedOut);
  const canAccessApp = inviteStatus === 'allowed';

  const [modalState, setModalState] = useState({
    open: false,
    mode: 'task',
    date: null,
    time: '',
    editing: null,
  });

  useEffect(() => {
    try {
      window.history.replaceState(null, '', `#${activePage}`);
    } catch {
      // ignore
    }
  }, [activePage]);

  const navigate = useCallback((page, params = {}) => {
    setActivePage(page);
    setPageParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openQuickAdd = useCallback(
    (mode = 'task', date = todayKey, time = '') => {
      setModalState({ open: true, mode, date: date || todayKey, time: time || '', editing: null });
    },
    [todayKey]
  );

  const openEditItem = useCallback((editing) => {
    setModalState({ open: true, mode: editing.kind, date: null, time: '', editing });
  }, []);

  const closeModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, open: false, editing: null }));
  }, []);

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      {!canAccessApp ? (
        <>
          <AuthGate
            status={inviteStatus}
            user={user}
            onSignIn={signIn}
            onSignOut={signOut}
            onRecheck={recheckInvite}
            reducedMotion={Boolean(settings.reducedMotion)}
          />
          <SplashScreen visible={showSplash} reducedMotion={Boolean(settings.reducedMotion)} />
        </>
      ) : (
      <div className="app-shell">
        <Sidebar
          activePage={activePage}
          onNavigate={navigate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onQuickAdd={(mode) => openQuickAdd(mode, todayKey)}
          mobileDrawerOpen={mobileDrawerOpen}
          onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
        />

        <main className="app-main">
          <div className="app-main-inner">
            {/* Slim editorial top bar */}
            <header className="topbar">
              <div className="topbar-left">
                <button
                  type="button"
                  className="mobile-menu-btn"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Open navigation menu"
                >
                  <Menu size={19} />
                </button>
                <button
                  type="button"
                  className="topbar-wordmark"
                  onClick={() => navigate('home')}
                >
                  Q Planner
                </button>
                <span className="topbar-date-chip" aria-label="Today's date">
                  {formatDayHeading(todayKey)}
                </span>
              </div>

              <div className="topbar-right">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm topbar-guide-btn"
                  onClick={() => setGuideOpen(true)}
                >
                  <BookOpen size={15} />
                  <span>Guide</span>
                </button>

                {!isInstalled && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm topbar-install-btn"
                    onClick={async () => {
                      if (canPrompt) {
                        const res = await triggerInstall();
                        if (res === 'accepted') showToast('Q Planner installed!', { tone: 'success' });
                      } else {
                        setInstallOpen(true);
                      }
                    }}
                  >
                    <Share size={14} />
                    <span>Install</span>
                  </button>
                )}

                <SyncStatusPill onClick={() => navigate('settings')} />

                {isFirebaseConfigured && !authLoading && !user && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={signIn}
                  >
                    Sign in
                  </button>
                )}

                {user?.photoURL ? (
                  <button
                    type="button"
                    onClick={() => navigate('settings')}
                    aria-label="Open account settings"
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      overflow: 'hidden',
                      border: '1.5px solid var(--border-strong)',
                    }}
                  >
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-icon"
                    style={{
                      width: 34,
                      height: 34,
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                    }}
                    onClick={() => navigate('settings')}
                    aria-label="Open settings"
                  >
                    <SettingsIcon size={16} />
                  </button>
                )}
              </div>
            </header>

            <AnimatePresence mode="wait">
              {activePage === 'home' && (
                <HomePage
                  key="home"
                  onNavigate={navigate}
                  onOpenQuickAdd={openQuickAdd}
                  onEditItem={openEditItem}
                />
              )}
              {activePage === 'daily' && (
                <DailyPlannerPage
                  key={`daily-${pageParams.date || todayKey}`}
                  initialDate={pageParams.date || todayKey}
                  onOpenQuickAdd={openQuickAdd}
                  onEditItem={openEditItem}
                />
              )}
              {activePage === 'calendar' && (
                <CalendarPage
                  key={`calendar-${pageParams.view || 'week'}-${pageParams.date || todayKey}`}
                  initialView={pageParams.view || 'week'}
                  initialDate={pageParams.date || todayKey}
                  onOpenQuickAdd={openQuickAdd}
                  onEditItem={openEditItem}
                />
              )}
              {activePage === 'habits' && (
                <HabitsPage
                  key="habits"
                  onOpenQuickAdd={openQuickAdd}
                  onEditItem={openEditItem}
                />
              )}
              {activePage === 'notes' && (
                <NotesPage key="notes" />
              )}
              {activePage === 'goals' && (
                <GoalsPage key="goals" />
              )}
              {activePage === 'focus' && (
                <FocusPage key="focus" />
              )}
              {activePage === 'finance' && (
                <FinancePage key="finance" />
              )}
              {activePage === 'favorites' && (
                <FavoritesPage
                  key="favorites"
                  onNavigate={navigate}
                  onEditItem={openEditItem}
                />
              )}
              {activePage === 'yearly' && (
                <YearlyPlannerPage
                  key="yearly"
                  onNavigate={navigate}
                />
              )}
              {activePage === 'library' && (
                <LibraryPage key="library" />
              )}
              {activePage === 'settings' && (
                <SettingsPage key="settings" />
              )}
            </AnimatePresence>
          </div>
        </main>

        <QuickAddModal
          open={modalState.open}
          initialMode={modalState.mode}
          initialDate={modalState.date}
          initialTime={modalState.time}
          editing={modalState.editing}
          onClose={closeModal}
        />

        <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
        <InstallModal
          open={installOpen}
          canPrompt={canPrompt}
          onInstall={async () => {
            const res = await triggerInstall();
            if (res === 'accepted') showToast('Q Planner installed!', { tone: 'success' });
          }}
          onClose={() => setInstallOpen(false)}
        />
        <SplashScreen visible={showSplash} reducedMotion={Boolean(settings.reducedMotion)} />
      </div>
      )}
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <PlannerProvider>
          <PlannerShell />
        </PlannerProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
