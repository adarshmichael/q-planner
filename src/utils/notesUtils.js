// Notes helpers, allowlist HTML sanitizer, and normalizers (browser + Node safe)

export const DEFAULT_NOTE_FOLDERS = ['General', 'Personal', 'Ideas', 'Work'];

const ALLOWED_TAGS = new Set([
  'p', 'div', 'br', 'hr',
  'h1', 'h2', 'h3',
  'blockquote', 'pre', 'code',
  'ul', 'ol', 'li',
  'b', 'strong', 'i', 'em', 'u', 's', 'strike',
  'a',
]);

const VOID_TAGS = new Set(['br', 'hr']);

const DROP_CONTENT_TAGS = [
  'script', 'style', 'iframe', 'object', 'embed',
  'noscript', 'svg', 'math', 'template', 'head',
  'title', 'textarea', 'select', 'option', 'button',
];

const DROP_CONTENT_SET = new Set(DROP_CONTENT_TAGS);

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(text) {
  return escapeHtml(text).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escapeTextPreservingEntities(text) {
  return String(text || '')
    .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-fA-F]+);)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeBasicEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function sanitizeSafeUrl(rawUrl) {
  const trimmed = decodeBasicEntities(String(rawUrl || '')).trim();
  if (!trimmed) return null;
  // Block control chars / whitespace smuggling inside scheme (e.g. "java\tscript:")
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeTagName(tag) {
  const lower = String(tag || '').toLowerCase();
  if (lower === 'strike') return 's';
  return lower;
}

function serializeDomNode(node) {
  if (!node) return '';
  // Text node
  if (node.nodeType === 3) {
    return escapeHtml(node.nodeValue || '');
  }
  // Ignore comments, doctypes, etc.
  if (node.nodeType !== 1) return '';

  const rawTag = String(node.tagName || '').toLowerCase();
  if (DROP_CONTENT_SET.has(rawTag)) return '';

  const tag = normalizeTagName(rawTag);
  const inner = Array.from(node.childNodes || []).map(serializeDomNode).join('');

  if (!ALLOWED_TAGS.has(tag)) {
    // Discard standalone media/void unknown elements (e.g. <img>, <meta>, <link>)
    if (['img', 'source', 'track', 'meta', 'link', 'input', 'area', 'base'].includes(rawTag)) {
      return '';
    }
    return inner;
  }

  if (VOID_TAGS.has(tag)) {
    return `<${tag}>`;
  }

  if (tag === 'a') {
    const safeHref = sanitizeSafeUrl(node.getAttribute('href'));
    if (!safeHref) return inner;
    return `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
  }

  return `<${tag}>${inner}</${tag}>`;
}

function extractHrefFromAttrs(attrStr) {
  if (!attrStr) return null;
  const match = attrStr.match(/(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? null;
}

// Node / non-DOMParser fallback allowlist sanitizer (handles nested script tricks & unbalanced tags)
function sanitizeRichHtmlFallback(input) {
  let s = String(input || '');
  if (!s) return '';

  // Remove HTML comments
  s = s.replace(/<!--[\s\S]*?-->/g, '');

  // Repeatedly remove dangerous blocks with their content until fixed-point
  let prev;
  const blockPattern = new RegExp(
    `<\\s*(${DROP_CONTENT_TAGS.join('|')})(?:\\s[^>]*)?>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>`,
    'gi'
  );
  const unclosedPattern = new RegExp(
    `<\\s*(${DROP_CONTENT_TAGS.join('|')})(?:\\s[^>]*)?>[\\s\\S]*$`,
    'gi'
  );
  do {
    prev = s;
    s = s.replace(blockPattern, ' ');
  } while (s !== prev);
  s = s.replace(unclosedPattern, '');

  const out = [];
  const openStack = []; // tracks emitted tags (e.g. { tag, emitted })
  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)(\s[^<>]*)?\/?>/g;
  let lastIndex = 0;
  let match;

  while ((match = tagRegex.exec(s)) !== null) {
    if (match.index > lastIndex) {
      out.push(escapeTextPreservingEntities(s.slice(lastIndex, match.index)));
    }
    lastIndex = tagRegex.lastIndex;

    const fullToken = match[0];
    const isClose = fullToken.startsWith('</');
    const rawTag = match[1].toLowerCase();
    const attrStr = match[2] || '';
    const tag = normalizeTagName(rawTag);

    if (!ALLOWED_TAGS.has(tag)) continue;

    if (VOID_TAGS.has(tag)) {
      if (!isClose) out.push(`<${tag}>`);
      continue;
    }

    if (isClose) {
      const stackIdx = openStack.lastIndexOf(tag);
      if (stackIdx !== -1) {
        while (openStack.length > stackIdx) {
          const popped = openStack.pop();
          if (popped) out.push(`</${popped}>`);
        }
      }
      continue;
    }

    if (tag === 'a') {
      const safeHref = sanitizeSafeUrl(extractHrefFromAttrs(attrStr));
      if (safeHref) {
        out.push(`<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">`);
        openStack.push('a');
      } else {
        openStack.push('');
      }
      continue;
    }

    out.push(`<${tag}>`);
    openStack.push(tag);
  }

  if (lastIndex < s.length) {
    out.push(escapeTextPreservingEntities(s.slice(lastIndex)));
  }

  while (openStack.length > 0) {
    const popped = openStack.pop();
    if (popped) out.push(`</${popped}>`);
  }

  return out.join('');
}

