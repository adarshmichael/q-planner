// Side-by-side column packing for overlapping calendar events & tasks
import { timeToMinutes } from './dateUtils.js';

/**
 * Given items with { id, kind, time ('HH:MM'), durationMin }, returns each item
 * enriched with { colIndex, colCount, startMin, endMin } so overlapping blocks
 * render cleanly side-by-side instead of covering one another.
 */
export function computeOverlapLayout(items = []) {
  if (!items.length) return [];

  const enriched = items
    .map((item) => {
      const startMin = timeToMinutes(item.time);
      const dur = Math.max(15, Number(item.durationMin) || 60);
      return { ...item, startMin, endMin: startMin + dur };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  // Group into connected overlapping clusters
  const clusters = [];
  let current = [];
  let clusterEnd = -1;

  for (const item of enriched) {
    if (current.length === 0 || item.startMin < clusterEnd) {
      current.push(item);
      if (item.endMin > clusterEnd) clusterEnd = item.endMin;
    } else {
      clusters.push(current);
      current = [item];
      clusterEnd = item.endMin;
    }
  }
  if (current.length > 0) clusters.push(current);

  const result = [];
  for (const cluster of clusters) {
    const colEnds = [];
    const placed = [];
    for (const item of cluster) {
      let colIndex = colEnds.findIndex((end) => end <= item.startMin);
      if (colIndex === -1) {
        colIndex = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[colIndex] = item.endMin;
      }
      placed.push({ ...item, colIndex });
    }
    const colCount = colEnds.length;
    for (const p of placed) {
      result.push({ ...p, colCount });
    }
  }

  return result;
}

/**
 * Snaps a raw minute offset to the nearest step (e.g. 15 or 30 min) within [minVal, maxVal].
 */
export function snapMinutes(rawMinutes, step = 15, minVal = 0, maxVal = 23 * 60 + 45) {
  const snapped = Math.round(rawMinutes / step) * step;
  return Math.max(minVal, Math.min(maxVal, snapped));
}
