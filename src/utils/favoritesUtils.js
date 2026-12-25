// Favorites aggregator across tasks, notes, planner pages, and books (browser + Node safe)
import { stripHtmlToText } from './notesUtils.js';

export function collectFavorites({
  tasks = [],
  notes = [],
  plannerPages = {},
  libraryItems = [],
} = {}) {
  const favTasks = tasks.filter((t) => t && t.favorite === true);
  const favNotes = notes.filter((n) => n && n.favorite === true);
  const favPlannerPages = Object.entries(plannerPages || {})
    .filter(([, p]) => p && p.favorite === true)
    .map(([storageKey, p]) => ({
      ...p,
      storageKey,
      title: p.title || 'Untitled page',
    }))
    .sort((a, b) => String(a.title).localeCompare(String(b.title)));
  const favBooks = libraryItems.filter(
    (item) => item && item.kind === 'book' && item.favorite === true
  );

  return {
    tasks: favTasks,
    notes: favNotes,
    plannerPages: favPlannerPages,
    books: favBooks,
    totalCount:
      favTasks.length +
      favNotes.length +
      favPlannerPages.length +
      favBooks.length,
  };
}

export function filterFavorites(collected, { tab = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const match = (text) => !q || String(text || '').toLowerCase().includes(q);

  const tasks =
    tab === 'all' || tab === 'tasks'
      ? collected.tasks.filter((t) => match(`${t.title} ${t.notes || ''} ${t.category || ''}`))
      : [];

  const notes =
    tab === 'all' || tab === 'notes'
      ? collected.notes.filter((n) =>
          match(`${n.title} ${n.folder || ''} ${stripHtmlToText(n.contentHtml || '')}`)
        )
      : [];

  const plannerPages =
    tab === 'all' || tab === 'pages'
      ? collected.plannerPages.filter((p) =>
          match(`${p.title} ${p.category || ''} ${p.body || ''}`)
        )
      : [];

  const books =
    tab === 'all' || tab === 'books'
      ? collected.books.filter((b) =>
          match(`${b.title} ${b.creator || ''} ${b.notes || ''}`)
        )
      : [];

  return {
    tasks,
    notes,
    plannerPages,
    books,
    visibleCount: tasks.length + notes.length + plannerPages.length + books.length,
  };
}
