export type LayoutPoint = {
  id: string;
  cx: number;
  cy: number;
  half: number;
  onFrontier: boolean;
  y: number;
  yCiTop: number | null;
  yCiBottom: number | null;
  model: string;
  tail: string;
  agent: string;
  reasoning: string;
};

export type PlotBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type LeaderSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type PlacedLabel = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  model: string;
  tail: string;
  fontSize: number;
  leader: LeaderSegment | null;
};

type Box = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

type Point2D = { x: number; y: number };

const FRONTIER_FONT = 12.5;
const OTHER_FONT = 11.5;
// Conservative width factor for Google Sans Code monospace glyphs.
const CHAR_WIDTH_RATIO = 0.63;

function boxesOverlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function expandBox(box: Box, padX: number, padY: number): Box {
  return {
    left: box.left - padX,
    right: box.right + padX,
    top: box.top - padY,
    bottom: box.bottom + padY,
  };
}

function orientation(p: Point2D, q: Point2D, r: Point2D): number {
  const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  if (Math.abs(val) < 1e-9) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(p: Point2D, q: Point2D, r: Point2D): boolean {
  return (
    q.x <= Math.max(p.x, r.x) + 1e-6 &&
    q.x >= Math.min(p.x, r.x) - 1e-6 &&
    q.y <= Math.max(p.y, r.y) + 1e-6 &&
    q.y >= Math.min(p.y, r.y) - 1e-6
  );
}

function segmentsIntersect(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a1, b1, a2)) return true;
  if (o2 === 0 && onSegment(a1, b2, a2)) return true;
  if (o3 === 0 && onSegment(b1, a1, b2)) return true;
  if (o4 === 0 && onSegment(b1, a2, b2)) return true;
  return false;
}

function segmentIntersectsBox(p1: Point2D, p2: Point2D, box: Box): boolean {
  const inside = (p: Point2D) =>
    p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;
  if (inside(p1) || inside(p2)) return true;
  const tl = { x: box.left, y: box.top };
  const tr = { x: box.right, y: box.top };
  const br = { x: box.right, y: box.bottom };
  const bl = { x: box.left, y: box.bottom };
  return (
    segmentsIntersect(p1, p2, tl, tr) ||
    segmentsIntersect(p1, p2, tr, br) ||
    segmentsIntersect(p1, p2, br, bl) ||
    segmentsIntersect(p1, p2, bl, tl)
  );
}

function buildLeader(
  cx: number,
  cy: number,
  half: number,
  box: Box,
): LeaderSegment | null {
  const labelCy = (box.top + box.bottom) / 2;
  let tx: number;
  let ty: number;

  if (box.right < cx - half - 4) {
    tx = box.right + 4;
    ty = labelCy;
  } else if (box.left > cx + half + 4) {
    tx = box.left - 4;
    ty = labelCy;
  } else if (box.bottom < cy) {
    tx = Math.min(Math.max(cx, box.left + 8), box.right - 8);
    ty = box.bottom + 3;
  } else {
    tx = Math.min(Math.max(cx, box.left + 8), box.right - 8);
    ty = box.top - 3;
  }

  const dx = tx - cx;
  const dy = ty - cy;
  const dist = Math.hypot(dx, dy);
  const startGap = half + 3.5;
  if (dist <= startGap + 7) return null;

  return {
    x1: cx + (dx / dist) * startGap,
    y1: cy + (dy / dist) * startGap,
    x2: tx,
    y2: ty,
  };
}

