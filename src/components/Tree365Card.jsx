import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { addDays, formatLongDayTitle, pad2 } from '../utils/dateUtils';
import { calculateStreaks } from '../utils/gamification';

// Build exact 365 (or 366 leap-year) date keys for a calendar year
function getYearDateKeys(year) {
  const startKey = `${year}-01-01`;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const total = isLeap ? 366 : 365;
  return Array.from({ length: total }, (_, i) => addDays(startKey, i));
}

// Seeded deterministic pseudo-random generator so the tree silhouette never flickers
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build a sculptural 3D branching tree + 365/366 canopy node coordinates
function buildTreeGeometry(year) {
  const rand = mulberry32(year * 137 + 29);

  // Trunk & boughs as 3D segments [x1,y1,z1, x2,y2,z2, r1, r2]
  // Note: y = 0 is ground, negative y is upward in screen projection
  const segments = [
    // Main trunk
    { x1: 0, y1: 0, z1: 0, x2: 0, y2: -58, z2: 2, r1: 11, r2: 8.5 },
    { x1: 0, y1: -58, z1: 2, x2: -2, y2: -108, z2: -2, r1: 8.5, r2: 6 },
    // Primary spreading boughs (5 directions for rich 360° silhouette)
    { x1: -2, y1: -98, z1: -2, x2: -64, y2: -146, z2: 20, r1: 5.5, r2: 2.8 },
    { x1: -2, y1: -98, z1: -2, x2: 66, y2: -148, z2: 14, r1: 5.5, r2: 2.8 },
    { x1: -1, y1: -102, z1: -2, x2: 16, y2: -158, z2: -60, r1: 5, r2: 2.5 },
    { x1: -1, y1: -102, z1: -2, x2: -24, y2: -154, z2: -54, r1: 4.8, r2: 2.4 },
    { x1: -1, y1: -106, z1: 0, x2: -4, y2: -172, z2: 52, r1: 5, r2: 2.5 },
    { x1: -2, y1: -108, z1: -2, x2: 4, y2: -188, z2: -4, r1: 4.8, r2: 2.2 },
    // Secondary twigs for airy Japanese cherry silhouette
    { x1: -44, y1: -130, z1: 12, x2: -94, y2: -138, z2: -18, r1: 3, r2: 1.4 },
    { x1: -48, y1: -134, z1: 14, x2: -74, y2: -176, z2: 34, r1: 2.8, r2: 1.4 },
    { x1: 46, y1: -132, z1: 10, x2: 96, y2: -142, z2: -14, r1: 3, r2: 1.4 },
    { x1: 44, y1: -132, z1: 10, x2: 72, y2: -180, z2: 36, r1: 2.8, r2: 1.4 },
    { x1: 12, y1: -144, z1: -42, x2: 56, y2: -178, z2: -68, r1: 2.6, r2: 1.2 },
    { x1: -16, y1: -140, z1: -38, x2: -60, y2: -176, z2: -64, r1: 2.6, r2: 1.2 },
    { x1: -3, y1: -158, z1: 36, x2: -44, y2: -196, z2: 66, r1: 2.4, r2: 1.2 },
    { x1: -2, y1: -158, z1: 36, x2: 38, y2: -198, z2: 60, r1: 2.4, r2: 1.2 },
    { x1: 2, y1: -168, z1: -3, x2: 32, y2: -214, z2: -20, r1: 2.4, r2: 1.2 },
    { x1: 0, y1: -168, z1: -3, x2: -34, y2: -212, z2: 18, r1: 2.4, r2: 1.2 },
  ];

  // Cluster anchors mapped around branch tips for an organic umbrella sakura crown
  const clusters = [
    { x: 0, y: -208, z: 0, rx: 52, ry: 26, rz: 48 },
    { x: -72, y: -154, z: 22, rx: 42, ry: 24, rz: 40 },
    { x: 74, y: -156, z: 18, rx: 42, ry: 24, rz: 40 },
    { x: -88, y: -144, z: -24, rx: 34, ry: 20, rz: 32 },
    { x: 92, y: -148, z: -18, rx: 34, ry: 20, rz: 32 },
    { x: 24, y: -174, z: -64, rx: 44, ry: 24, rz: 36 },
    { x: -34, y: -172, z: -60, rx: 44, ry: 24, rz: 36 },
    { x: -8, y: -186, z: 58, rx: 46, ry: 24, rz: 36 },
  ];

  const dateKeys = getYearDateKeys(year);
  const nodes = dateKeys.map((dateKey, idx) => {
    const cluster = clusters[idx % clusters.length];
    // Spherical shell + organic jitter so every single day is visible in 3D orbit
    const u = rand() * Math.PI * 2;
    const v = Math.acos(2 * rand() - 1);
    const radial = 0.42 + 0.58 * Math.pow(rand(), 0.55);
    const nx = cluster.x + Math.sin(v) * Math.cos(u) * cluster.rx * radial;
    const ny = cluster.y + Math.cos(v) * cluster.ry * radial;
    const nz = cluster.z + Math.sin(v) * Math.sin(u) * cluster.rz * radial;
    return {
      idx,
      dayOfYear: idx + 1,
      dateKey,
      x: nx,
      y: ny,
      z: nz,
      size: 4.1 + rand() * 1.45,
      phase: rand() * Math.PI * 2,
    };
  });

  return { segments, nodes, totalDays: dateKeys.length };
}

