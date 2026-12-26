import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ExternalLink,
  FileText,
  Film,
  HardDrive,
  Headphones,
  Heart,
  Minus,
  Pencil,
  PlaySquare,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BookCover } from '../components/BookCover';
import { ConfirmModal } from '../components/ConfirmModal';
import { LibraryModal } from '../components/LibraryModal';
import { YouTubeLibraryCard } from '../components/YouTubeLibraryCard';
import { YouTubePlayerModal } from '../components/YouTubePlayerModal';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import {
  deleteLocalPdf,
  formatFileSize,
  getLocalPdfBlob,
  listLocalPdfs,
  saveLocalPdf,
} from '../services/pdfStore';
import { getWeekDays } from '../utils/dateUtils';
import {
  calculateFinishedInYear,
  calculatePagesReadInWeek,
  getCoverTheme,
} from '../utils/libraryCatalog';
import { EASE_EDITORIAL } from '../utils/motion';

function BookShelf({ label, books, onSelect }) {
  return (
    <div className="shelf-tier">
      <div className="shelf-badge">
        {label} <strong className="tabular">{books.length}</strong>
      </div>

      <div className="shelf-books-row">
        {books.length === 0 ? (
          <span className="shelf-empty-hint">Empty shelf</span>
        ) : (
          books.map((b, idx) => {
            const theme = getCoverTheme(b.coverTheme);
            const height = 128 + ((b.totalCount || 260) % 28);
            const width = 34 + Math.min(18, Math.round((b.totalCount || 200) / 36));
            return (
              <button
                key={b.id}
                type="button"
                className="shelf-book-spine"
                style={{
                  background: theme.bg,
                  color: theme.ink,
                  height,
                  width,
                }}
                onClick={() => onSelect(b)}
                title={`${b.title}${b.creator ? ` — ${b.creator}` : ''} (${b.currentCount}/${b.totalCount || '?'} pages)`}
              >
                <span className="shelf-spine-band top" style={{ background: theme.accent }} />
                <span className="shelf-spine-title">{b.title}</span>
                <span className="shelf-spine-band bottom" style={{ background: theme.accent }} />
                {idx === books.length - 1 && null}
              </button>
            );
          })
        )}

        {/* Warm glowing candle accent on the wooden shelf (matches img5.jpeg!) */}
        {label === 'Next to read' && (
          <span className="shelf-candle" aria-hidden="true">
            <span className="shelf-candle-flame" />
            <span className="shelf-candle-wick" />
            <span className="shelf-candle-wax" />
          </span>
        )}
      </div>

      <div className="shelf-plank" aria-hidden="true" />
    </div>
  );
}