function disambiguateFrontierLabels(points: LayoutPoint[]): Map<string, { model: string; tail: string }> {
  const resolved = new Map<string, { model: string; tail: string }>();
  for (const point of points) {
    resolved.set(point.id, { model: point.model, tail: point.tail });
  }

  const frontierGroups = new Map<string, LayoutPoint[]>();
  for (const point of points) {
    if (!point.onFrontier) continue;
    const key = [point.model, point.tail].filter(Boolean).join(' ').trim();
    if (!key) continue;
    const list = frontierGroups.get(key) ?? [];
    list.push(point);
    frontierGroups.set(key, list);
  }

  for (const group of frontierGroups.values()) {
    if (group.length < 2) continue;
    const distinctReasoning = new Set(group.map((p) => p.reasoning).filter(Boolean));
    const distinctAgent = new Set(group.map((p) => p.agent).filter(Boolean));
    for (const point of group) {
      const current = resolved.get(point.id)!;
      const extras: string[] = [];
      if (distinctAgent.size > 1 && point.agent && !current.tail.includes(point.agent)) {
        extras.push(point.agent);
      }
      if (
        distinctReasoning.size > 1 &&
        point.reasoning &&
        !current.tail.includes(point.reasoning)
      ) {
        extras.push(`(${point.reasoning})`);
      }
      if (extras.length > 0) {
        resolved.set(point.id, {
          model: current.model,
          tail: [current.tail, ...extras].filter(Boolean).join(' '),
        });
      }
    }
  }

  return resolved;
}

type Candidate = {
  left: number;
  y: number;
  direct: boolean;
  bias: number;
};

function generateCandidates(
  point: LayoutPoint,
  width: number,
  height: number,
): Candidate[] {
  const { cx, cy, half, onFrontier } = point;
  const gap = half + 6;
  const vGap = half + height / 2 + 4;

  // For frontier points, up-left and left sit inside the open unattained region;
  // for non-frontier points, right/left/above-right stay compact around the dot.
  const direct: Candidate[] = onFrontier
    ? [
        { left: cx - gap - width, y: cy, direct: true, bias: 0 },
        { left: cx + gap, y: cy, direct: true, bias: 1 },
        { left: cx - width - 4, y: cy - vGap, direct: true, bias: 1.5 },
        { left: cx + 4, y: cy - vGap, direct: true, bias: 2.5 },
        { left: cx - width / 2, y: cy - vGap - 2, direct: true, bias: 3 },
        { left: cx + gap, y: cy + vGap, direct: true, bias: 5 },
        { left: cx - width - 4, y: cy + vGap, direct: true, bias: 5.5 },
        { left: cx - width / 2, y: cy + vGap + 2, direct: true, bias: 6 },
      ]
    : [
        { left: cx + gap, y: cy, direct: true, bias: 0 },
        { left: cx - gap - width, y: cy, direct: true, bias: 0.5 },
        { left: cx + 4, y: cy - vGap, direct: true, bias: 2.5 },
        { left: cx - width - 4, y: cy - vGap, direct: true, bias: 3 },
        { left: cx + 4, y: cy + vGap, direct: true, bias: 3.5 },
        { left: cx - width - 4, y: cy + vGap, direct: true, bias: 4 },
      ];

  if (!onFrontier) return direct;

  // Frontier callouts explore the open unattained upper-left space first,
  // then step up/right/down (including wider rightward callouts when crowded
  // near the left axis, such as linear cost/token views).
  const callouts: Candidate[] = [];
  const ySteps = [0, -20, -36, -52, -70, -90, 22, 38, 54, 72];
  const xShifts = [
    { offset: (w: number) => -w - 10, bias: 0 },
    { offset: (w: number) => -w - 26, bias: 2 },
    { offset: (w: number) => -w - 48, bias: 5 },
    { offset: () => 14, bias: 4 },
    { offset: () => 34, bias: 7 },
    { offset: () => 68, bias: 11 },
    { offset: () => 110, bias: 15 },
    { offset: (w: number) => -w / 2, bias: 5 },
  ];
  for (const dy of ySteps) {
    const downPenalty = dy > 0 ? 8 : 0;
    for (const shift of xShifts) {
      if (dy === 0 && shift.bias <= 4) continue;
      callouts.push({
        left: cx + shift.offset(width),
        y: cy + dy,
        direct: false,
        bias: 20 + downPenalty + shift.bias,
      });
    }
  }

  return [...direct, ...callouts];
}

