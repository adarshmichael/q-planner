// Library catalog helpers, CSS cover themes, validation & real stats (Phase 7)

export const BOOK_COVER_THEMES = [
  { id: 'terracotta', label: 'Amber earth', bg: 'linear-gradient(155deg, #8B5733 0%, #683E21 100%)', accent: '#C69564', ink: '#FFF6EB' },
  { id: 'forest', label: 'Pine peak', bg: 'linear-gradient(160deg, #1E4D42 0%, #14362E 100%)', accent: '#E8BD6C', ink: '#FFF8EA' },
  { id: 'ochre', label: 'Golden sand', bg: 'linear-gradient(155deg, #DFAC4D 0%, #C48A2B 100%)', accent: '#F7DF9B', ink: '#FFFDF7' },
  { id: 'emerald', label: 'Classic green', bg: 'linear-gradient(160deg, #3D7A56 0%, #2A5B3E 100%)', accent: '#A8D0B4', ink: '#FFFDF8' },
  { id: 'burgundy', label: 'Wine foil', bg: 'linear-gradient(160deg, #7D204B 0%, #48172F 100%)', accent: '#F6B7C9', ink: '#FFFBFC' },
  { id: 'coastal', label: 'Misty sky', bg: 'linear-gradient(160deg, #4B7994 0%, #31546B 100%)', accent: '#DCECF5', ink: '#F8FCFF' },
];

export function getCoverTheme(id) {
  return BOOK_COVER_THEMES.find((t) => t.id === id) || BOOK_COVER_THEMES[0];
}

export const LIBRARY_STATUSES = [
  { id: 'reading', label: 'Currently reading', filmLabel: 'Watching', podcastLabel: 'Listening' },
  { id: 'next', label: 'Next to read', filmLabel: 'Watchlist', podcastLabel: 'Up next' },
  { id: 'finished', label: 'Finished', filmLabel: 'Watched', podcastLabel: 'Finished' },
];

export function normalizeLibraryItem(raw = {}, fallbackId = '') {
  const kind = ['book', 'film', 'podcast', 'playlist'].includes(raw.kind) ? raw.kind : 'book';
  const status = ['reading', 'next', 'finished'].includes(raw.status) ? raw.status : 'next';
  const totalCount = Math.max(0, Math.round(Number(raw.totalCount) || 0));
  const currentCount = Math.max(0, Math.min(totalCount > 0 ? totalCount : 99999, Math.round(Number(raw.currentCount) || 0)));
  const rating = Number(raw.rating) >= 1 && Number(raw.rating) <= 5 ? Math.round(Number(raw.rating)) : 0;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    kind,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 180) : '',
    creator: typeof raw.creator === 'string' ? raw.creator.trim().slice(0, 120) : '',
    coverTheme: typeof raw.coverTheme === 'string' ? raw.coverTheme : 'terracotta',
    status,
    currentCount,
    totalCount,
    url: typeof raw.url === 'string' ? raw.url.trim().slice(0, 400) : '',
    thumbnailUrl: isSafeYouTubeThumbUrl(raw.thumbnailUrl) ? raw.thumbnailUrl.trim() : '',
    thumbnailVideoId: typeof raw.thumbnailVideoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(raw.thumbnailVideoId) ? raw.thumbnailVideoId : '',
    fetchedTitle: typeof raw.fetchedTitle === 'string' ? raw.fetchedTitle.trim().slice(0, 180) : '',
    rating,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    favorite: Boolean(raw.favorite),
    finishedDate: typeof raw.finishedDate === 'string' ? raw.finishedDate : null,
    // Daily pages delta map: { 'YYYY-MM-DD': number } so "pages read this week" is 100% real!
    pageLogs: raw.pageLogs && typeof raw.pageLogs === 'object' ? raw.pageLogs : {},
    isDemo: Boolean(raw.isDemo),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function isValidYouTubeUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be' ||
      host === 'music.youtube.com'
    );
  } catch {
    return false;
  }
}

const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;

