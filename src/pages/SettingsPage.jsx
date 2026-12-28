import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { BANNER_SCENES } from '../assets/BannerScenes';
import { ConfirmModal } from '../components/ConfirmModal';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';

const PAPER_THEMES = [
  { id: 'blossom', label: 'Blossom', dot: '#FFF0F3' },
  { id: 'ivory', label: 'Warm ivory', dot: '#FAF3F0' },
  { id: 'mist', label: 'Lavender mist', dot: '#F5F1F6' },
];

export function SettingsPage() {
  const {
    tasks,
    events,
    habits,
    habitLogs,
    settings,
    user,
    isFirebaseConfigured,
    isOwner,
    syncStatus,
    hasDemoData,
    hasAnyData,
    signIn,
    signOut,
    updateSettings,
    exportData,
    importData,
    loadDemoData,
    resetDemoData,
    clearAllData,
  } = usePlanner();
  const { showToast } = useToast();

  const [nameInput, setNameInput] = useState(settings.displayName || '');
  const [confirmState, setConfirmState] = useState(null); // 'reset-demo' | 'clear-all'
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setNameInput(settings.displayName || '');
  }, [settings.displayName]);

  const handleSaveName = (e) => {
    e.preventDefault();
    updateSettings({ displayName: nameInput.trim().slice(0, 48) });
    showToast('Profile name saved', { tone: 'success' });
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Backup file must be under 5 MB', { tone: 'error' });
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      await importData(text);
    } catch (err) {
      showToast(err?.message || 'Could not import JSON file', { tone: 'error' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      <section className="page-hero">
        <div
          className="page-hero-tint"
          style={{ background: 'linear-gradient(120deg, #FFFBFC 25%, #FCE7EC 70%, #FBE4D8 100%)' }}
        />
        <div className="page-hero-content">
          <h1>Settings</h1>
          <p className="page-hero-subtitle">
            {isOwner
              ? 'Manage your profile, appearance, offline sync, backups, and sample data.'
              : 'Manage your profile, appearance, offline sync, and backups.'}
          </p>
        </div>
        <div className="page-hero-actions">
          <span className="chip" style={{ height: 34, padding: '0 13px' }}>
            <span className={`sync-dot ${syncStatus.state}`} />
            {syncStatus.label}
          </span>
        </div>
      </section>

      <div className="settings-grid">
        {/* Profile & Cloud Sync */}
        <section className="card" aria-label="Profile and cloud sync">
          <h2 style={{ fontSize: 27, marginBottom: 4 }}>Profile & sync</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 18 }}>
            Your personal greeting and Google sign-in sync via Firebase Spark plan (free tier).
          </p>

          <form onSubmit={handleSaveName} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 20 }}>
            <div className="field" style={{ flex: 1 }}>
              <label className="field-label" htmlFor="profile-name">Display name</label>
              <input
                id="profile-name"
                type="text"
                className="input"
                placeholder="e.g. Maya"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={48}
              />
            </div>
            <button type="submit" className="btn btn-primary">Save</button>
          </form>

          <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border-strong)' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: isFirebaseConfigured ? 'var(--blush)' : 'var(--bg-secondary)',
                      color: 'var(--burgundy)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isFirebaseConfigured ? <Cloud size={19} /> : <CloudOff size={19} />}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--deep-wine)' }}>
                    {user
                      ? user.displayName || user.email
                      : isFirebaseConfigured
                        ? 'Signed out (local mode)'
                        : 'Local offline mode'}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {user
                      ? `${user.email} · ${syncStatus.detail}`
                      : isFirebaseConfigured
                        ? 'Sign in with Google to sync across devices.'
                        : 'Add your free Firebase config in .env to enable cloud sync.'}
                  </div>
                </div>
              </div>

              {user ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={signOut}>
                  <LogOut size={14} />
                  Sign out
                </button>
              ) : isFirebaseConfigured ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={signIn}>
                  <LogIn size={14} />
                  Sign in with Google
                </button>
              ) : null}
            </div>

            {!isFirebaseConfigured && (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                Copy <code>.env.example</code> to <code>.env</code>, fill in your free Firebase Spark project keys,
                deploy <code>firestore.rules</code>, and restart the dev server. Until then, everything saves cleanly in your browser.
              </div>
            )}
          </div>
        </section>

        {/* Appearance */}
        <section className="card" aria-label="Appearance preferences">
          <h2 style={{ fontSize: 27, marginBottom: 4 }}>Appearance</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Calm, tactile tuning without breaking the cherry blossom palette.
          </p>

          <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            <div className="setting-label">Hero banner scene</div>
            <div className="swatch-row">
              {BANNER_SCENES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`swatch-btn ${(settings.bannerScene === 'cherry' ? 'auto' : settings.bannerScene || 'auto') === s.id ? 'active' : ''}`}
                  onClick={() => updateSettings({ bannerScene: s.id })}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            <div className="setting-label">Paper tint</div>
            <div className="swatch-row">
              {PAPER_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`swatch-btn ${settings.paperTheme === t.id ? 'active' : ''}`}
                  onClick={() => updateSettings({ paperTheme: t.id })}
                >
                  <span className="swatch-dot" style={{ background: t.dot }} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Compact spacing</div>
              <div className="setting-desc">Tighter card padding on smaller laptops</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.density === 'compact'}
              className={`toggle-btn ${settings.density === 'compact' ? 'on' : ''}`}
              onClick={() =>
                updateSettings({ density: settings.density === 'compact' ? 'comfortable' : 'compact' })
              }
            >
              <span className="toggle-thumb" />
            </button>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Drifting sakura petals</div>
              <div className="setting-desc">Gentle motion over the Cherry blossom banner</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showPetals !== false}
              className={`toggle-btn ${settings.showPetals !== false ? 'on' : ''}`}
              onClick={() => updateSettings({ showPetals: settings.showPetals === false })}
            >
              <span className="toggle-thumb" />
            </button>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Reduce motion</div>
              <div className="setting-desc">Minimize transitions and animations</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(settings.reducedMotion)}
              className={`toggle-btn ${settings.reducedMotion ? 'on' : ''}`}
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
            >
              <span className="toggle-thumb" />
            </button>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Week starts on</div>
              <div className="setting-desc">Applies to Home & Calendar</div>
            </div>
            <select
              aria-label="Week starts on"
              className="select"
              style={{ width: 130, padding: '7px 12px' }}
              value={settings.weekStartsOn ?? 1}
              onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) })}
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-label">Time format</div>
              <div className="setting-desc">24-hour or 12-hour clock</div>
            </div>
            <select
              aria-label="Time format"
              className="select"
              style={{ width: 130, padding: '7px 12px' }}
              value={settings.timeFormat || '24h'}
              onChange={(e) => updateSettings({ timeFormat: e.target.value })}
            >
              <option value="24h">24-hour</option>
              <option value="12h">12-hour</option>
            </select>
          </div>
        </section>

        {/* Data Backup Controls */}
        <section className="card" style={{ gridColumn: '1 / -1' }} aria-label="Data management">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 18 }}>
            <div>
              <h2 style={{ fontSize: 27, marginBottom: 4 }}>{isOwner ? 'Data, backup & demo' : 'Data & backup'}</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {isOwner
                  ? 'Export or import JSON backups anytime. Demo items are tagged separately so resetting them never deletes your own work.'
                  : 'Export or import JSON backups anytime.'}
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <span className="chip chip-blush tabular">{tasks.length} tasks</span>
              <span className="chip chip-sky tabular">{events.length} events</span>
              <span className="chip chip-green tabular">{habits.length} habits</span>
              <span className="chip chip-lavender tabular">{Object.keys(habitLogs).length} logged days</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button type="button" className="btn btn-secondary" onClick={exportData}>
              <Download size={15} />
              Export JSON
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload size={15} />
              {importing ? 'Importing...' : 'Import JSON'}
            </button>

            {isOwner && (
              <>
                <button type="button" className="btn btn-primary" onClick={loadDemoData}>
                  <Sparkles size={15} />
                  {hasDemoData ? 'Reload demo data' : 'Load demo data'}
                </button>

                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={!hasDemoData}
                  onClick={() => setConfirmState('reset-demo')}
                >
                  <RotateCcw size={15} />
                  Reset demo data
                </button>
              </>
            )}

            <button
              type="button"
              className="btn btn-danger"
              disabled={!hasAnyData}
              onClick={() => setConfirmState('clear-all')}
            >
              <Trash2 size={15} />
              Clear all data
            </button>
          </div>

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            <CheckCircle2 size={15} color="var(--success)" />
            <span>
              Firebase security rules in <code>firestore.rules</code> restrict every document strictly to{' '}
              <code>users/{'{uid}'}</code> so no other user can read or modify your planner.
            </span>
          </div>
        </section>
      </div>

      {isOwner && (
        <ConfirmModal
          open={confirmState === 'reset-demo'}
          title="Reset demo data?"
          message="This removes only the sample tasks, events, habits, and logs marked as demo. Your own planner items stay untouched."
          confirmLabel="Remove demo data"
          tone="primary"
          onConfirm={() => {
            resetDemoData();
            setConfirmState(null);
          }}
          onCancel={() => setConfirmState(null)}
        />
      )}

      <ConfirmModal
        open={confirmState === 'clear-all'}
        title="Clear all data?"
        message="This permanently removes all tasks, events, habits, logs, and notes from this planner. Consider exporting a JSON backup first."
        confirmLabel="Clear everything"
        tone="danger"
        onConfirm={() => {
          clearAllData();
          setConfirmState(null);
        }}
        onCancel={() => setConfirmState(null)}
      />
    </motion.div>
  );
}