export function placeParetoLabels(
  points: LayoutPoint[],
  bounds: PlotBounds,
  frontierPolyline: Point2D[],
): Map<string, PlacedLabel> {
  const placed = new Map<string, PlacedLabel>();
  if (points.length === 0) return placed;

  const labelTextById = disambiguateFrontierLabels(points);

  // Hard collision boxes for every point marker so labels never cover a dot.
  const markerBoxes = points.map((p) => ({
    id: p.id,
    onFrontier: p.onFrontier,
    box: {
      left: p.cx - p.half - 4,
      right: p.cx + p.half + 4,
      top: p.cy - p.half - 3,
      bottom: p.cy + p.half + 3,
    },
  }));

  // Whisker boxes are soft penalties (hard avoidance for non-frontier against frontier whiskers).
  const whiskerBoxes = points
    .filter((p) => p.yCiTop != null && p.yCiBottom != null)
    .map((p) => ({
      id: p.id,
      onFrontier: p.onFrontier,
      box: {
        left: p.cx - 4.5,
        right: p.cx + 4.5,
        top: Math.min(p.yCiTop!, p.yCiBottom!) - 2,
        bottom: Math.max(p.yCiTop!, p.yCiBottom!) + 2,
      },
    }));

  // Compute spatial isolation for non-frontier points so prominent landmarks
  // across the whole canvas get labeled instead of crowding one pocket.
  const nearestDist = new Map<string, number>();
  for (const p of points) {
    let minD = Infinity;
    for (const other of points) {
      if (other.id === p.id) continue;
      const d = Math.hypot(p.cx - other.cx, p.cy - other.cy);
      if (d < minD) minD = d;
    }
    nearestDist.set(p.id, Number.isFinite(minD) ? minD : 120);
  }

  // Frontier first (top-down by y so SOTA gets prime placement), then non-frontier
  // sorted by resolution rate + visual isolation.
  const frontierOrder = points
    .filter((p) => p.onFrontier)
    .sort((a, b) => b.y - a.y || b.cx - a.cx);
  const otherOrder = points
    .filter((p) => !p.onFrontier)
    .sort((a, b) => {
      const scoreA = a.y * 0.7 + Math.min(nearestDist.get(a.id) ?? 0, 120) * 0.65;
      const scoreB = b.y * 0.7 + Math.min(nearestDist.get(b.id) ?? 0, 120) * 0.65;
      return scoreB - scoreA;
    });

  const placedBoxes: Box[] = [];
  const placedLeaders: LeaderSegment[] = [];
  // Avoid repeating identical non-frontier labels (e.g. multiple reasoning
  // tiers of the same model when reasoning tags are hidden).
  const usedNonFrontierText = new Set<string>();
  const frontierTextSet = new Set<string>();
  const plotWidth = bounds.right - bounds.left;
  const maxNonFrontierLabels = Math.min(14, Math.max(5, Math.floor(plotWidth / 85)));
  let nonFrontierPlaced = 0;

  for (const point of [...frontierOrder, ...otherOrder]) {
    const parts = labelTextById.get(point.id);
    if (!parts) continue;
    const text = [parts.model, parts.tail].filter(Boolean).join(' ');
    if (!text) continue;

    if (!point.onFrontier) {
      if (nonFrontierPlaced >= maxNonFrontierLabels) continue;
      if (frontierTextSet.has(text) || usedNonFrontierText.has(text)) continue;
    }

    const fontSize = point.onFrontier ? FRONTIER_FONT : OTHER_FONT;
    const width = text.length * fontSize * CHAR_WIDTH_RATIO;
    const height = fontSize + 3;
    // Generous breathing room around non-frontier labels keeps the plot calm
    // and lets the frontier labels stand out clearly.
    const padX = point.onFrontier ? 6 : 30;
    const padY = point.onFrontier ? 3 : 20;

    const candidates = generateCandidates(point, width, height);

    const evaluate = (allowNonFrontierMarkerOverlap: boolean) => {
      let best: {
        box: Box;
        y: number;
        leader: LeaderSegment | null;
        score: number;
      } | null = null;

      for (const cand of candidates) {
        const box: Box = {
          left: cand.left,
          right: cand.left + width,
          top: cand.y - height / 2,
          bottom: cand.y + height / 2,
        };

        // Hard bound check (keep labels cleanly inside plot frame).
        if (
          box.left < bounds.left + 4 ||
          box.right > bounds.right - 4 ||
          box.top < bounds.top + 4 ||
          box.bottom > bounds.bottom - 4
        ) {
          continue;
        }

        // Hard label-vs-label overlap check.
        const padded = expandBox(box, padX, padY);
        if (placedBoxes.some((existing) => boxesOverlap(padded, existing))) {
          continue;
        }

        // Hard label-vs-marker overlap check (on fallback pass for frontier
        // points in ultra-dense linear clusters, still never cover frontier dots).
        let overlappedNonFrontierMarkers = 0;
        let blockedByMarker = false;
        for (const m of markerBoxes) {
          if (!boxesOverlap(box, m.box)) continue;
          if (!allowNonFrontierMarkerOverlap || m.onFrontier) {
            blockedByMarker = true;
            break;
          }
          overlappedNonFrontierMarkers++;
        }
        if (blockedByMarker) continue;

        const leader = cand.direct
          ? null
          : buildLeader(point.cx, point.cy, point.half, box);

        // Avoid leader lines cutting through existing labels or frontier markers.
        if (leader) {
          const p1 = { x: leader.x1, y: leader.y1 };
          const p2 = { x: leader.x2, y: leader.y2 };
          if (placedBoxes.some((existing) => segmentIntersectsBox(p1, p2, existing))) {
            continue;
          }
          if (
            markerBoxes.some(
              (m) =>
                m.id !== point.id &&
                m.onFrontier &&
                segmentIntersectsBox(p1, p2, m.box),
            )
          ) {
            continue;
          }
        }

        // Soft cost: stay close to anchor, avoid whiskers and frontier curve.
        const centerDist = Math.hypot(
          Math.min(Math.max(point.cx, box.left), box.right) - point.cx,
          cand.y - point.cy,
        );
        let score =
          cand.bias + centerDist * 0.25 + overlappedNonFrontierMarkers * 24;

        if (leader) {
          const p1 = { x: leader.x1, y: leader.y1 };
          const p2 = { x: leader.x2, y: leader.y2 };
          for (const existing of placedLeaders) {
            if (
              segmentsIntersect(
                p1,
                p2,
                { x: existing.x1, y: existing.y1 },
                { x: existing.x2, y: existing.y2 },
              )
            ) {
              score += 60;
            }
          }
          // Strongly penalize leader lines crossing the frontier curve or other dots.
          for (let i = 1; i < frontierPolyline.length; i++) {
            const a = frontierPolyline[i - 1]!;
            const b = frontierPolyline[i]!;
            const isIncident =
              (Math.hypot(a.x - point.cx, a.y - point.cy) < 1 ||
                Math.hypot(b.x - point.cx, b.y - point.cy) < 1);
            if (!isIncident && segmentsIntersect(p1, p2, a, b)) {
              score += 55;
            }
          }
          for (const m of markerBoxes) {
            if (m.id !== point.id && segmentIntersectsBox(p1, p2, m.box)) {
              score += 35;
            }
          }
        }

        let blocksFrontierWhisker = false;
        for (const w of whiskerBoxes) {
          if (w.id === point.id && cand.direct) continue;
          if (boxesOverlap(box, w.box)) {
            if (!point.onFrontier && w.onFrontier) {
              blocksFrontierWhisker = true;
              break;
            }
            score += w.onFrontier ? 22 : 6;
          }
        }
        if (blocksFrontierWhisker) continue;

        // Penalize crossing the frontier curve so text reads cleanly off the line.
        for (let i = 1; i < frontierPolyline.length; i++) {
          if (segmentIntersectsBox(frontierPolyline[i - 1]!, frontierPolyline[i]!, box)) {
            score += point.onFrontier ? 14 : 28;
          }
        }

        if (!best || score < best.score) {
          best = { box, y: cand.y, leader, score };
        }
      }
      return best;
    };

    const best =
      evaluate(false) ?? (point.onFrontier ? evaluate(true) : null);

    if (best) {
      placedBoxes.push(best.box);
      if (best.leader) placedLeaders.push(best.leader);
      if (point.onFrontier) {
        frontierTextSet.add(text);
      } else {
        usedNonFrontierText.add(text);
        nonFrontierPlaced++;
      }
      placed.set(point.id, {
        id: point.id,
        x: best.box.left,
        y: best.y,
        width,
        height,
        model: parts.model,
        tail: parts.tail,
        fontSize,
        leader: best.leader,
      });
    }
  }

  return placed;
}