/**
 * Parses YouTube video, youtu.be, Shorts, live, embed, and playlist URLs.
 * Builds a privacy-enhanced youtube-nocookie.com embed URL ONLY from validated IDs.
 * Returns { type: 'video'|'playlist'|'video+playlist', videoId, playlistId, embedUrl } or null.
 */
export function buildYouTubeEmbed(rawUrl) {
  if (!isValidYouTubeUrl(rawUrl)) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const parts = parsed.pathname.split('/').filter(Boolean);

  let videoId = null;
  let playlistId = null;

  const listParam = parsed.searchParams.get('list');
  if (listParam && YT_PLAYLIST_ID_RE.test(listParam)) {
    playlistId = listParam;
  }

  if (host === 'youtu.be' && parts[0] && YT_VIDEO_ID_RE.test(parts[0])) {
    videoId = parts[0];
  } else {
    const vParam = parsed.searchParams.get('v');
    if (vParam && YT_VIDEO_ID_RE.test(vParam)) {
      videoId = vParam;
    } else if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1] && YT_VIDEO_ID_RE.test(parts[1])) {
      videoId = parts[1];
    }
  }

  if (videoId && playlistId) {
    return {
      type: 'video+playlist',
      videoId,
      playlistId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?list=${encodeURIComponent(playlistId)}&rel=0`,
    };
  }
  if (playlistId) {
    return {
      type: 'playlist',
      videoId: null,
      playlistId,
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&rel=0`,
    };
  }
  if (videoId) {
    return {
      type: 'video',
      videoId,
      playlistId: null,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
    };
  }
  return null;
}

export function isSafeYouTubeThumbUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'i.ytimg.com' || host.endsWith('.ytimg.com') || host.endsWith('.ggpht.com');
  } catch {
    return false;
  }
}

export function buildVideoThumbUrl(videoId) {
  if (!videoId || !YT_VIDEO_ID_RE.test(videoId)) return '';
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Resolves the best validated thumbnail URL for any YouTube Library item (including already-saved ones).
 * Videos, Shorts, and video+playlist combos immediately return https://i.ytimg.com/vi/VIDEO_ID/hqdefault.jpg.
 */
export function getYouTubeThumbnailUrl(item) {
  if (!item) return '';
  const embed = buildYouTubeEmbed(item.url);
  if (embed?.videoId) return buildVideoThumbUrl(embed.videoId);
  if (item.thumbnailVideoId) return buildVideoThumbUrl(item.thumbnailVideoId);
  if (isSafeYouTubeThumbUrl(item.thumbnailUrl)) return item.thumbnailUrl;
  return '';
}

/**
 * Best-effort YouTube oEmbed fetch (no API key required).
 * Returns { title, thumbnailUrl } or null if offline, CORS-blocked, or unavailable.
 */
export async function fetchYouTubeOEmbed(rawUrl, signal) {
  const embed = buildYouTubeEmbed(rawUrl);
  if (!embed) return null;
  const canonical =
    embed.type === 'playlist'
      ? `https://www.youtube.com/playlist?list=${encodeURIComponent(embed.playlistId)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(embed.videoId)}`;
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`,
      { signal }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const safeThumb = isSafeYouTubeThumbUrl(data?.thumbnail_url) ? data.thumbnail_url : '';
    const fetchedTitle = typeof data?.title === 'string' ? data.title.trim().slice(0, 180) : '';
    if (!safeThumb && !fetchedTitle) return null;
    return { title: fetchedTitle, thumbnailUrl: safeThumb };
  } catch {
    return null;
  }
}

export function calculatePagesReadInWeek(items = [], weekDays = []) {
  const daySet = new Set(weekDays);
  let sum = 0;
  for (const item of items) {
    if (item.kind !== 'book' || !item.pageLogs) continue;
    for (const [dk, delta] of Object.entries(item.pageLogs)) {
      if (daySet.has(dk) && Number(delta) > 0) sum += Number(delta);
    }
  }
  return Math.round(sum);
}

export function calculateFinishedInYear(items = [], year = new Date().getFullYear()) {
  const prefix = `${year}-`;
  return items.filter(
    (i) => i.kind === 'book' && i.status === 'finished' && (i.finishedDate || '').startsWith(prefix)
  ).length;
}
