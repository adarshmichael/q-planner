import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  LayoutGrid,
  LayoutList,
  Library,
  NotebookPen,
  Plus,
  Settings,
  Sprout,
  Target,
  Timer,
  Wallet,
  X,
} from 'lucide-react';
import { ProgressRing } from './ProgressRing';
import { usePlanner } from '../context/PlannerContext';

// Navigation items for built pages
export const NAV_ITEMS = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'daily', label: 'Daily Planner', shortLabel: 'Daily', icon: LayoutList },
  { id: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: Calendar },
  { id: 'habits', label: 'Habits', shortLabel: 'Habits', icon: Sprout },
  { id: 'notes', label: 'Notes', shortLabel: 'Notes', icon: NotebookPen },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', icon: Target },
  { id: 'focus', label: 'Focus', shortLabel: 'Focus', icon: Timer },
  { id: 'finance', label: 'Finance', shortLabel: 'Finance', icon: Wallet },
  { id: 'favorites', label: 'Favorites', shortLabel: 'Favorites', icon: Heart },
  { id: 'yearly', label: 'Yearly Planner', shortLabel: 'Yearly', icon: LayoutGrid },
  { id: 'library', label: 'Library', shortLabel: 'Library', icon: Library },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  onQuickAdd,
  mobileDrawerOpen,
  onCloseMobileDrawer,
}) {
  const { xp, streaks, syncStatus } = usePlanner();

  const width = collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-expanded)';

  return (
    <>
      {/* Desktop spacer preserves flow width */}
      <div
        className="sidebar-spacer"
        style={{ width: `calc(${width} + var(--sidebar-gap))` }}
        aria-hidden="true"
      />

      {/* Floating vertical pill sidebar (mirrors reference screenshots) */}
      <aside
        className={`sidebar ${collapsed ? 'collapsed' : 'expanded'}`}
        style={{ width }}
        aria-label="Primary navigation"
      >
        {/* Top collapse toggle */}
        <div className="sidebar-collapse-row" style={{ width: '100%', display: 'flex', justifyContent: collapsed ? 'center' : 'space-between', alignItems: 'center' }}>
          {!collapsed && <span className="sidebar-brand-mini">Q Planner</span>}
          <div className="tooltip-wrap">
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight size={17} strokeWidth={1.9} /> : <ChevronLeft size={17} strokeWidth={1.9} />}
            </button>
            {collapsed && <span className="sidebar-tooltip">Expand</span>}
          </div>
        </div>

        {/* Round burgundy quick-add button */}
        <div className="tooltip-wrap" style={{ width: '100%' }}>
          <button
            type="button"
            className="sidebar-quick-add"
            onClick={() => onQuickAdd('task')}
            aria-label="Quick add task, event, or habit"
          >
            <Plus size={20} strokeWidth={2.2} />
            {!collapsed && <span>Quick add</span>}
          </button>
          {collapsed && <span className="sidebar-tooltip">Quick add</span>}
        </div>

        {/* Navigation links */}
        <nav className="sidebar-nav" aria-label="Main sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <div key={item.id} className="tooltip-wrap" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`sidebar-item ${isActive ? 'active' : ''}`}
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={item.label}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActivePill"
                      className="sidebar-item-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="sidebar-item-content">
                    <Icon size={19} strokeWidth={isActive ? 2 : 1.7} />
                    {!collapsed && <span>{item.label}</span>}
                  </span>
                </button>
                {collapsed && <span className="sidebar-tooltip">{item.label}</span>}
              </div>
            );
          })}
        </nav>

        {/* Bottom circular XP / Level progress ring */}
        <div className="sidebar-bottom">
          <div className="tooltip-wrap" style={{ width: '100%' }}>
            <button
              type="button"
              className="sidebar-ring-btn"
              onClick={() => onNavigate('habits')}
              aria-label={`Level ${xp.level}, ${xp.stageName}. ${xp.totalXP} total XP. ${xp.xpToNext} XP to next level.`}
            >
              <ProgressRing
                size={40}
                strokeWidth={3}
                progress={xp.levelProgressPct}
                label={String(xp.level)}
              />
              {!collapsed && (
                <span className="ring-meta">
                  <span className="ring-meta-title">Level {xp.level} · {xp.stageName}</span>
                  <span className="ring-meta-sub">
                    {xp.totalXP} XP · {streaks.currentStreak}d streak
                  </span>
                </span>
              )}
            </button>
            {collapsed && (
              <span className="sidebar-tooltip">
                Level {xp.level} · {xp.totalXP} XP ({xp.xpToNext} to next)
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-item ${activePage === 'home' ? 'active' : ''}`}
          onClick={() => onNavigate('home')}
        >
          <Home size={19} strokeWidth={1.85} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${activePage === 'daily' ? 'active' : ''}`}
          onClick={() => onNavigate('daily')}
        >
          <LayoutList size={19} strokeWidth={1.85} />
          <span>Daily</span>
        </button>

        <button
          type="button"
          className="mobile-nav-add"
          onClick={() => onQuickAdd('task')}
          aria-label="Quick add"
        >
          <Plus size={22} strokeWidth={2.2} />
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${activePage === 'calendar' ? 'active' : ''}`}
          onClick={() => onNavigate('calendar')}
        >
          <Calendar size={19} strokeWidth={1.85} />
          <span>Calendar</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-item ${activePage === 'habits' ? 'active' : ''}`}
          onClick={() => onNavigate('habits')}
        >
          <Sprout size={19} strokeWidth={1.85} />
          <span>Habits</span>
        </button>
      </nav>

      {/* Mobile Slide-Out Drawer (includes Settings + Progress + Sync) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <>
            <motion.div
              className="mobile-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobileDrawer}
            />
            <motion.aside
              className="mobile-drawer"
              aria-label="Menu drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="sidebar-brand-mini" style={{ fontSize: 24 }}>Q Planner</span>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={onCloseMobileDrawer}
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  onCloseMobileDrawer();
                  onQuickAdd('task');
                }}
              >
                <Plus size={18} />
                Quick add
              </button>

              <nav style={{ display: 'flex', flexDirection: 'column', gap: 5, flexGrow: 1, flexShrink: 0 }}>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`sidebar-item ${isActive ? 'active' : ''}`}
                      style={{ width: '100%', justifyContent: 'flex-start', padding: '0 14px', height: 44, flexShrink: 0 }}
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobileDrawer();
                      }}
                    >
                      {isActive && <span className="sidebar-item-bg" />}
                      <span className="sidebar-item-content">
                        <Icon size={19} strokeWidth={isActive ? 2 : 1.75} />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="card-soft" style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto' }}>
                <ProgressRing
                  size={44}
                  strokeWidth={3.5}
                  progress={xp.levelProgressPct}
                  label={String(xp.level)}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--deep-wine)' }}>
                    Level {xp.level} · {xp.stageName}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {xp.totalXP} XP · {syncStatus.label}
                  </div>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
