import React from 'react';
import { motion } from 'framer-motion';
import { Lock, LogIn, LogOut, RefreshCw, WifiOff } from 'lucide-react';
import { EASE_EDITORIAL } from '../utils/motion';

function SakuraEmblem() {
  return (
    <svg width="48" height="48" viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(32 32)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <path
              d="M0 -4 C-8 -11 -11 -22 -3 -26 C-1 -23 0 -20 0 -20 C0 -20 1 -23 3 -26 C11 -22 8 -11 0 -4 Z"
              fill="#F6B7C9"
              stroke="#7D204B"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>
        ))}
        <circle r="5" fill="#7D204B" />
        <circle r="2" fill="#C99B43" />
      </g>
    </svg>
  );
}

/**
 * Full-screen sign-in and invite-only access gate.
 * Never deletes localStorage or IndexedDB data when access is denied or signed out.
 */
export function AuthGate({
  status,
  user,
  onSignIn,
  onSignOut,
  onRecheck,
  reducedMotion = false,
}) {
  const cardMotion = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12, scale: 0.985 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.34, ease: EASE_EDITORIAL },
      };

  return (
    <div className="auth-gate">
      <motion.section className="auth-gate-card" aria-live="polite" {...cardMotion}>
        <div className="auth-gate-emblem">
          <SakuraEmblem />
        </div>
        <div className="auth-gate-wordmark">Q Planner</div>

        {status === 'unconfigured' && (
          <>
            <h1 className="auth-gate-title">Sign-in setup required</h1>
            <p className="auth-gate-copy">
              Add your Firebase configuration to <code>.env</code> and publish{' '}
              <code>firestore.rules</code> to sign in to Q Planner.
            </p>
          </>
        )}

        {status === 'signed_out' && (
          <>
            <h1 className="auth-gate-title">Sign in to continue</h1>
            <p className="auth-gate-copy">
              Q Planner is a private, invite-only space. Sign in with your invited Google account to
              open your planner and sync across devices.
            </p>
            <div className="auth-gate-actions">
              <button type="button" className="btn btn-primary" onClick={onSignIn}>
                <LogIn size={16} />
                Sign in with Google
              </button>
            </div>
          </>
        )}

        {status === 'checking' && (
          <>
            <h1 className="auth-gate-title">Checking access</h1>
            <p className="auth-gate-copy">
              Confirming your invite status before opening your planner...
            </p>
            <div className="auth-gate-status-pill">
              <RefreshCw size={14} className="auth-gate-spin" />
              <span>Verifying invite</span>
            </div>
            <div className="auth-gate-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          </>
        )}

        {status === 'denied' && (
          <>
            <div className="auth-gate-icon-badge" aria-hidden="true">
              <Lock size={18} />
            </div>
            <h1 className="auth-gate-title">This planner is invite-only</h1>
            <p className="auth-gate-copy">
              {user && user.emailVerified !== true
                ? 'Your account needs a verified email address and an active invite to access Q Planner.'
                : 'This account does not have an active invite yet. Any local data saved on this device has not been deleted.'}
            </p>
            <div className="auth-gate-actions">
              <button type="button" className="btn btn-primary" onClick={onRecheck}>
                <RefreshCw size={15} />
                Check again
              </button>
              <button type="button" className="btn btn-secondary" onClick={onSignOut}>
                <LogOut size={15} />
                Sign out
              </button>
            </div>
          </>
        )}

        {status === 'offline_unverified' && (
          <>
            <div className="auth-gate-icon-badge" aria-hidden="true">
              <WifiOff size={18} />
            </div>
            <h1 className="auth-gate-title">You are offline</h1>
            <p className="auth-gate-copy">
              Connect to the internet once on this device to verify your invite. Once verified, Q
              Planner continues to work offline. Any local data on this device is safe.
            </p>
            <div className="auth-gate-actions">
              <button type="button" className="btn btn-primary" onClick={onRecheck}>
                <RefreshCw size={15} />
                Try again
              </button>
              <button type="button" className="btn btn-secondary" onClick={onSignOut}>
                <LogOut size={15} />
                Sign out
              </button>
            </div>
          </>
        )}
      </motion.section>
    </div>
  );
}
