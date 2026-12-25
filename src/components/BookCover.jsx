import React from 'react';
import { getCoverTheme } from '../utils/libraryCatalog';

/**
 * Pure CSS + subtle SVG editorial book cover (no external image fetches!).
 * Distinct minimalist designs for each cover theme.
 */
export function BookCover({ title = 'Untitled', creator = '', themeId = 'terracotta', size = 'md' }) {
  const theme = getCoverTheme(themeId);
  const cls = size === 'sm' ? 'book-cover-card sm' : 'book-cover-card';

  return (
    <div
      className={cls}
      style={{ background: theme.bg, color: theme.ink }}
      aria-hidden="true"
    >
      {/* Left spine lighting crease */}
      <span className="book-cover-spine-crease" />

      {/* Minimalist decorative motif per theme */}
      {theme.id === 'forest' && (
        <svg viewBox="0 0 100 70" className="book-cover-art">
          <polygon points="50,12 80,68 20,68" fill={theme.accent} opacity="0.92" />
        </svg>
      )}
      {(theme.id === 'terracotta' || theme.id === 'ochre') && (
        <svg viewBox="0 0 100 60" className="book-cover-art">
          <path d="M0 32 Q25 18 50 32 T100 32 L100 60 L0 60 Z" fill={theme.accent} opacity="0.34" />
          <path d="M0 44 Q25 32 50 44 T100 44 L100 60 L0 60 Z" fill={theme.accent} opacity="0.48" />
        </svg>
      )}
      {theme.id === 'burgundy' && (
        <svg viewBox="0 0 100 60" className="book-cover-art">
          <circle cx="50" cy="36" r="16" fill="none" stroke={theme.accent} strokeWidth="1.8" opacity="0.65" />
          <circle cx="50" cy="36" r="6" fill="#C99B43" opacity="0.82" />
        </svg>
      )}
      {theme.id === 'coastal' && (
        <svg viewBox="0 0 100 60" className="book-cover-art">
          <line x1="16" y1="30" x2="84" y2="30" stroke={theme.accent} strokeWidth="2" opacity="0.45" />
          <line x1="24" y1="40" x2="76" y2="40" stroke={theme.accent} strokeWidth="2" opacity="0.65" />
          <line x1="34" y1="50" x2="66" y2="50" stroke={theme.accent} strokeWidth="2" opacity="0.4" />
        </svg>
      )}
      {theme.id === 'emerald' && (
        <svg viewBox="0 0 100 60" className="book-cover-art">
          <rect x="24" y="18" width="52" height="28" rx="2" fill="none" stroke={theme.accent} strokeWidth="1.6" opacity="0.5" />
        </svg>
      )}

      <div className="book-cover-content">
        <div className="book-cover-title">{title}</div>
        {creator && <div className="book-cover-author">{creator.toUpperCase()}</div>}
      </div>
    </div>
  );
}
