import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckSquare,
  Heart,
  LayoutGrid,
  NotebookPen,
  Search,
  X,
} from 'lucide-react';
import { BookCover } from '../components/BookCover';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { getCategory } from '../utils/categories';
import { formatShortDate } from '../utils/dateUtils';
import { collectFavorites, filterFavorites } from '../utils/favoritesUtils';
import { stripHtmlToText } from '../utils/notesUtils';
import { PLANNER_MONTHS } from '../utils/yearlyCatalog';

export function FavoritesPage({ onNavigate, onEditItem }) {
  const {
    tasks,
    notes,
    plannerPages,
    libraryItems,
    todayKey,
    toggleTaskComplete,
    updateTask,
    updateNote,
    savePlannerPage,
    updateLibraryItem,
  } = usePlanner();
  const { showToast } = useToast();

  const [tab, setTab] = useState('all'); // 'all' | 'tasks' | 'notes' | 'pages' | 'books'
  const [searchQuery, setSearchQuery] = useState('');

  const collected = useMemo(
    () => collectFavorites({ tasks, notes, plannerPages, libraryItems }),
    [tasks, notes, plannerPages, libraryItems]
  );

  const filtered = useMemo(
    () => filterFavorites(collected, { tab, query: searchQuery }),
    [collected, tab, searchQuery]
  );

  const tabs = [
    { id: 'all', label: `All (${collected.totalCount})` },
    { id: 'tasks', label: `Tasks (${collected.tasks.length})` },
    { id: 'notes', label: `Notes (${collected.notes.length})` },
    { id: 'pages', label: `Planner pages (${collected.plannerPages.length})` },
    { id: 'books', label: `Books (${collected.books.length})` },
  ];

  return (
    <motion.div
      className="page-stack"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Header */}
      <section className="page-header-row">
        <div>
          <div className="eyebrow">Curated collection</div>
          <h1 className="page-title">Favorites</h1>
          <p className="page-subtitle">
            {collected.totalCount === 0
              ? 'Tap the heart on any task, note, planner page, or book to keep it close here.'
              : `${collected.totalCount} saved across tasks, notes, planner pages, and books.`}
          </p>
        </div>

        <div className="notes-search-wrap" style={{ width: 'min(280px, 100%)' }}>
          <Search size={15} className="notes-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="notes-search-input"
            placeholder="Search favorites..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search favorites"
          />
          {searchQuery && (
            <button
              type="button"
              className="notes-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      {/* Filter Tabs */}
      <section className="goals-filter-pills" role="tablist" aria-label="Favorite categories">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`goals-filter-pill ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </section>

      {/* Empty States */}
      {collected.totalCount === 0 ? (
        <section className="card goals-empty-card">
          <div className="notes-empty-icon-circle">
            <Heart size={26} strokeWidth={1.6} />
          </div>
          <h2 className="section-heading" style={{ marginTop: 6 }}>Nothing favorited yet</h2>
          <p className="page-subtitle" style={{ maxWidth: 440, textAlign: 'center' }}>
            Bookmark what matters most — tap the heart icon inside Daily Planner, Notes, Yearly Planner, or Library to collect items here.
          </p>
          <div className="goals-empty-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('daily')}>
              <CheckSquare size={14} /> Daily Planner
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('notes')}>
              <NotebookPen size={14} /> Notes
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('yearly')}>
              <LayoutGrid size={14} /> Yearly Planner
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('library')}>
              <BookOpen size={14} /> Library
            </button>
          </div>
        </section>
      ) : filtered.visibleCount === 0 ? (
        <section className="card goals-empty-card">
          <h2 className="section-heading">No matching favorites</h2>
          <p className="page-subtitle">Try clearing your search or choosing another tab.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setTab('all');
              setSearchQuery('');
            }}
          >
            Show all favorites
          </button>
        </section>
      ) : (
        <div className="fav-sections-stack">
          {/* TASKS */}
          {filtered.tasks.length > 0 && (
            <section className="card fav-section-card" aria-label="Favorite tasks">
              <div className="fav-section-head">
                <div className="fav-section-title-row">
                  <CheckSquare size={17} color="var(--burgundy)" />
                  <h2 className="section-heading" style={{ fontSize: 23 }}>Tasks</h2>
                  <span className="fav-count-badge tabular">{filtered.tasks.length}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('daily')}>
                  Open Planner <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="fav-items-list">
                {filtered.tasks.map((t) => {
                  const cat = getCategory(t.category);
                  return (
                    <div key={t.id} className="fav-task-row">
                      <button
                        type="button"
                        className={`check-circle ${t.completed ? 'checked' : ''}`}
                        onClick={() => toggleTaskComplete(t.id, t.date || todayKey)}
                        aria-label={t.completed ? `Undo ${t.title}` : `Complete ${t.title}`}
                      >
                        {t.completed && <Check size={13} strokeWidth={2.5} />}
                      </button>

                      <button
                        type="button"
                        className={`task-row-title ${t.completed ? 'done' : ''}`}
                        style={{ flex: 1, textAlign: 'left', fontWeight: 500 }}
                        onClick={() => onEditItem({ kind: 'task', item: t })}
                      >
                        {t.title}
                      </button>

                      <span className="chip" style={{ height: 22, padding: '0 8px', fontSize: 11, background: cat.bg, color: cat.ink, borderColor: cat.border }}>
                        {cat.label}
                      </span>
                      {t.dueDate && (
                        <span className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {formatShortDate(t.dueDate)}
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => {
                          updateTask(t.id, { favorite: false });
                          showToast('Removed from Favorites');
                        }}
                        aria-label={`Remove ${t.title} from Favorites`}
                      >
                        <Heart size={14} fill="#B52C69" color="#B52C69" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* NOTES */}
          {filtered.notes.length > 0 && (
            <section className="card fav-section-card" aria-label="Favorite notes">
              <div className="fav-section-head">
                <div className="fav-section-title-row">
                  <NotebookPen size={17} color="var(--burgundy)" />
                  <h2 className="section-heading" style={{ fontSize: 23 }}>Notes</h2>
                  <span className="fav-count-badge tabular">{filtered.notes.length}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('notes')}>
                  Open Notes <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="fav-cards-grid">
                {filtered.notes.map((n) => {
                  const preview = stripHtmlToText(n.contentHtml || '').slice(0, 120);
                  return (
                    <article key={n.id} className="fav-mini-card">
                      <div className="fav-mini-top">
                        <span className="notes-item-folder">{n.folder || 'General'}</span>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 26, height: 26 }}
                          onClick={() => {
                            updateNote(n.id, { favorite: false });
                            showToast('Removed from Favorites');
                          }}
                          aria-label={`Remove ${n.title} from Favorites`}
                        >
                          <Heart size={14} fill="#B52C69" color="#B52C69" />
                        </button>
                      </div>
                      <h3 className="fav-mini-title">{n.title || 'Untitled note'}</h3>
                      <p className="fav-mini-copy">{preview || 'Empty note…'}</p>
                      <button
                        type="button"
                        className="fav-open-link"
                        onClick={() => onNavigate('notes')}
                      >
                        Open note <ArrowUpRight size={13} />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* PLANNER PAGES */}
          {filtered.plannerPages.length > 0 && (
            <section className="card fav-section-card" aria-label="Favorite planner pages">
              <div className="fav-section-head">
                <div className="fav-section-title-row">
                  <LayoutGrid size={17} color="var(--burgundy)" />
                  <h2 className="section-heading" style={{ fontSize: 23 }}>Planner pages</h2>
                  <span className="fav-count-badge tabular">{filtered.plannerPages.length}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('yearly')}>
                  Open Yearly Planner <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="fav-cards-grid">
                {filtered.plannerPages.map((p) => {
                  const scopeLabel =
                    p.monthIndex !== null && p.monthIndex !== undefined
                      ? `${PLANNER_MONTHS[p.monthIndex]?.full || ''} ${p.year || ''}`.trim()
                      : p.year
                      ? `${p.year} · Full year`
                      : 'Planner page';
                  return (
                    <article key={p.storageKey} className="fav-mini-card">
                      <div className="fav-mini-top">
                        <span className="notes-item-folder">{scopeLabel}</span>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 26, height: 26 }}
                          onClick={() => {
                            savePlannerPage(p.storageKey, { ...p, favorite: false });
                            showToast('Removed from Favorites');
                          }}
                          aria-label={`Remove ${p.title} from Favorites`}
                        >
                          <Heart size={14} fill="#B52C69" color="#B52C69" />
                        </button>
                      </div>
                      <h3 className="fav-mini-title">{p.title}</h3>
                      {p.body ? (
                        <p className="fav-mini-copy">{String(p.body).slice(0, 110)}</p>
                      ) : (
                        <p className="fav-mini-copy" style={{ fontStyle: 'italic' }}>Planner template · {p.category || 'yearly'}</p>
                      )}
                      <button
                        type="button"
                        className="fav-open-link"
                        onClick={() => onNavigate('yearly')}
                      >
                        Open in Yearly Planner <ArrowUpRight size={13} />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* BOOKS */}
          {filtered.books.length > 0 && (
            <section className="card fav-section-card" aria-label="Favorite books">
              <div className="fav-section-head">
                <div className="fav-section-title-row">
                  <BookOpen size={17} color="var(--burgundy)" />
                  <h2 className="section-heading" style={{ fontSize: 23 }}>Books</h2>
                  <span className="fav-count-badge tabular">{filtered.books.length}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('library')}>
                  Open Library <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="lib-book-grid">
                {filtered.books.map((book) => {
                  const total = Math.max(0, Number(book.totalCount) || 0);
                  const cur = Math.max(0, Number(book.currentCount) || 0);
                  const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : book.status === 'finished' ? 100 : 0;
                  return (
                    <article key={book.id} className="fav-book-card">
                      <BookCover title={book.title} creator={book.creator} themeId={book.coverTheme} size="sm" />
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                          <div style={{ minWidth: 0 }}>
                            <h3 className="fav-mini-title">{book.title}</h3>
                            {book.creator && (
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{book.creator}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 26, height: 26 }}
                            onClick={() => {
                              updateLibraryItem(book.id, { favorite: false });
                              showToast('Removed from Favorites');
                            }}
                            aria-label={`Remove ${book.title} from Favorites`}
                          >
                            <Heart size={14} fill="#B52C69" color="#B52C69" />
                          </button>
                        </div>

                        <div className="progress-track" style={{ height: 6 }}>
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--text-muted)' }}>
                          <span className="tabular">{cur} / {total || '—'} pages</span>
                          <button type="button" className="fav-open-link" onClick={() => onNavigate('library')}>
                            Library <ArrowUpRight size={12} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </motion.div>
  );
}
