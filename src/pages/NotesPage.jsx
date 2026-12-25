import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bold,
  Check,
  Code2,
  FolderPlus,
  Heading2,
  Heart,
  Italic,
  Link2,
  List,
  ListOrdered,
  NotebookPen,
  Pilcrow,
  Pin,
  PinOff,
  Plus,
  Quote,
  RemoveFormatting,
  Search,
  Strikethrough,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import {
  countWordsAndChars,
  extractFolders,
  filterNotes,
  sanitizeFolderName,
  sanitizeRichHtml,
  sanitizeSafeUrl,
  sortNotesPinnedFirst,
  stripHtmlToText,
} from '../utils/notesUtils';

function formatNoteTimestamp(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return `Today · ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function formatSavedTime(date) {
  if (!date) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function NotesPage() {
  const { notes, addNote, updateNote, toggleNotePin, deleteNote } = usePlanner();
  const { showToast } = useToast();

  const sortedAll = useMemo(() => sortNotesPinnedFirst(notes), [notes]);

  const [scope, setScope] = useState('all'); // 'all' | 'pinned' | 'folder'
  const [activeFolder, setActiveFolder] = useState('General');
  const [extraFolders, setExtraFolders] = useState([]);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeNoteId, setActiveNoteId] = useState(() => sortedAll[0]?.id || null);
  const [mobileEditing, setMobileEditing] = useState(false);

  // Editor controlled metadata + ref-backed contentEditable
  const [titleDraft, setTitleDraft] = useState('');
  const [folderDraft, setFolderDraft] = useState('General');
  const [counts, setCounts] = useState({ words: 0, chars: 0 });
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const [lastSavedAt, setLastSavedAt] = useState(null);

  // Inline link insertion popover (no browser prompt())
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);
  const saveTimerRef = useRef(null);
  const dirtyRef = useRef(false);
  const loadedNoteIdRef = useRef(null);
  const lastWrittenHtmlRef = useRef('');
  const activeNoteIdRef = useRef(activeNoteId);
  const draftMetaRef = useRef({ title: '', folder: 'General' });

  activeNoteIdRef.current = activeNoteId;
  draftMetaRef.current = { title: titleDraft, folder: folderDraft };

  const folders = useMemo(
    () => extractFolders(notes, extraFolders),
    [notes, extraFolders]
  );

  const visibleNotes = useMemo(
    () => filterNotes(notes, { scope, folder: activeFolder, query: searchQuery }),
    [notes, scope, activeFolder, searchQuery]
  );

  const folderCounts = useMemo(() => {
    const map = {};
    for (const n of notes) {
      const key = sanitizeFolderName(n.folder || 'General').toLowerCase();
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [notes]);

  const pinnedCount = useMemo(
    () => notes.filter((n) => n.pinned).length,
    [notes]
  );

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  // Commit any pending unsaved changes for the currently loaded note
  const flushSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const id = loadedNoteIdRef.current;
    if (!id || !dirtyRef.current) return;

    const rawHtml = editorRef.current ? editorRef.current.innerHTML : lastWrittenHtmlRef.current;
    const cleanHtml = sanitizeRichHtml(rawHtml);
    const cleanTitle = draftMetaRef.current.title.trim().slice(0, 200) || 'Untitled note';
    const cleanFolder = sanitizeFolderName(draftMetaRef.current.folder);

    dirtyRef.current = false;
    lastWrittenHtmlRef.current = cleanHtml;
    setCounts(countWordsAndChars(cleanHtml));

    const updated = updateNote(id, {
      title: cleanTitle,
      contentHtml: cleanHtml,
      folder: cleanFolder,
    });
    if (updated) {
      setSaveState('saved');
      setLastSavedAt(new Date());
    }
  }, [updateNote]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      flushSave();
    }, 450);
  }, [flushSave]);

  // Flush on unmount
  useEffect(() => () => {
    flushSave();
  }, [flushSave]);

  // Keep activeNoteId valid when notes load or get deleted
  useEffect(() => {
    if (activeNoteId && notes.some((n) => n.id === activeNoteId)) return;
    if (visibleNotes[0]) {
      setActiveNoteId(visibleNotes[0].id);
    } else if (sortedAll[0]) {
      setActiveNoteId(sortedAll[0].id);
    } else {
      setActiveNoteId(null);
      loadedNoteIdRef.current = null;
    }
  }, [activeNoteId, notes, visibleNotes, sortedAll]);

  // Sync editor DOM when switching active note or receiving non-local updates while clean
  useEffect(() => {
    if (!activeNote) {
      loadedNoteIdRef.current = null;
      setTitleDraft('');
      setFolderDraft(scope === 'folder' ? activeFolder : 'General');
      setCounts({ words: 0, chars: 0 });
      setSaveState('idle');
      if (editorRef.current) editorRef.current.innerHTML = '';
      return;
    }

    const switching = loadedNoteIdRef.current !== activeNote.id;
    const safeHtml = sanitizeRichHtml(activeNote.contentHtml || '');

    if (switching || (!dirtyRef.current && safeHtml !== lastWrittenHtmlRef.current)) {
      loadedNoteIdRef.current = activeNote.id;
      dirtyRef.current = false;
      lastWrittenHtmlRef.current = safeHtml;
      setTitleDraft(activeNote.title === 'Untitled note' && !stripHtmlToText(safeHtml) ? '' : activeNote.title);
      setFolderDraft(sanitizeFolderName(activeNote.folder || 'General'));
      setCounts(countWordsAndChars(safeHtml));
      setSaveState('idle');
      setLinkOpen(false);
      setLinkError('');
      if (editorRef.current && editorRef.current.innerHTML !== safeHtml) {
        editorRef.current.innerHTML = safeHtml;
      }
    }
  }, [activeNote, scope, activeFolder]);

  // Ctrl/Cmd+S manual flush
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (activeNoteIdRef.current) {
          e.preventDefault();
          flushSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushSave]);

  const handleSelectNote = (id) => {
    if (id !== activeNoteId) {
      flushSave();
      setActiveNoteId(id);
    }
    setMobileEditing(true);
  };

  const handleNewNote = () => {
    flushSave();
    const targetFolder = scope === 'folder' ? activeFolder : 'General';
    const created = addNote({
      title: 'Untitled note',
      contentHtml: '',
      folder: targetFolder,
      pinned: scope === 'pinned',
    });
    setActiveNoteId(created.id);
    setMobileEditing(true);
    requestAnimationFrame(() => {
      const titleInput = document.getElementById('note-title-input');
      titleInput?.focus();
    });
  };

  const handleDeleteActive = () => {
    if (!activeNote) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    dirtyRef.current = false;
    const idToDelete = activeNote.id;
    loadedNoteIdRef.current = null;
    deleteNote(idToDelete);
    setMobileEditing(false);
  };

  const handleTogglePin = (note) => {
    if (!note) return;
    if (note.id === loadedNoteIdRef.current) {
      flushSave();
    }
    toggleNotePin(note.id);
    showToast(note.pinned ? 'Note unpinned' : 'Note pinned to top');
  };

  const handleCreateFolder = (e) => {
    e.preventDefault();
    const clean = sanitizeFolderName(newFolderInput);
    if (!newFolderInput.trim()) return;
    setExtraFolders((prev) =>
      prev.some((f) => f.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
    setScope('folder');
    setActiveFolder(clean);
    setNewFolderInput('');
    setCreatingFolder(false);
    showToast(`Folder "${clean}" ready`);
  };

  const handleTitleChange = (e) => {
    const val = e.target.value;
    setTitleDraft(val);
    draftMetaRef.current.title = val;
    scheduleSave();
  };

  const handleFolderChange = (e) => {
    const val = sanitizeFolderName(e.target.value);
    setFolderDraft(val);
    draftMetaRef.current.folder = val;
    scheduleSave();
    // Flush folder move immediately so sidebar badge updates right away
    setTimeout(() => flushSave(), 0);
  };

  const handleEditorInput = () => {
    if (!editorRef.current) return;
    const liveHtml = editorRef.current.innerHTML;
    setCounts(countWordsAndChars(liveHtml));
    scheduleSave();
  };

  const handleEditorPaste = (e) => {
    e.preventDefault();
    const htmlData = e.clipboardData?.getData('text/html') || '';
    const textData = e.clipboardData?.getData('text/plain') || '';

    if (htmlData) {
      const sanitized = sanitizeRichHtml(htmlData);
      if (sanitized) {
        document.execCommand('insertHTML', false, sanitized);
        handleEditorInput();
        return;
      }
    }
    if (textData) {
      document.execCommand('insertText', false, textData);
      handleEditorInput();
    }
  };

  const runFormat = (cmd, value = null) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(cmd, false, value);
    handleEditorInput();
  };

  const openLinkPopover = () => {
    const sel = window.getSelection?.();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setLinkUrl('');
    setLinkError('');
    setLinkOpen((o) => !o);
  };

  const handleInsertLink = (e) => {
    e.preventDefault();
    const safeUrl = sanitizeSafeUrl(linkUrl);
    if (!safeUrl) {
      setLinkError('Enter a valid http:// or https:// link.');
      return;
    }
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const sel = window.getSelection?.();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }

    const selectedText = sel ? sel.toString().trim() : '';
    const label = selectedText || safeUrl;
    const escapedLabel = label
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const anchorHtml = sanitizeRichHtml(`<a href="${safeUrl}">${escapedLabel}</a>`);
    document.execCommand('insertHTML', false, anchorHtml);
    setLinkOpen(false);
    setLinkUrl('');
    setLinkError('');
    savedRangeRef.current = null;
    handleEditorInput();
  };

  return (
    <motion.div
      className="page-stack"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Editorial Header */}
      <section className="page-header-row">
        <div>
          <div className="eyebrow">Writing studio</div>
          <h1 className="page-title">Notes</h1>
          <p className="page-subtitle">
            {notes.length === 0
              ? 'Sanitized rich-text notes with folders, pins, search, and automatic saving.'
              : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${pinnedCount} pinned`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleNewNote}>
          <Plus size={17} />
          New note
        </button>
      </section>

      {/* Split Workspace */}
      <section
        className={`card notes-workspace ${mobileEditing ? 'mobile-editing' : ''}`}
        aria-label="Notes workspace"
      >
        {/* LEFT PANE: Search, Folders, Notes List */}
        <aside className="notes-sidebar-pane">
          {/* Search */}
          <div className="notes-search-wrap">
            <Search size={15} className="notes-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="notes-search-input"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search notes"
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

          {/* Folder Filter Pills */}
          <div className="notes-folder-bar" aria-label="Note folders">
            <button
              type="button"
              className={`notes-folder-pill ${scope === 'all' ? 'active' : ''}`}
              onClick={() => setScope('all')}
            >
              All <span>{notes.length}</span>
            </button>
            <button
              type="button"
              className={`notes-folder-pill ${scope === 'pinned' ? 'active' : ''}`}
              onClick={() => setScope('pinned')}
            >
              <Pin size={11} />
              Pinned <span>{pinnedCount}</span>
            </button>
            {folders.map((folderName) => {
              const count = folderCounts[folderName.toLowerCase()] || 0;
              const isSelected = scope === 'folder' && activeFolder.toLowerCase() === folderName.toLowerCase();
              return (
                <button
                  key={folderName}
                  type="button"
                  className={`notes-folder-pill ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    setScope('folder');
                    setActiveFolder(folderName);
                  }}
                >
                  {folderName} <span>{count}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="notes-folder-pill notes-folder-add"
              onClick={() => setCreatingFolder((v) => !v)}
              aria-label="Create folder"
            >
              <FolderPlus size={12} />
              Folder
            </button>
          </div>

          {creatingFolder && (
            <form className="notes-new-folder-form" onSubmit={handleCreateFolder}>
              <input
                type="text"
                className="input"
                style={{ height: 34, fontSize: 13 }}
                placeholder="New folder name..."
                maxLength={36}
                value={newFolderInput}
                onChange={(e) => setNewFolderInput(e.target.value)}
                autoFocus
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ height: 34 }}>
                Add
              </button>
            </form>
          )}

          {/* Notes List */}
          <div className="notes-list" role="list">
            {visibleNotes.length === 0 ? (
              <div className="notes-list-empty">
                <NotebookPen size={26} strokeWidth={1.5} style={{ color: 'var(--blossom-dark)' }} />
                {searchQuery ? (
                  <>
                    <div className="notes-empty-title">No matching notes</div>
                    <p className="notes-empty-copy">Try another keyword or clear your search.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchQuery('')}>
                      Clear search
                    </button>
                  </>
                ) : (
                  <>
                    <div className="notes-empty-title">
                      {scope === 'pinned'
                        ? 'No pinned notes yet'
                        : scope === 'folder'
                        ? `Nothing in ${activeFolder}`
                        : 'Your notebook is empty'}
                    </div>
                    <p className="notes-empty-copy">
                      Capture thoughts, meeting notes, or ideas with clean rich formatting.
                    </p>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleNewNote}>
                      <Plus size={14} />
                      Write a note
                    </button>
                  </>
                )}
              </div>
            ) : (
              visibleNotes.map((note) => {
                const isActive = note.id === activeNoteId;
                const snippet = stripHtmlToText(note.contentHtml || '').slice(0, 110);
                return (
                  <div
                    key={note.id}
                    role="listitem"
                    className={`notes-list-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectNote(note.id)}
                  >
                    <div className="notes-item-top">
                      <div className="notes-item-title">{note.title || 'Untitled note'}</div>
                      <button
                        type="button"
                        className={`notes-item-pin ${note.pinned ? 'pinned' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePin(note);
                        }}
                        aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                        title={note.pinned ? 'Unpin note' : 'Pin note'}
                      >
                        <Pin size={13} />
                      </button>
                    </div>
                    {snippet ? (
                      <p className="notes-item-preview">{snippet}</p>
                    ) : (
                      <p className="notes-item-preview muted">Empty note…</p>
                    )}
                    <div className="notes-item-meta">
                      <span className="notes-item-folder">{note.folder || 'General'}</span>
                      <span>{formatNoteTimestamp(note.updatedAt)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Rich-Text Editor */}
        <div className="notes-editor-pane">
          {!activeNote ? (
            <div className="notes-editor-empty">
              <div className="notes-empty-icon-circle">
                <NotebookPen size={28} strokeWidth={1.6} />
              </div>
              <h2 className="section-heading" style={{ marginTop: 6 }}>Start writing</h2>
              <p className="page-subtitle" style={{ maxWidth: 340, textAlign: 'center' }}>
                Create a note to capture ideas, lists, quotes, and links. Everything is sanitized and autosaved.
              </p>
              <button type="button" className="btn btn-primary" onClick={handleNewNote}>
                <Plus size={16} />
                New note
              </button>
            </div>
          ) : (
            <>
              {/* Editor Top Bar */}
              <div className="notes-editor-top">
                <div className="notes-editor-top-left">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm notes-mobile-back"
                    onClick={() => {
                      flushSave();
                      setMobileEditing(false);
                    }}
                  >
                    <ArrowLeft size={15} />
                    All notes
                  </button>

                  <select
                    className="notes-folder-select"
                    value={folderDraft}
                    onChange={handleFolderChange}
                    aria-label="Note folder"
                  >
                    {folders.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div className="notes-editor-top-right">
                  <span
                    className={`notes-save-badge ${saveState}`}
                    aria-live="polite"
                  >
                    {saveState === 'saving' && 'Saving…'}
                    {saveState === 'saved' && (
                      <>
                        <Check size={12} />
                        Saved {formatSavedTime(lastSavedAt)}
                      </>
                    )}
                    {saveState === 'idle' && formatNoteTimestamp(activeNote.updatedAt)}
                  </span>

                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 32, height: 32 }}
                    onClick={() => {
                      flushSave();
                      updateNote(activeNote.id, { favorite: !activeNote.favorite });
                      showToast(activeNote.favorite ? 'Removed from Favorites' : 'Added to Favorites');
                    }}
                    title={activeNote.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                    aria-label={activeNote.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  >
                    <Heart size={15} fill={activeNote.favorite ? '#B52C69' : 'none'} color={activeNote.favorite ? '#B52C69' : 'var(--text-secondary)'} />
                  </button>

                  <button
                    type="button"
                    className={`btn btn-ghost btn-sm ${activeNote.pinned ? 'notes-pin-active' : ''}`}
                    onClick={() => handleTogglePin(activeNote)}
                    aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                  >
                    {activeNote.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                    <span className="notes-action-label">{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn-icon notes-delete-btn"
                    onClick={handleDeleteActive}
                    aria-label="Delete note"
                    title="Delete note"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Title Input */}
              <input
                id="note-title-input"
                type="text"
                className="notes-title-input"
                placeholder="Untitled note"
                maxLength={200}
                value={titleDraft}
                onChange={handleTitleChange}
                aria-label="Note title"
              />

              {/* Rich-Text Toolbar */}
              <div className="notes-toolbar" role="toolbar" aria-label="Text formatting">
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('bold')} title="Bold" aria-label="Bold">
                  <Bold size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('italic')} title="Italic" aria-label="Italic">
                  <Italic size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('underline')} title="Underline" aria-label="Underline">
                  <Underline size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('strikeThrough')} title="Strikethrough" aria-label="Strikethrough">
                  <Strikethrough size={15} />
                </button>

                <span className="notes-tool-sep" aria-hidden="true" />

                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('formatBlock', '<h2>')} title="Heading" aria-label="Heading">
                  <Heading2 size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('formatBlock', '<p>')} title="Paragraph" aria-label="Paragraph">
                  <Pilcrow size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('insertUnorderedList')} title="Bullet list" aria-label="Bullet list">
                  <List size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('insertOrderedList')} title="Numbered list" aria-label="Numbered list">
                  <ListOrdered size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('formatBlock', '<blockquote>')} title="Quote" aria-label="Quote">
                  <Quote size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('formatBlock', '<pre>')} title="Code block" aria-label="Code block">
                  <Code2 size={15} />
                </button>

                <span className="notes-tool-sep" aria-hidden="true" />

                <button
                  type="button"
                  className={`notes-tool-btn ${linkOpen ? 'active' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={openLinkPopover}
                  title="Insert link"
                  aria-label="Insert link"
                >
                  <Link2 size={15} />
                </button>
                <button type="button" className="notes-tool-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => runFormat('removeFormat')} title="Clear formatting" aria-label="Clear formatting">
                  <RemoveFormatting size={15} />
                </button>
              </div>

              {/* Inline Safe Link Form */}
              {linkOpen && (
                <form className="notes-link-bar" onSubmit={handleInsertLink}>
                  <input
                    type="url"
                    className="input"
                    style={{ height: 34, fontSize: 13 }}
                    placeholder="https://example.com"
                    value={linkUrl}
                    onChange={(e) => {
                      setLinkUrl(e.target.value);
                      if (linkError) setLinkError('');
                    }}
                    autoFocus
                  />
                  <button type="submit" className="btn btn-primary btn-sm" style={{ height: 34 }}>
                    Insert
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ height: 34 }}
                    onClick={() => {
                      setLinkOpen(false);
                      setLinkError('');
                    }}
                  >
                    Cancel
                  </button>
                  {linkError && <span className="notes-link-error">{linkError}</span>}
                </form>
              )}

              {/* ContentEditable Writing Canvas */}
              <div
                ref={editorRef}
                className="notes-editor-body"
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Start writing your note…"
                onInput={handleEditorInput}
                onPaste={handleEditorPaste}
                onBlur={flushSave}
                role="textbox"
                aria-multiline="true"
                aria-label="Note content"
              />

              {/* Footer */}
              <div className="notes-editor-footer">
                <span>
                  {counts.words} {counts.words === 1 ? 'word' : 'words'} · {counts.chars} chars
                </span>
                <span>Autosaved · Sanitized rich text</span>
              </div>
            </>
          )}
        </div>
      </section>
    </motion.div>
  );
}
