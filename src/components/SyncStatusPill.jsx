import React from 'react';
import { Cloud, CloudOff, AlertCircle, RefreshCw } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

export function SyncStatusPill({ onClick }) {
  const { syncStatus } = usePlanner();

  const renderIcon = () => {
    if (syncStatus.state === 'syncing') {
      return <RefreshCw size={13} style={{ color: 'var(--gold)' }} />;
    }
    if (syncStatus.state === 'error') {
      return <AlertCircle size={13} style={{ color: 'var(--danger)' }} />;
    }
    if (syncStatus.state === 'offline') {
      return <CloudOff size={13} style={{ color: 'var(--text-muted)' }} />;
    }
    return <Cloud size={13} style={{ color: 'var(--success)' }} />;
  };

  return (
    <button
      type="button"
      className="sync-pill"
      onClick={onClick}
      title={syncStatus.detail}
      aria-label={`Sync status: ${syncStatus.label}. ${syncStatus.detail}`}
    >
      <span className={`sync-dot ${syncStatus.state}`} />
      {renderIcon()}
      <span className="sync-pill-text">{syncStatus.label}</span>
    </button>
  );
}