export function LibraryPage() {
  const {
    libraryItems,
    settings,
    todayKey,
    isOnline,
    addLibraryItem,
    updateLibraryItem,
    deleteLibraryItem,
    logLibraryProgress,
  } = usePlanner();
  const { showToast } = useToast();

  const [tab, setTab] = useState('books'); // 'books' | 'films' | 'podcasts' | 'playlists' | 'pdfs'
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState({ open: false, kind: 'book', editing: null });
  const [playingId, setPlayingId] = useState(null);

  // Local-only PDF notebooks stored in the existing IndexedDB store (q_planner_pdfs_v1)
  const [localPdfs, setLocalPdfs] = useState([]);
  const [pdfViewer, setPdfViewer] = useState(null); // { meta, url }
  const [deletePdfTarget, setDeletePdfTarget] = useState(null);
  const [importingPdf, setImportingPdf] = useState(false);
  const pdfInputRef = useRef(null);

  useEffect(() => {
    listLocalPdfs()
      .then((rows) => setLocalPdfs(rows))
      .catch(() => setLocalPdfs([]));
  }, []);

  useEffect(() => () => {
    if (pdfViewer?.url) URL.revokeObjectURL(pdfViewer.url);
  }, [pdfViewer]);

  const playingItem = useMemo(
    () => (playingId ? libraryItems.find((i) => i.id === playingId) || null : null),
    [playingId, libraryItems]
  );

  const currentYear = Number(todayKey.slice(0, 4));
  const weekDays = useMemo(() => getWeekDays(todayKey, settings.weekStartsOn ?? 1), [todayKey, settings.weekStartsOn]);

  const finishedThisYear = useMemo(
    () => calculateFinishedInYear(libraryItems, currentYear),
    [libraryItems, currentYear]
  );
  const pagesThisWeek = useMemo(
    () => calculatePagesReadInWeek(libraryItems, weekDays),
    [libraryItems, weekDays]
  );

  const q = searchQuery.trim().toLowerCase();
  const matchesQuery = (i) =>
    !q ||
    (i.title || '').toLowerCase().includes(q) ||
    (i.creator || '').toLowerCase().includes(q) ||
    (i.notes || '').toLowerCase().includes(q);

  const allBooks = useMemo(() => libraryItems.filter((i) => i.kind === 'book'), [libraryItems]);
  const filteredBooks = useMemo(
    () =>
      allBooks.filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        return matchesQuery(b);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allBooks, statusFilter, q]
  );

  const readingBooks = allBooks.filter((b) => b.status === 'reading');
  const nextBooks = allBooks.filter((b) => b.status === 'next');
  const finishedBooks = allBooks.filter((b) => b.status === 'finished');

  const films = useMemo(
    () => libraryItems.filter((i) => i.kind === 'film' && matchesQuery(i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [libraryItems, q]
  );
  const podcasts = useMemo(
    () => libraryItems.filter((i) => i.kind === 'podcast' && matchesQuery(i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [libraryItems, q]
  );
  const playlists = useMemo(
    () => libraryItems.filter((i) => i.kind === 'playlist' && matchesQuery(i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [libraryItems, q]
  );
  const filteredPdfs = useMemo(
    () => localPdfs.filter((p) => !q || (p.name || '').toLowerCase().includes(q)),
    [localPdfs, q]
  );

  const handlePdfImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingPdf(true);
    try {
      const meta = await saveLocalPdf(file, currentYear);
      setLocalPdfs((prev) => [meta, ...prev]);
      showToast(`Saved "${meta.name}" on this device`, { tone: 'success' });
    } catch (err) {
      showToast(err?.message || 'Could not import PDF', { tone: 'error' });
    } finally {
      setImportingPdf(false);
    }
  };

  const handleOpenPdf = async (meta) => {
    try {
      const blob = await getLocalPdfBlob(meta.id);
      if (!blob) {
        showToast('PDF not found on this device', { tone: 'error' });
        return;
      }
      if (pdfViewer?.url) URL.revokeObjectURL(pdfViewer.url);
      const url = URL.createObjectURL(blob);
      setPdfViewer({ meta, url });
    } catch {
      showToast('Could not open PDF file', { tone: 'error' });
    }
  };

  const handleConfirmDeletePdf = async () => {
    if (!deletePdfTarget) return;
    try {
      await deleteLocalPdf(deletePdfTarget.id);
      setLocalPdfs((prev) => prev.filter((p) => p.id !== deletePdfTarget.id));
      if (pdfViewer?.meta?.id === deletePdfTarget.id) {
        URL.revokeObjectURL(pdfViewer.url);
        setPdfViewer(null);
      }
      showToast('PDF removed from this device');
    } catch {
      showToast('Could not remove PDF', { tone: 'error' });
    } finally {
      setDeletePdfTarget(null);
    }
  };

  const handleSaveModal = (payload) => {
    if (modalState.editing) {
      const prev = modalState.editing;
      if (payload.kind === 'book' && payload.currentCount !== prev.currentCount) {
        logLibraryProgress(prev.id, payload.currentCount, payload);
      } else {
        updateLibraryItem(prev.id, {
          ...payload,
          finishedDate:
            payload.status === 'finished'
              ? prev.finishedDate || todayKey
              : null,
        });
      }
      showToast('Library item updated', { tone: 'success' });
    } else {
      addLibraryItem(payload);
      showToast(`Added "${payload.title}" to library`, { tone: 'success' });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Editorial Twilight-Lavender Library Header (mirrors img5.jpeg!) */}
      <section className="page-hero lib-hero-banner">
        <div className="lib-hero-art" aria-hidden="true">
          <svg viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <linearGradient id="libTwilight" x1="0" y1="0" x2="1" y2="0.15">
                <stop offset="0%" stopColor="#FFF4F6" />
                <stop offset="38%" stopColor="#F5EAF0" />
                <stop offset="70%" stopColor="#C1A9CF" />
                <stop offset="100%" stopColor="#8F71A3" />
              </linearGradient>
            </defs>
            <rect width="1200" height="180" fill="url(#libTwilight)" />
            <g stroke="rgba(255, 240, 224, 0.45)" strokeLinecap="round">
              <line x1="720" y1="54" x2="770" y2="54" strokeWidth="2.5" />
              <line x1="820" y1="76" x2="880" y2="76" strokeWidth="2" />
              <line x1="910" y1="62" x2="965" y2="62" strokeWidth="2.5" />
              <line x1="780" y1="108" x2="835" y2="108" strokeWidth="2" />
              <line x1="970" y1="98" x2="1050" y2="98" strokeWidth="2.5" />
              <line x1="1060" y1="68" x2="1130" y2="68" strokeWidth="2" />
            </g>
          </svg>
        </div>

        <div className="page-hero-content">
          <h1>Library</h1>
          <p className="page-hero-subtitle tabular">
            {finishedThisYear} finished in {currentYear}. {pagesThisWeek} pages this week.
          </p>
        </div>

        <div className="page-hero-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ background: 'rgba(255,251,252,0.94)' }}
            onClick={() => setModalState({ open: true, kind: 'film', editing: null })}
          >
            Add a film or podcast
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setModalState({ open: true, kind: 'book', editing: null })}
          >
            Add a book
          </button>
        </div>
      </section>

      {/* Search + Category Tabs */}
      <div className="lib-toolbar">
        <div className="segmented" role="tablist" aria-label="Library sections">
          {[
            { id: 'books', label: `Books (${allBooks.length})` },
            { id: 'films', label: `Films (${libraryItems.filter((i) => i.kind === 'film').length})` },
            { id: 'podcasts', label: `Podcasts (${libraryItems.filter((i) => i.kind === 'podcast').length})` },
            { id: 'playlists', label: `YouTube (${libraryItems.filter((i) => i.kind === 'playlist').length})` },
            { id: 'pdfs', label: `PDFs (${localPdfs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`segmented-btn ${tab === t.id ? 'active' : ''}`}
              style={{ padding: '0 14px', fontSize: 12.5 }}
              onClick={() => setTab(t.id)}
            >
              {tab === t.id && (
                <motion.span layoutId="libSectionTab" className="segmented-bg" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
              )}
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 320 }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            className="input"
            style={{ borderRadius: 999, paddingLeft: 38, background: 'var(--card)' }}
            placeholder="Search library..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* BOOKS VIEW */}
      {tab === 'books' && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[
              { id: 'all', label: 'All books' },
              { id: 'reading', label: 'Currently reading' },
              { id: 'next', label: 'Next to read' },
              { id: 'finished', label: 'Finished' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`swatch-btn ${statusFilter === f.id ? 'active' : ''}`}
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredBooks.length === 0 ? (
            <div className="card empty-state" style={{ padding: 32 }}>
              <div className="empty-state-title">
                {allBooks.length === 0 ? 'Your shelf is waiting' : 'No matching books'}
              </div>
              <p style={{ fontSize: 14 }}>
                {allBooks.length === 0
                  ? 'Add a book to build your reading shelf and track pages read each week.'
                  : 'Try clearing your search or switching status filters.'}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 6 }}
                onClick={() => setModalState({ open: true, kind: 'book', editing: null })}
              >
                <Plus size={14} /> Add a book
              </button>
            </div>
          ) : (
            <div className="lib-book-grid">
              {filteredBooks.map((book) => {
                const total = Math.max(0, Number(book.totalCount) || 0);
                const cur = Math.max(0, Number(book.currentCount) || 0);
                const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : book.status === 'finished' ? 100 : 0;
                const isDone = book.status === 'finished' || (total > 0 && cur >= total);

                return (
                  <article key={book.id} className="card lib-book-card">
                    <BookCover title={book.title} creator={book.creator} themeId={book.coverTheme} />

                    <div className="lib-book-meta">
                      <div>
                        <h3 className="lib-book-title">{book.title}</h3>
                        {book.creator && <div className="lib-book-author">{book.creator}</div>}
                      </div>

                      <div style={{ marginTop: 6 }}>
                        <div className="tabular" style={{ fontSize: 13, color: 'var(--deep-wine)', marginBottom: 6 }}>
                          <strong>{cur}</strong> of {total || '—'} pages
                        </div>
                        <div className="progress-track">
                          <div className={`progress-fill ${isDone ? 'gold' : ''}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setModalState({ open: true, kind: 'book', editing: book })}
                        >
                          {isDone ? 'View' : 'Continue'}
                        </button>
                        {!isDone && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--burgundy)', padding: '0 8px' }}
                            onClick={() => {
                              logLibraryProgress(book.id, Math.min(total || 99999, cur + 20));
                              showToast('+20 pages logged', { tone: 'success' });
                            }}
                          >
                            +20p
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 28, height: 28, marginLeft: 'auto' }}
                          onClick={() => {
                            updateLibraryItem(book.id, { favorite: !book.favorite });
                            showToast(book.favorite ? 'Removed from Favorites' : 'Added to Favorites');
                          }}
                          title={book.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                          aria-label={book.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                        >
                          <Heart size={14} fill={book.favorite ? '#B52C69' : 'none'} color={book.favorite ? '#B52C69' : 'var(--text-muted)'} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Warm Brown Wooden Bookshelf with 3D Book Spines (mirrors img5.jpeg!) */}
          <section className="wooden-shelf-cabinet" aria-label="Wooden 3D bookshelf">
            <BookShelf
              label="Currently reading"
              books={readingBooks}
              onSelect={(b) => setModalState({ open: true, kind: 'book', editing: b })}
            />
            <BookShelf
              label="Next to read"
              books={nextBooks}
              onSelect={(b) => setModalState({ open: true, kind: 'book', editing: b })}
            />
            <BookShelf
              label="Finished"
              books={finishedBooks}
              onSelect={(b) => setModalState({ open: true, kind: 'book', editing: b })}
            />
          </section>
        </>
      )}

      {/* FILMS VIEW */}
      {tab === 'films' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ fontSize: 28 }}>Films</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalState({ open: true, kind: 'film', editing: null })}>
              <Plus size={14} /> Add film
            </button>
          </div>
          {films.length === 0 ? (
            <div className="card empty-state" style={{ padding: 28 }}>
              <div className="empty-state-icon"><Film size={22} /></div>
              <div className="empty-state-title">No films saved yet</div>
              <p style={{ fontSize: 13.5 }}>Track films you want to watch, favorites, and quiet notes.</p>
            </div>
          ) : (
            <div className="habit-list-grid">
              {films.map((film) => (
                <article key={film.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ fontSize: 21 }}>{film.title}</h3>
                      {film.creator && <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{film.creator}</p>}
                    </div>
                    <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => setModalState({ open: true, kind: 'film', editing: film })} aria-label={`Edit ${film.title}`}>
                      <Pencil size={13} />
                    </button>
                  </div>
                  {film.rating > 0 && (
                    <div style={{ display: 'flex', gap: 2 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} size={13} fill={n <= film.rating ? 'var(--gold)' : 'none'} color={n <= film.rating ? 'var(--gold)' : 'var(--border-strong)'} />
                      ))}
                    </div>
                  )}
                  {film.notes && <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{film.notes}</p>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <span className={`chip ${film.status === 'finished' ? 'chip-green' : film.status === 'reading' ? 'chip-blush' : ''}`}>
                      {film.status === 'finished' ? 'Watched' : film.status === 'reading' ? 'Watching' : 'Watchlist'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateLibraryItem(film.id, { status: film.status === 'finished' ? 'next' : 'finished', finishedDate: film.status === 'finished' ? null : todayKey })}
                    >
                      {film.status === 'finished' ? 'Rewatch' : <><Check size={13} /> Mark watched</>}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PODCASTS VIEW */}
      {tab === 'podcasts' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ fontSize: 28 }}>Podcasts</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalState({ open: true, kind: 'podcast', editing: null })}>
              <Plus size={14} /> Add podcast
            </button>
          </div>
          {podcasts.length === 0 ? (
            <div className="card empty-state" style={{ padding: 28 }}>
              <div className="empty-state-icon"><Headphones size={22} /></div>
              <div className="empty-state-title">No podcasts yet</div>
              <p style={{ fontSize: 13.5 }}>Save shows and keep track of episodes listened.</p>
            </div>
          ) : (
            <div className="habit-list-grid">
              {podcasts.map((pod) => {
                const tot = Number(pod.totalCount) || 0;
                const cur = Number(pod.currentCount) || 0;
                const pct = tot > 0 ? Math.min(100, Math.round((cur / tot) * 100)) : 0;
                return (
                  <article key={pod.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: 21 }}>{pod.title}</h3>
                        {pod.creator && <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{pod.creator}</p>}
                      </div>
                      <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => setModalState({ open: true, kind: 'podcast', editing: pod })} aria-label={`Edit ${pod.title}`}>
                        <Pencil size={13} />
                      </button>
                    </div>
                    <div className="tabular" style={{ fontSize: 13, color: 'var(--deep-wine)' }}>
                      {cur} of {tot || '—'} episodes
                    </div>
                    <div className="progress-track">
                      <div className={`progress-fill ${pod.status === 'finished' ? 'gold' : ''}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn-icon" style={{ width: 30, height: 30, border: '1px solid var(--border)' }} onClick={() => logLibraryProgress(pod.id, Math.max(0, cur - 1))} disabled={cur <= 0} aria-label="Remove episode">
                          <Minus size={13} />
                        </button>
                        <button type="button" className="btn-icon" style={{ width: 30, height: 30, border: '1px solid var(--border)' }} onClick={() => logLibraryProgress(pod.id, cur + 1)} aria-label="Add episode">
                          <Plus size={13} />
                        </button>
                      </div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setModalState({ open: true, kind: 'podcast', editing: pod })}>
                        Edit
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* YOUTUBE PLAYLISTS SECTION (always visible inside YouTube tab!) */}
      {tab === 'playlists' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 28 }}>YouTube playlists</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Paste a YouTube playlist or video link, name it, and track progress manually.</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalState({ open: true, kind: 'playlist', editing: null })}>
              <Plus size={14} /> Add playlist
            </button>
          </div>

          {playlists.length === 0 ? (
            <div className="card empty-state" style={{ padding: 28 }}>
              <div className="empty-state-icon"><PlaySquare size={22} /></div>
              <div className="empty-state-title">No YouTube playlists saved</div>
              <p style={{ fontSize: 13.5 }}>Save study series, talks, or tutorials and check off videos as you watch.</p>
            </div>
          ) : (
            <div className="yt-lib-grid">
              {playlists.map((pl) => (
                <YouTubeLibraryCard
                  key={pl.id}
                  item={pl}
                  isOnline={isOnline}
                  onPlay={(id) => setPlayingId(id)}
                  onProgress={logLibraryProgress}
                  onUpdate={updateLibraryItem}
                  onEdit={(it) => setModalState({ open: true, kind: 'playlist', editing: it })}
                  onDelete={deleteLibraryItem}
                  onNotify={showToast}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* LOCAL PDFs TAB (IndexedDB — stays on this device only) */}
      {tab === 'pdfs' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 28 }}>PDF notebooks</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <HardDrive size={14} color="var(--burgundy)" />
                <strong>Stored on this device only (IndexedDB)</strong> — never uploaded to the cloud.
              </p>
            </div>

            <div>
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: 'none' }}
                onChange={handlePdfImport}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={importingPdf}
                onClick={() => pdfInputRef.current?.click()}
              >
                <Upload size={14} />
                {importingPdf ? 'Importing...' : 'Import PDF'}
              </button>
            </div>
          </div>

          {filteredPdfs.length === 0 ? (
            <div className="card empty-state" style={{ padding: 30 }}>
              <div className="empty-state-icon"><FileText size={22} /></div>
              <div className="empty-state-title">
                {localPdfs.length === 0 ? 'No PDFs saved on this device' : 'No matching PDFs'}
              </div>
              <p style={{ fontSize: 13.5, maxWidth: 420 }}>
                {localPdfs.length === 0
                  ? 'Import notebooks or guides as PDFs (up to 50 MB each). They remain privately in this browser’s IndexedDB storage.'
                  : 'Try clearing your search to view all saved PDFs.'}
              </p>
              {localPdfs.length === 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 6 }}
                  disabled={importingPdf}
                  onClick={() => pdfInputRef.current?.click()}
                >
                  <Upload size={14} /> Import PDF
                </button>
              )}
            </div>
          ) : (
            <div className="lib-pdf-grid">
              {filteredPdfs.map((pdf) => (
                <article key={pdf.id} className="card lib-pdf-card">
                  <div className="lib-pdf-card-top">
                    <span className="lib-pdf-icon" aria-hidden="true">
                      <FileText size={20} />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 className="lib-pdf-title" title={pdf.name}>{pdf.name}</h3>
                      <p className="lib-pdf-meta tabular">
                        {formatFileSize(pdf.size)} · On this device only
                      </p>
                    </div>
                  </div>

                  <div className="lib-pdf-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => handleOpenPdf(pdf)}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn-icon notes-delete-btn"
                      style={{ width: 34, height: 34 }}
                      onClick={() => setDeletePdfTarget(pdf)}
                      aria-label={`Delete ${pdf.name}`}
                      title="Delete PDF"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <LibraryModal
        open={modalState.open}
        initialKind={modalState.kind}
        editing={modalState.editing}
        onSave={handleSaveModal}
        onDelete={deleteLibraryItem}
        onClose={() => setModalState((prev) => ({ ...prev, open: false, editing: null }))}
      />

      <YouTubePlayerModal
        item={playingItem}
        isOnline={isOnline}
        onProgress={logLibraryProgress}
        onClose={() => setPlayingId(null)}
      />

      {/* Local PDF Viewer Modal */}
      <AnimatePresence>
        {pdfViewer && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              URL.revokeObjectURL(pdfViewer.url);
              setPdfViewer(null);
            }}
          >
            <motion.div
              className="modal-card pdf-viewer-modal"
              role="dialog"
              aria-modal="true"
              aria-label={pdfViewer.meta.name}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header" style={{ marginBottom: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="eyebrow">Local device PDF (IndexedDB)</div>
                  <h2 style={{ fontSize: 22, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pdfViewer.meta.name}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <a
                    href={pdfViewer.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} /> Open tab
                  </a>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      URL.revokeObjectURL(pdfViewer.url);
                      setPdfViewer(null);
                    }}
                    aria-label="Close PDF viewer"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
              <iframe
                title={pdfViewer.meta.name}
                src={pdfViewer.url}
                style={{ width: '100%', height: '68vh', border: '1px solid var(--border)', borderRadius: 14, background: '#FAF6F7' }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={Boolean(deletePdfTarget)}
        title="Delete local PDF?"
        message={`This removes "${deletePdfTarget?.name || ''}" from this device's IndexedDB storage.`}
        confirmLabel="Delete PDF"
        tone="danger"
        onConfirm={handleConfirmDeletePdf}
        onCancel={() => setDeletePdfTarget(null)}
      />
    </motion.div>
  );
}
