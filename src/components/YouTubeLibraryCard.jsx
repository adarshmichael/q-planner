import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  ImagePlus,
  Minus,
  Pencil,
  Play,
  PlaySquare,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildVideoThumbUrl,
  buildYouTubeEmbed,
  fetchYouTubeOEmbed,
  getYouTubeThumbnailUrl,
} from '../utils/libraryCatalog';

// Session cache so we don't re-hit oEmbed repeatedly for playlists that already failed or succeeded
const attemptedOEmbed = new Set();

export function YouTubeLibraryCard({
  item,
  isOnline = true,
  onPlay,
  onProgress,
  onUpdate,
  onEdit,
  onDelete,
  onNotify,
}) {
  const embed = buildYouTubeEmbed(item.url);
  const resolvedThumb = getYouTubeThumbnailUrl(item);
  const [imgFailed, setImgFailed] = useState(false);
  const [thumbPickerOpen, setThumbPickerOpen] = useState(false);
  const [videoLinkInput, setVideoLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const [oEmbedFailed, setOEmbedFailed] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedThumb]);

  // For playlist-only items saved without a thumbnail, try YouTube oEmbed (no API key) once while online
  useEffect(() => {
    if (!isOnline || !embed || embed.type !== 'playlist') return undefined;
    if (resolvedThumb || attemptedOEmbed.has(item.id)) return undefined;

    attemptedOEmbed.add(item.id);
    const controller = new AbortController();

    fetchYouTubeOEmbed(item.url, controller.signal).then((meta) => {
      if (!mountedRef.current) return;
      if (meta && (meta.thumbnailUrl || meta.title)) {
        const patch = {};
        if (meta.thumbnailUrl && !item.thumbnailUrl) patch.thumbnailUrl = meta.thumbnailUrl;
        if (meta.title && !item.fetchedTitle) patch.fetchedTitle = meta.title;
        // Never overwrite a title the user typed; only fill if somehow empty
        if (!item.title?.trim() && meta.title) patch.title = meta.title;
        if (Object.keys(patch).length > 0) onUpdate(item.id, patch);
        if (!meta.thumbnailUrl) setOEmbedFailed(true);
      } else {
        setOEmbedFailed(true);
      }
    });

    return () => controller.abort();
  }, [isOnline, embed, resolvedThumb, item.id, item.url, item.thumbnailUrl, item.fetchedTitle, item.title, onUpdate]);

  const handleSaveThumbFromVideo = (e) => {
    e.preventDefault();
    const parsed = buildYouTubeEmbed(videoLinkInput);
    if (!parsed?.videoId) {
      setLinkError('Paste a YouTube video, youtu.be, or Shorts link from this playlist.');
      return;
    }
    const thumbUrl = buildVideoThumbUrl(parsed.videoId);
    onUpdate(item.id, {
      thumbnailVideoId: parsed.videoId,
      thumbnailUrl: thumbUrl,
    });
    setThumbPickerOpen(false);
    setVideoLinkInput('');
    setLinkError('');
    setImgFailed(false);
    onNotify?.('Thumbnail updated', { tone: 'success' });
  };

  const tot = Number(item.totalCount) || 0;
  const cur = Number(item.currentCount) || 0;
  const pct = tot > 0 ? Math.min(100, Math.round((cur / tot) * 100)) : 0;
  const displayTitle = item.title?.trim() || item.fetchedTitle || 'Untitled YouTube item';
  const showThumbImg = Boolean(resolvedThumb) && !imgFailed;
  const canPickPlaylistThumb = embed?.type === 'playlist' && (!showThumbImg || oEmbedFailed);

  return (
    <article className="card yt-lib-card">
      {/* 16:9 clickable thumbnail with Play overlay */}
      <button
        type="button"
        className="yt-thumb-btn"
        onClick={() => onPlay(item.id)}
        aria-label={`Play ${displayTitle}`}
      >
        {showThumbImg ? (
          <img
            src={resolvedThumb}
            alt={displayTitle}
            className="yt-thumb-img"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="yt-thumb-placeholder" aria-hidden="true">
            <PlaySquare size={28} strokeWidth={1.6} />
            <span>{embed?.type === 'playlist' ? 'Playlist' : 'YouTube'}</span>
          </div>
        )}

        <span className="yt-thumb-scrim" aria-hidden="true">
          <span className="yt-thumb-play-circle">
            <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
          </span>
        </span>

        <span className="yt-thumb-badge">
          {embed?.type === 'playlist'
            ? 'Playlist'
            : embed?.type === 'video+playlist'
              ? 'Series'
              : 'Video'}
        </span>
      </button>

      <div className="yt-lib-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <h3 className="yt-lib-title">{displayTitle}</h3>
            {item.creator && <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{item.creator}</p>}
          </div>
          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => onEdit(item)} aria-label={`Edit ${displayTitle}`}>
              <Pencil size={13} />
            </button>
            <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => onDelete(item.id)} aria-label={`Delete ${displayTitle}`}>
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        <div className="tabular" style={{ fontSize: 12.5, color: 'var(--deep-wine)' }}>
          {cur} of {tot || '—'} watched ({pct}%)
        </div>
        <div className="progress-track">
          <div className={`progress-fill ${item.status === 'finished' ? 'gold' : ''}`} style={{ width: `${pct}%` }} />
        </div>

        {/* Fallback: let user pick playlist thumbnail by pasting a video link from the playlist */}
        {canPickPlaylistThumb && (
          <div style={{ marginTop: 2 }}>
            {!thumbPickerOpen ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingLeft: 0, height: 28, fontSize: 12, color: 'var(--burgundy)' }}
                onClick={() => setThumbPickerOpen(true)}
              >
                <ImagePlus size={13} /> Choose thumbnail from video link
              </button>
            ) : (
              <form onSubmit={handleSaveThumbFromVideo} className="yt-thumb-picker-form">
                <input
                  type="url"
                  className="input"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  placeholder="Paste a video link from this playlist"
                  value={videoLinkInput}
                  onChange={(e) => {
                    setVideoLinkInput(e.target.value);
                    if (linkError) setLinkError('');
                  }}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}>
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => {
                      setThumbPickerOpen(false);
                      setLinkError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
                {linkError && <p className="field-error" style={{ fontSize: 11.5 }}>{linkError}</p>}
              </form>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 'auto', flexWrap: 'wrap', paddingTop: 4 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn-icon" style={{ width: 30, height: 30, border: '1px solid var(--border)' }} onClick={() => onProgress(item.id, Math.max(0, cur - 1))} disabled={cur <= 0} aria-label="Remove watched video">
              <Minus size={13} />
            </button>
            <button type="button" className="btn-icon" style={{ width: 30, height: 30, border: '1px solid var(--border)' }} onClick={() => onProgress(item.id, cur + 1)} aria-label="Add watched video">
              <Plus size={13} />
            </button>
          </div>

          {item.url && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onPlay(item.id)}>
                <Play size={13} fill="currentColor" /> Play
              </button>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <ExternalLink size={13} /> Open in YouTube
              </a>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