export function sanitizeRichHtml(rawHtml) {
  const input = String(rawHtml || '');
  if (!input.trim()) return '';

  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(input, 'text/html');
      const cleaned = Array.from(doc.body.childNodes || []).map(serializeDomNode).join('');
      return cleaned.trim();
    } catch {
      return sanitizeRichHtmlFallback(input).trim();
    }
  }
  return sanitizeRichHtmlFallback(input).trim();
}

export function stripHtmlToText(html) {
  const raw = String(html || '');
  if (!raw) return '';
  const withBreaks = raw
    .replace(/<\s*(script|style)(?:\s[^>]*)?>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|pre)>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  return decodeBasicEntities(withBreaks).replace(/\s+/g, ' ').trim();
}

export function countWordsAndChars(html) {
  const text = stripHtmlToText(html);
  if (!text) return { words: 0, chars: 0 };
  const words = text.split(/\s+/).filter(Boolean).length;
  return { words, chars: text.length };
}

export function sanitizeFolderName(name) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 36);
  return clean || 'General';
}

export function normalizeNote(raw, fallbackId) {
  const nowIso = new Date().toISOString();
  const title = String(raw?.title ?? '').trim().slice(0, 200) || 'Untitled note';
  return {
    id: raw?.id || fallbackId,
    title,
    contentHtml: sanitizeRichHtml(raw?.contentHtml || ''),
    folder: sanitizeFolderName(raw?.folder || 'General'),
    pinned: Boolean(raw?.pinned),
    favorite: Boolean(raw?.favorite),
    createdAt: raw?.createdAt || nowIso,
    updatedAt: raw?.updatedAt || raw?.createdAt || nowIso,
  };
}

export function extractFolders(notes = [], extraFolders = []) {
  const seen = new Map();
  const register = (name) => {
    const clean = sanitizeFolderName(name);
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  };

  DEFAULT_NOTE_FOLDERS.forEach(register);
  extraFolders.forEach((f) => {
    if (String(f || '').trim()) register(f);
  });
  notes.forEach((n) => {
    if (n?.folder) register(n.folder);
  });

  const all = Array.from(seen.values());
  return all.sort((a, b) => {
    if (a.toLowerCase() === 'general') return -1;
    if (b.toLowerCase() === 'general') return 1;
    return a.localeCompare(b);
  });
}

export function sortNotesPinnedFirst(notes = []) {
  return [...notes].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    const ta = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
    return tb - ta;
  });
}

export function filterNotes(notes = [], { scope = 'all', folder = null, query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const targetFolder = folder ? String(folder).toLowerCase() : null;

  const filtered = notes.filter((n) => {
    if (scope === 'pinned' && !n.pinned) return false;
    if (scope === 'folder' && targetFolder && String(n.folder || 'General').toLowerCase() !== targetFolder) {
      return false;
    }
    if (!q) return true;
    const hay = `${n.title || ''} ${n.folder || ''} ${stripHtmlToText(n.contentHtml || '')}`.toLowerCase();
    return hay.includes(q);
  });

  return sortNotesPinnedFirst(filtered);
}