function projectPoint(x, y, z, yaw, pitch, zoom, cx, cy) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const rx = x * cosY - z * sinY;
  const rz = x * sinY + z * cosY;

  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);
  const ry = (y + 108) * cosX - rz * sinX;
  const fz = (y + 108) * sinX + rz * cosX;

  const fov = 560;
  const dist = fov / (fov + fz + 180);
  return {
    sx: cx + rx * dist * zoom,
    sy: cy + ry * dist * zoom,
    depth: fz,
    scale: dist * zoom,
  };
}

/**
 * Smooth, phone-friendly interactive 3D 365-day tree (zero WebGL crash risk, crisp HiDPI canvas).
 * Past day with >= 1 completion = green
 * Past day with 0 completions  = red
 * Today                        = gold/burgundy highlight
 * Future day                   = neutral bud
 */
export function Tree365Card({
  tasks = [],
  habitLogs = {},
  todayKey,
  reducedMotion = false,
  onSelectDay,
}) {
  const [year, setYear] = useState(2027);
  const [zoom, setZoom] = useState(1.0);
  const [hovered, setHovered] = useState(null); // { node, x, y }
  const [selectedNode, setSelectedNode] = useState(null);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const yawRef = useRef(-0.35);
  const pitchRef = useRef(0.14);
  const velYawRef = useRef(0);
  const draggingRef = useRef({ active: false, moved: false, lastX: 0, lastY: 0 });
  const projectedNodesRef = useRef([]);

  const geometry = useMemo(() => buildTreeGeometry(year), [year]);

  // Compute completion counts per day directly from real tasks & habitLogs
  const dayStatsMap = useMemo(() => {
    const map = {};
    for (const t of tasks) {
      if (!t.completed) continue;
      const dk = t.completedDate || t.date;
      if (!dk || !dk.startsWith(`${year}-`)) continue;
      if (!map[dk]) map[dk] = { tasks: 0, habits: 0 };
      map[dk].tasks += 1;
    }
    for (const [dk, log] of Object.entries(habitLogs || {})) {
      if (!dk.startsWith(`${year}-`)) continue;
      const count = Object.values(log?.entries || {}).filter((v) => v?.done).length;
      if (count > 0) {
        if (!map[dk]) map[dk] = { tasks: 0, habits: 0 };
        map[dk].habits += count;
      }
    }
    return map;
  }, [tasks, habitLogs, year]);

  const streaks = useMemo(() => calculateStreaks(tasks, habitLogs, todayKey), [tasks, habitLogs, todayKey]);

  const yearSummary = useMemo(() => {
    let active = 0;
    let missed = 0;
    let future = 0;
    let dayIndex = 0;
    for (const n of geometry.nodes) {
      const stats = dayStatsMap[n.dateKey];
      const totalDone = (stats?.tasks || 0) + (stats?.habits || 0);
      if (n.dateKey === todayKey) {
        dayIndex = n.dayOfYear;
        if (totalDone > 0) active += 1;
      } else if (n.dateKey < todayKey) {
        if (totalDone > 0) active += 1;
        else missed += 1;
      } else {
        future += 1;
      }
    }
    return { active, missed, future, dayIndex };
  }, [geometry.nodes, dayStatsMap, todayKey]);

  const getNodeStatus = useCallback(
    (dateKey) => {
      const stats = dayStatsMap[dateKey] || { tasks: 0, habits: 0 };
      const hasCompletion = stats.tasks + stats.habits > 0;
      if (dateKey === todayKey) return { kind: 'today', label: 'Today', ...stats };
      if (dateKey < todayKey) {
        return hasCompletion
          ? { kind: 'active', label: 'Completed', ...stats }
          : { kind: 'missed', label: 'No completions', ...stats };
      }
      return { kind: 'future', label: 'Upcoming', ...stats };
    },
    [dayStatsMap, todayKey]
  );

  // Render loop (smooth 60fps when orbiting/breeze; stops heavy loops when hidden)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 600;
    let height = 380;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(260, rect.width);
      height = Math.max(280, Math.min(400, width < 480 ? 310 : 380));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const draw = (ts) => {
      const t = ts * 0.001;

      if (!draggingRef.current.active) {
        if (Math.abs(velYawRef.current) > 0.0004) {
          yawRef.current += velYawRef.current;
          velYawRef.current *= 0.92;
        } else if (!reducedMotion) {
          // Very gentle continuous rotation so 3D form feels alive immediately
          yawRef.current += 0.0014;
        }
      }

      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      const baseScale = Math.min(width / 340, height / 315) * zoom;
      const cx = width / 2;
      const cy = height * 0.56;

      ctx.clearRect(0, 0, width, height);

      // Soft ground shadow ellipse
      const shadowOrigin = projectPoint(0, 4, 0, yaw, pitch, baseScale, cx, cy);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        shadowOrigin.sx,
        shadowOrigin.sy + 4,
        118 * shadowOrigin.scale,
        24 * shadowOrigin.scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(125, 88, 102, 0.13)';
      ctx.fill();
      ctx.restore();

      // Project & draw trunk + branches back-to-front
      const projSegs = geometry.segments
        .map((s) => {
          const p1 = projectPoint(s.x1, s.y1, s.z1, yaw, pitch, baseScale, cx, cy);
          const p2 = projectPoint(s.x2, s.y2, s.z2, yaw, pitch, baseScale, cx, cy);
          return { p1, p2, r1: s.r1, r2: s.r2, depth: (p1.depth + p2.depth) / 2 };
        })
        .sort((a, b) => b.depth - a.depth);

      for (const seg of projSegs) {
        const avgR = ((seg.r1 + seg.r2) / 2) * ((seg.p1.scale + seg.p2.scale) / 2);
        ctx.beginPath();
        ctx.moveTo(seg.p1.sx, seg.p1.sy);
        ctx.lineTo(seg.p2.sx, seg.p2.sy);
        ctx.strokeStyle = seg.depth < 0 ? '#6A4742' : '#583A36';
        ctx.lineWidth = Math.max(1.5, avgR * 1.45);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Project 365 day nodes with gentle breeze sway and depth-sort
      const projNodes = geometry.nodes.map((node) => {
        const swayX = reducedMotion ? 0 : Math.sin(t * 0.9 + node.phase) * 1.4;
        const swayY = reducedMotion ? 0 : Math.cos(t * 0.7 + node.phase) * 0.9;
        const p = projectPoint(node.x + swayX, node.y + swayY, node.z, yaw, pitch, baseScale, cx, cy);
        const status = getNodeStatus(node.dateKey);
        return { node, p, status };
      });

      projNodes.sort((a, b) => b.p.depth - a.p.depth);
      projectedNodesRef.current = projNodes;

      for (const item of projNodes) {
        const { node, p, status } = item;
        const isFront = p.depth < 20;
        const isHovered = hovered?.node?.dateKey === node.dateKey || selectedNode?.dateKey === node.dateKey;
        const radius = Math.max(2.6, node.size * p.scale * (isHovered ? 1.55 : status.kind === 'today' ? 1.45 : 1));

        let fill = isFront ? '#E8DAE0' : '#D9C8D0'; // future neutral
        let stroke = 'rgba(138, 113, 128, 0.25)';

        if (status.kind === 'active') {
          fill = isFront ? '#5A9A67' : '#437A50'; // green
          stroke = 'rgba(42, 85, 50, 0.28)';
        } else if (status.kind === 'missed') {
          fill = isFront ? '#CE5662' : '#A93D48'; // muted red
          stroke = 'rgba(120, 32, 44, 0.26)';
        } else if (status.kind === 'today') {
          fill = '#7D204B'; // burgundy core
          stroke = '#C99B43'; // gold halo
        }

        // Gold halo pulse for today
        if (status.kind === 'today') {
          const pulse = reducedMotion ? 1 : 1 + Math.sin(t * 3.2) * 0.16;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, radius * 1.95 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(201, 155, 67, 0.28)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();

        if (status.kind === 'today' || isHovered) {
          ctx.lineWidth = status.kind === 'today' ? 2.2 : 1.8;
          ctx.strokeStyle = isHovered ? '#48172F' : stroke;
          ctx.stroke();
        } else {
          ctx.lineWidth = 0.7;
          ctx.strokeStyle = stroke;
          ctx.stroke();
        }

        // Tiny specular highlight dot on front nodes for crisp 3D polish
        if (isFront && radius > 3.2) {
          ctx.beginPath();
          ctx.arc(p.sx - radius * 0.3, p.sy - radius * 0.3, radius * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [geometry, zoom, getNodeStatus, hovered, selectedNode, reducedMotion]);

  const findNearestNode = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // Search front-most nodes first
    const list = projectedNodesRef.current;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const { node, p, status } = list[i];
      const hitR = Math.max(10, node.size * p.scale + 5);
      const dx = x - p.sx;
      const dy = y - p.sy;
      if (dx * dx + dy * dy <= hitR * hitR) {
        return { node, status, x: p.sx, y: p.sy };
      }
    }
    return null;
  };

  const handlePointerDown = (e) => {
    draggingRef.current = { active: true, moved: false, lastX: e.clientX, lastY: e.clientY };
    velYawRef.current = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (draggingRef.current.active) {
      const dx = e.clientX - draggingRef.current.lastX;
      const dy = e.clientY - draggingRef.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) draggingRef.current.moved = true;
      yawRef.current += dx * 0.008;
      pitchRef.current = Math.max(-0.35, Math.min(0.6, pitchRef.current + dy * 0.005));
      velYawRef.current = dx * 0.004;
      draggingRef.current.lastX = e.clientX;
      draggingRef.current.lastY = e.clientY;
      return;
    }
    const hit = findNearestNode(e.clientX, e.clientY);
    setHovered(hit);
  };

  const handlePointerUp = (e) => {
    const wasMoved = draggingRef.current.moved;
    draggingRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!wasMoved) {
      const hit = findNearestNode(e.clientX, e.clientY);
      setSelectedNode(hit ? hit.node : null);
    }
  };

  const activeInspect = selectedNode
    ? { node: selectedNode, status: getNodeStatus(selectedNode.dateKey) }
    : hovered;

  const yearStart = Number(todayKey.slice(0, 4));
  const daysUntil2027 =
    yearStart === 2026
      ? Math.max(0, Math.round((new Date(2027, 0, 1) - new Date(yearStart, Number(todayKey.slice(5, 7)) - 1, Number(todayKey.slice(8, 10)))) / 86400000))
      : 0;

  return (
    <section className="card tree-card" aria-label="Interactive 3D 365-day tree">
      <div className="tree-card-header">
        <div>
          <h2 style={{ fontSize: 30 }}>{year} · 365 Tree</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
            {year === 2027 && daysUntil2027 > 0
              ? `Every day is one blossom on the canopy. 2027 begins in ${daysUntil2027} ${daysUntil2027 === 1 ? 'day' : 'days'} — drag to rotate 360°.`
              : 'Every day is one blossom on the canopy. Drag to rotate; tap any day to inspect.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="segmented" role="tablist" aria-label="Tree year">
            {[2026, 2027].map((yr) => (
              <button
                key={yr}
                type="button"
                role="tab"
                aria-selected={year === yr}
                className={`segmented-btn ${year === yr ? 'active' : ''}`}
                style={{ height: 30, padding: '0 14px', fontSize: 12.5 }}
                onClick={() => {
                  setYear(yr);
                  setSelectedNode(null);
                  setHovered(null);
                }}
              >
                {year === yr && <span className="segmented-bg" />}
                {yr}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, border: '1px solid var(--border)', background: 'var(--card)' }}
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
            aria-label="Zoom out"
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, border: '1px solid var(--border)', background: 'var(--card)' }}
            onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
            aria-label="Zoom in"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, border: '1px solid var(--border)', background: 'var(--card)' }}
            onClick={() => {
              yawRef.current = -0.35;
              pitchRef.current = 0.14;
              setZoom(1.0);
              setSelectedNode(null);
            }}
            aria-label="Reset tree view"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="tree-body-grid">
        {/* Interactive 3D Canvas */}
        <div className="tree-stage" ref={containerRef}>
          <canvas
            ref={canvasRef}
            className="tree-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              draggingRef.current.active = false;
              setHovered(null);
            }}
            role="img"
            aria-label={`Interactive 3D tree showing ${geometry.totalDays} days of ${year}`}
          />

          {/* Compact floating inspect card for hovered/tapped node */}
          {activeInspect && (
            <div className="tree-inspect-pill">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background:
                      activeInspect.status.kind === 'active'
                        ? '#5A9A67'
                        : activeInspect.status.kind === 'missed'
                          ? '#CE5662'
                          : activeInspect.status.kind === 'today'
                            ? '#7D204B'
                            : '#D9C8D0',
                    boxShadow: activeInspect.status.kind === 'today' ? '0 0 0 2px #C99B43' : 'none',
                  }}
                />
                <strong style={{ fontSize: 12.5, color: 'var(--deep-wine)' }}>
                  {formatLongDayTitle(activeInspect.node.dateKey)} {year}
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  · Day {activeInspect.node.dayOfYear}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {activeInspect.status.label}
                  {activeInspect.status.tasks + activeInspect.status.habits > 0
                    ? ` · ${activeInspect.status.tasks} task${activeInspect.status.tasks === 1 ? '' : 's'}, ${activeInspect.status.habits} habit${activeInspect.status.habits === 1 ? '' : 's'}`
                    : ''}
                </span>
                {selectedNode && onSelectDay && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ height: 24, padding: '0 10px', fontSize: 11.5 }}
                    onClick={() => onSelectDay(activeInspect.node.dateKey)}
                  >
                    Open day
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="tree-legend">
            <span className="tree-legend-item">
              <span className="tree-legend-dot" style={{ background: '#5A9A67' }} />
              Active day
            </span>
            <span className="tree-legend-item">
              <span className="tree-legend-dot" style={{ background: '#CE5662' }} />
              Missed day
            </span>
            <span className="tree-legend-item">
              <span className="tree-legend-dot" style={{ background: '#7D204B', boxShadow: '0 0 0 2px #C99B43' }} />
              Today
            </span>
            <span className="tree-legend-item">
              <span className="tree-legend-dot" style={{ background: '#DFCFD6' }} />
              Future
            </span>
          </div>
        </div>

        {/* Right Editorial Stats Stack (mirrors img10.jpeg) */}
        <div className="tree-stats-col">
          <div className="tree-stat-box">
            <span className="tree-stat-label">Day</span>
            <span className="tree-stat-value tabular">
              {yearSummary.dayIndex > 0 ? yearSummary.dayIndex : `0 / ${geometry.totalDays}`}
            </span>
          </div>
          <div className="tree-stat-box">
            <span className="tree-stat-label">Active days</span>
            <span className="tree-stat-value tabular" style={{ color: '#3F7A4D' }}>
              {yearSummary.active}
            </span>
          </div>
          <div className="tree-stat-box">
            <span className="tree-stat-label">Missed days</span>
            <span className="tree-stat-value tabular" style={{ color: '#A53844' }}>
              {yearSummary.missed}
            </span>
          </div>
          <div className="tree-stat-box">
            <span className="tree-stat-label">Current streak</span>
            <span className="tree-stat-value tabular">
              {pad2(streaks.currentStreak)}
            </span>
          </div>
          <div className="tree-stat-box">
            <span className="tree-stat-label">Best streak</span>
            <span className="tree-stat-value tabular">
              {pad2(streaks.bestStreak)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
