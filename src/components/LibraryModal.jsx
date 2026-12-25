import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Star, Trash2, X } from 'lucide-react';
import {
  BOOK_COVER_THEMES,
  buildVideoThumbUrl,
  buildYouTubeEmbed,
  fetchYouTubeOEmbed,
  isValidYouTubeUrl,
} from '../utils/libraryCatalog';
import { EASE_EDITORIAL } from '../utils/motion';
import { BookCover } from './BookCover';

export function LibraryModal({
  open,
  initialKind = 'book',
  editing = null,
  onSave,
  onDelete,
  onClose,
}) {
  const [kind, setKind] = useState(initialKind);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [coverTheme, setCoverTheme] = useState('terracotta');
  const [status, setStatus] = useState('reading');
  const [currentCount, setCurrentCount] = useState(0);
  const [totalCount, setTotalCount] = useState(300);
  const [url, setUrl] = useState('');
  const [thumbVideoUrl, setThumbVideoUrl] = useState('');
  const [oEmbedHint, setOEmbedHint] = useState(null);
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setKind(editing.kind || 'book');
      setTitle(editing.title || '');
      setCreator(editing.creator || '');
      setCoverTheme(editing.coverTheme || 'terracotta');
      setStatus(editing.status || 'reading');
      setCurrentCount(Number(editing.currentCount) || 0);
      setTotalCount(Number(editing.totalCount) || (editing.kind === 'book' ? 300 : editing.kind === 'film' ? 1 : 10));
      setUrl(editing.url || '');
      setThumbVideoUrl('');
      setOEmbedHint(null);
      setRating(Number(editing.rating) || 0);
      setNotes(editing.notes || '');
    } else {
      setKind(initialKind || 'book');
      setTitle('');
      setCreator('');
      setCoverTheme(initialKind === 'book' ? 'terracotta' : 'burgundy');
      setStatus(initialKind === 'book' ? 'reading' : 'next');
      setCurrentCount(0);
      setTotalCount(initialKind === 'book' ? 300 : initialKind === 'film' ? 1 : 10);
      setUrl('');
      setThumbVideoUrl('');
      setOEmbedHint(null);
      setRating(0);
      setNotes('');
    }
  }, [open, editing, initialKind]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a title.');
      return;
    }
    if (kind === 'playlist' && (!url.trim() || !isValidYouTubeUrl(url))) {
      setError('Please paste a valid YouTube playlist or video link (youtube.com or youtu.be).');
      return;
    }
    const safeTotal = kind === 'film' ? 1 : Math.max(0, Math.round(Number(totalCount) || 0));
    const safeCurrent = Math.max(0, Math.min(safeTotal > 0 ? safeTotal : 99999, Math.round(Number(currentCount) || 0)));
    const nextStatus = safeTotal > 0 && safeCurrent >= safeTotal && kind !== 'film' ? 'finished' : status;

    let thumbnailVideoId = editing?.thumbnailVideoId || '';
    let thumbnailUrl = editing?.thumbnailUrl || '';
    let fetchedTitle = editing?.fetchedTitle || '';

    if (kind === 'playlist') {
      const mainEmbed = buildYouTubeEmbed(url);
      if (mainEmbed?.videoId) {
        thumbnailVideoId = mainEmbed.videoId;
        thumbnailUrl = buildVideoThumbUrl(mainEmbed.videoId);
      } else if (thumbVideoUrl.trim()) {
        const picked = buildYouTubeEmbed(thumbVideoUrl);
        if (!picked?.videoId) {
          setError('Thumbnail video link must be a valid YouTube video, youtu.be, or Shorts link.');
          return;
        }
        thumbnailVideoId = picked.videoId;
        thumbnailUrl = buildVideoThumbUrl(picked.videoId);
      } else if (oEmbedHint?.thumbnailUrl && !thumbnailUrl) {
        thumbnailUrl = oEmbedHint.thumbnailUrl;
      }
      if (oEmbedHint?.title && !fetchedTitle) fetchedTitle = oEmbedHint.title;
    }

    onSave({
      kind,
      title: cleanTitle,
      creator: creator.trim(),
      coverTheme,
      status: nextStatus,
      currentCount: nextStatus === 'finished' && safeTotal > 0 ? safeTotal : safeCurrent,
      totalCount: safeTotal,
      url: url.trim(),
      thumbnailVideoId,
      thumbnailUrl,
      fetchedTitle,
      rating,
      notes: notes.trim(),
    });
    onClose();
  };

  const unitLabel =
    kind === 'book' ? 'Pages' : kind === 'podcast' ? 'Episodes' : kind === 'playlist' ? 'Videos' : '';

  const modalHeading = editing
    ? `Edit ${kind}`
    : kind === 'book'
      ? 'Add a book'
      : kind === 'film'
        ? 'Add a film'
        : kind === 'podcast'
          ? 'Add a podcast'
          : 'Add a YouTube playlist';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card"
            style={{ maxWidth: 530 }}
            role="dialog"
            aria-modal="true"
            aria-label={modalHeading}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{modalHeading}</h2>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            {!editing && (
              <div className="segmented" style={{ marginBottom: 16 }}>
                {[
                  { id: 'book', label: 'Book' },
                  { id: 'film', label: 'Film' },
                  { id: 'podcast', label: 'Podcast' },
                  { id: 'playlist', label: 'YouTube' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`segmented-btn ${kind === tab.id ? 'active' : ''}`}
                    style={{ padding: '0 13px', fontSize: 12.5 }}
                    onClick={() => {
                      setKind(tab.id);
                      setError('');
                      if (tab.id === 'book') setTotalCount(300);
                      if (tab.id === 'podcast') setTotalCount(12);
                      if (tab.id === 'playlist') setTotalCount(10);
                    }}
                  >
                    {kind === tab.id && (
                      <motion.span layoutId="libModalTab" className="segmented-bg" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
                    )}
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }} noValidate>
              {kind === 'book' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 2 }}>
                  <BookCover
                    title={title || 'Book Title'}
                    creator={creator || 'Author'}
                    themeId={coverTheme}
                    size="sm"
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                    {BOOK_COVER_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCoverTheme(t.id)}
                        className={`swatch-btn ${coverTheme === t.id ? 'active' : ''}`}
                        style={{ padding: '5px 10px', fontSize: 11.5 }}
                      >
                        <span className="swatch-dot" style={{ background: t.bg }} />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label className="field-label" htmlFor="lib-title">Title</label>
                <input
                  id="lib-title"
                  type="text"
                  className={`input ${error && !title.trim() ? 'input-error' : ''}`}
                  placeholder={
                    kind === 'book'
                      ? 'Atomic Habits'
                      : kind === 'film'
                        ? 'Past Lives'
                        : kind === 'podcast'
                          ? 'On Being'
                          : 'Design Systems Course'
                  }
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError('');
                  }}
                  maxLength={180}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lib-creator">
                  {kind === 'book' ? 'Author' : kind === 'film' ? 'Director / Year' : kind === 'podcast' ? 'Host / Show' : 'Channel (optional)'}
                </label>
                <input
                  id="lib-creator"
                  type="text"
                  className="input"
                  placeholder={kind === 'book' ? 'James Clear' : 'Optional'}
                  value={creator}
                  onChange={(e) => setCreator(e.target.value)}
                  maxLength={120}
                />
              </div>

              {kind === 'playlist' && (
                <>
                  <div className="field">
                    <label className="field-label" htmlFor="lib-url">YouTube link</label>
                    <input
                      id="lib-url"
                      type="url"
                      className={`input ${error && !isValidYouTubeUrl(url) ? 'input-error' : ''}`}
                      placeholder="YouTube video, youtu.be, Shorts, or playlist link"
                      value={url}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUrl(val);
                        setOEmbedHint(null);
                        if (error) setError('');
                      }}
                      onBlur={async () => {
                        if (!isValidYouTubeUrl(url)) return;
                        const meta = await fetchYouTubeOEmbed(url);
                        if (meta) {
                          setOEmbedHint(meta);
                          // Only auto-fill if the user hasn't typed a title yet
                          setTitle((prev) => (prev.trim() ? prev : meta.title || prev));
                        }
                      }}
                    />
                    {oEmbedHint?.title && title.trim() && title.trim() !== oEmbedHint.title && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ alignSelf: 'flex-start', paddingLeft: 0, height: 24, fontSize: 12, color: 'var(--burgundy)' }}
                        onClick={() => setTitle(oEmbedHint.title)}
                      >
                        Use YouTube title: “{oEmbedHint.title.slice(0, 46)}{oEmbedHint.title.length > 46 ? '…' : ''}”
                      </button>
                    )}
                  </div>

                  {buildYouTubeEmbed(url)?.type === 'playlist' && (
                    <div className="field">
                      <label className="field-label" htmlFor="lib-thumb-url">
                        Playlist thumbnail video link (optional fallback)
                      </label>
                      <input
                        id="lib-thumb-url"
                        type="url"
                        className="input"
                        placeholder="Paste any video link from this playlist"
                        value={thumbVideoUrl}
                        onChange={(e) => {
                          setThumbVideoUrl(e.target.value);
                          if (error) setError('');
                        }}
                      />
                    </div>
                  )}
                </>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                <div className="field">
                  <label className="field-label" htmlFor="lib-status">Status</label>
                  <select id="lib-status" className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="reading">
                      {kind === 'book' ? 'Currently reading' : kind === 'film' ? 'Watching' : kind === 'podcast' ? 'Listening' : 'Watching'}
                    </option>
                    <option value="next">
                      {kind === 'book' ? 'Next to read' : kind === 'film' ? 'Watchlist' : kind === 'podcast' ? 'Up next' : 'Saved'}
                    </option>
                    <option value="finished">Finished</option>
                  </select>
                </div>

                {unitLabel && (
                  <>
                    <div className="field">
                      <label className="field-label" htmlFor="lib-cur">Current {unitLabel.toLowerCase()}</label>
                      <input
                        id="lib-cur"
                        type="number"
                        min="0"
                        max="99999"
                        className="input"
                        value={currentCount}
                        onChange={(e) => setCurrentCount(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="lib-tot">Total {unitLabel.toLowerCase()}</label>
                      <input
                        id="lib-tot"
                        type="number"
                        min="0"
                        max="99999"
                        className="input"
                        value={totalCount}
                        onChange={(e) => setTotalCount(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>

              {kind === 'book' && editing && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', marginRight: 4 }}>Quick log:</span>
                  {[10, 20, 50].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                      onClick={() => {
                        const max = Number(totalCount) || 99999;
                        const next = Math.min(max, Number(currentCount) + inc);
                        setCurrentCount(next);
                        if (Number(totalCount) > 0 && next >= Number(totalCount)) setStatus('finished');
                      }}
                    >
                      <Plus size={12} /> {inc} p
                    </button>
                  ))}
                  {status !== 'finished' && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                      onClick={() => {
                        if (Number(totalCount) > 0) setCurrentCount(Number(totalCount));
                        setStatus('finished');
                      }}
                    >
                      <Check size={12} /> Mark finished
                    </button>
                  )}
                </div>
              )}

              {(kind === 'film' || kind === 'book' || kind === 'podcast') && (
                <div className="field">
                  <span className="field-label">Rating (optional)</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="btn-icon"
                        style={{ width: 32, height: 32 }}
                        onClick={() => setRating(rating === n ? 0 : n)}
                        aria-label={`${n} star${n === 1 ? '' : 's'}`}
                      >
                        <Star
                          size={18}
                          fill={n <= rating ? 'var(--gold)' : 'none'}
                          color={n <= rating ? 'var(--gold)' : 'var(--text-muted)'}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label className="field-label" htmlFor="lib-notes">Notes / highlights</label>
                <textarea
                  id="lib-notes"
                  className="textarea"
                  style={{ minHeight: 68 }}
                  placeholder="Favorite quote, takeaway, or timestamp..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {error && <p className="field-error" role="alert">{error}</p>}

              <div className="modal-footer" style={{ justifyContent: editing ? 'space-between' : 'flex-end' }}>
                {editing && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      onDelete(editing.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                  <button type="submit" className="btn btn-primary">{editing ? 'Save' : 'Add to library'}</button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
