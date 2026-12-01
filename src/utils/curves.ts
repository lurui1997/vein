import type { CurveStyle, LayoutEdge, LayoutType } from '../types/mindmap';

export interface EdgePathSpec {
  d: string;
  filled: boolean;
  strokeWidth: number;
}

/**
 * Generates an XMind-inspired tapered organic cubic Bezier polygon for root branches,
 * or smooth cubic/orthogonal curves for deeper branches and structured charts.
 */
export function buildEdgePath(
  edge: LayoutEdge,
  curveStyle: CurveStyle,
  layoutType: LayoutType
): EdgePathSpec {
  const { fromX, fromY, toX, toY, side, isRootEdge, depth } = edge;

  // Indented tree always uses clean rounded L-elbows
  if (layoutType === 'tree') {
    const r = Math.min(10, Math.abs(toX - fromX) * 0.4, Math.abs(toY - fromY) * 0.4);
    const d = `M ${fromX} ${fromY} L ${fromX} ${toY - r} Q ${fromX} ${toY} ${fromX + r} ${toY} L ${toX} ${toY}`;
    return {
      d,
      filled: false,
      strokeWidth: isRootEdge ? 2.2 : 1.75,
    };
  }

  // Org chart (top-down)
  if (side === 'down') {
    if (curveStyle === 'orthogonal') {
      const midY = fromY + (toY - fromY) * 0.5;
      const dx = toX - fromX;
      const r = Math.min(10, Math.abs(dx) * 0.45, Math.abs(midY - fromY) * 0.45);
      if (Math.abs(dx) < 2) {
        return {
          d: `M ${fromX} ${fromY} L ${toX} ${toY}`,
          filled: false,
          strokeWidth: isRootEdge ? 2.4 : 1.8,
        };
      }
      const dir = dx > 0 ? 1 : -1;
      const d = [
        `M ${fromX} ${fromY}`,
        `L ${fromX} ${midY - r}`,
        `Q ${fromX} ${midY} ${fromX + dir * r} ${midY}`,
        `L ${toX - dir * r} ${midY}`,
        `Q ${toX} ${midY} ${toX} ${midY + r}`,
        `L ${toX} ${toY}`,
      ].join(' ');
      return {
        d,
        filled: false,
        strokeWidth: isRootEdge ? 2.4 : 1.8,
      };
    }

    const cpOffset = (toY - fromY) * 0.55;
    const d = `M ${fromX} ${fromY} C ${fromX} ${fromY + cpOffset}, ${toX} ${toY - cpOffset}, ${toX} ${toY}`;
    return {
      d,
      filled: false,
      strokeWidth: isRootEdge ? 2.6 : 1.85,
    };
  }

  // Horizontal layouts (Balanced Mind Map & Logic Chart)
  const dx = toX - fromX;
  const dy = toY - fromY;

  if (curveStyle === 'orthogonal') {
    const midX = fromX + dx * 0.48;
    const r = Math.min(10, Math.abs(dy) * 0.45, Math.abs(dx) * 0.25);
    if (Math.abs(dy) < 2) {
      return {
        d: `M ${fromX} ${fromY} L ${toX} ${toY}`,
        filled: false,
        strokeWidth: isRootEdge ? 2.4 : 1.75,
      };
    }
    const sx = dx >= 0 ? 1 : -1;
    const sy = dy >= 0 ? 1 : -1;
    const d = [
      `M ${fromX} ${fromY}`,
      `L ${midX - sx * r} ${fromY}`,
      `Q ${midX} ${fromY} ${midX} ${fromY + sy * r}`,
      `L ${midX} ${toY - sy * r}`,
      `Q ${midX} ${toY} ${midX + sx * r} ${toY}`,
      `L ${toX} ${toY}`,
    ].join(' ');
    return {
      d,
      filled: false,
      strokeWidth: isRootEdge ? 2.4 : 1.75,
    };
  }

  // Tapered organic root branches (XMind Zen signature curve)
  if (curveStyle === 'tapered' && isRootEdge) {
    const c1x = fromX + dx * 0.34;
    const c1y = fromY;
    const c2x = fromX + dx * 0.52;
    const c2y = toY;
    const startHalf = 4.2;
    const endHalf = 1.15;

    const d = [
      `M ${fromX} ${fromY - startHalf}`,
      `C ${c1x} ${c1y - startHalf * 0.55}, ${c2x} ${c2y - endHalf * 1.1}, ${toX} ${toY - endHalf}`,
      `L ${toX} ${toY + endHalf}`,
      `C ${c2x} ${c2y + endHalf * 1.1}, ${c1x} ${c1y + startHalf * 0.55}, ${fromX} ${fromY + startHalf}`,
      'Z',
    ].join(' ');

    return {
      d,
      filled: true,
      strokeWidth: 0,
    };
  }

  // Smooth cubic Bezier curve
  const c1x = fromX + dx * 0.45;
  const c2x = toX - dx * 0.45;
  const d = `M ${fromX} ${fromY} C ${c1x} ${fromY}, ${c2x} ${toY}, ${toX} ${toY}`;
  return {
    d,
    filled: false,
    strokeWidth: isRootEdge ? 3 : depth === 2 ? 2 : 1.65,
  };
}
