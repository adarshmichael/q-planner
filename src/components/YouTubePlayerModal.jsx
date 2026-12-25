import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Minus, Plus, WifiOff, X } from 'lucide-react';
import { buildYouTubeEmbed } from '../utils/libraryCatalog';
import { EASE_EDITORIAL } from '../utils/motion';

/**
 * In-app responsive 16:9 YouTube player using privacy-enhanced youtube-nocookie.com.
 * - Unmounts the iframe immediately when closed so playback stops cleanly.
 * - Shows a clear offline state when navigator/planner reports offline.
 * - Always keeps an "Open in YouTube" fallback and progress controls.
 */
export function YouTubePlayerModal({ item, isOnline = true, onProgress, onClose }) {
  const open = Boolean(item);
  const embed = item?.url ? buildYouTubeEmbed(item.url) : null;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const tot = Number(item?.totalCount) || 0;
  const cur = Number(item?.currentCount) || 0;

  return (
    <AnimatePresence>
      {open && item && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card yt-player-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Playing ${item.title}`}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ marginBottom: 14 }}>
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow">
                  {embed?.type === 'playlist'
                    ? 'YouTube playlist'
                    : embed?.type === 'video+playlist'
                      ? 'Video & playlist'
                      : 'YouTube video'}
                </div>
                <h2
                  style={{
                    fontSize: 24,
                    marginTop: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.title}
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} />
                    <span>Open in YouTube</span>
                  </a>
                )}
                <button
                  type="button"
                  className="btn-icon"
                  onClick={onClose}
                  aria-label="Close player and stop playback"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Responsive 16:9 container */}
            <div className="yt-frame-wrap">
              {!isOnline ? (
                <div className="yt-fallback-state">
                  <div className="empty-state-icon">
                    <WifiOff size={24} />
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--deep-wine)' }}>
                    You're offline
                  </div>
                  <p style={{ maxWidth: 380, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    YouTube playback needs an internet connection. Reconnect to stream inside Q Planner,
                    or keep tracking your watched progress below.
                  </p>
                </div>
              ) : !embed ? (
                <div className="yt-fallback-state">
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--deep-wine)' }}>
                    Can't embed this link
                  </div>
                  <p style={{ maxWidth: 380, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    No valid YouTube video or playlist ID was found in this link. Use Open in YouTube to view it directly.
                  </p>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                      style={{ marginTop: 6 }}
                    >
                      <ExternalLink size={14} /> Open in YouTube
                    </a>
                  )}
                </div>
              ) : (
                <iframe
                  key={embed.embedUrl}
                  src={embed.embedUrl}
                  title={item.title}
                  className="yt-iframe"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>

            {/* Manual progress controls stay handy right under the video */}
            <div className="yt-player-footer">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="tabular" style={{ fontSize: 13, color: 'var(--deep-wine)', fontWeight: 500 }}>
                  Progress: {cur} of {tot || '—'} watched
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 32, height: 32, border: '1px solid var(--border)', background: 'var(--card)' }}
                    onClick={() => onProgress(item.id, Math.max(0, cur - 1))}
                    disabled={cur <= 0}
                    aria-label="Remove watched video"
                  >
                    <Minus size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 32, height: 32, border: '1px solid var(--border)', background: 'var(--card)' }}
                    onClick={() => onProgress(item.id, cur + 1)}
                    aria-label="Add watched video"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
