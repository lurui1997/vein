import type {
  LayoutEdge,
  LayoutNode,
  LayoutResult,
  LayoutType,
  MindNode,
  ThemeDefinition,
} from '../types/mindmap';
import { countDescendants } from './tree';

export interface NodeSize {
  width: number;
  height: number;
}

/**
 * Estimates the rendered pixel dimensions of a node when DOM measurement isn't available yet
 * (also used for standalone SVG/PNG export).
 */
export function estimateNodeSize(
  node: MindNode,
  depth: number,
  compact: boolean
): NodeSize {
  const text = node.text || '未命名主题';
  const fontSize = depth === 0 ? 18 : depth === 1 ? 14.5 : 13.5;
  const maxWidth = depth === 0 ? 300 : depth === 1 ? 250 : 230;
  const padX = depth === 0 ? (compact ? 22 : 28) : depth === 1 ? (compact ? 14 : 18) : 12;
  const padY = depth === 0 ? (compact ? 12 : 15) : depth === 1 ? (compact ? 8 : 10) : 6;

  // Estimate inline marker width (checkbox, priority, progress, icon, link, note indicator)
  let prefixWidth = 0;
  if (typeof node.checked === 'boolean') prefixWidth += 22;
  if (node.priority) prefixWidth += 26;
  if (typeof node.progress === 'number') prefixWidth += 20;
  if (node.icon) prefixWidth += 20;

  let suffixWidth = 0;
  if (node.note && node.note.trim()) suffixWidth += 18;
  if (node.link && node.link.trim()) suffixWidth += 18;

  // Calculate visual text width (CJK ≈ 1.02 * fontSize, ASCII ≈ 0.58 * fontSize)
  const lines = text.split('\n');
  let longestLinePx = 0;
  let totalWrappedLines = 0;
  const contentMaxWidth = Math.max(80, maxWidth - padX * 2 - prefixWidth - suffixWidth);

  for (const line of lines) {
    let linePx = 0;
    for (const ch of line) {
      const code = ch.codePointAt(0) ?? 0;
      const isWide =
        (code >= 0x2e80 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xff00 && code <= 0xffef) ||
        code > 0x1f000;
      linePx += isWide ? fontSize * 1.04 : fontSize * 0.58;
    }
    const wrapped = Math.max(1, Math.ceil(linePx / contentMaxWidth));
    totalWrappedLines += wrapped;
    longestLinePx = Math.max(longestLinePx, Math.min(linePx, contentMaxWidth));
  }

  const lineHeight = depth === 0 ? 25 : depth === 1 ? 21 : 20;
  let width = Math.ceil(
    Math.max(depth === 0 ? 116 : 64, longestLinePx + padX * 2 + prefixWidth + suffixWidth)
  );
  width = Math.min(width, maxWidth + 24);

  let height = Math.ceil(totalWrappedLines * lineHeight + padY * 2);

  // Account for tags row
  if (node.tags && node.tags.length > 0) {
    height += 22;
    const tagRowPx =
      node.tags.reduce((acc, t) => acc + t.length * 10 + 18, 0) + padX * 2;
    width = Math.max(width, Math.min(tagRowPx, maxWidth + 24));
  }

  return { width, height };
}

function getBranchColor(
  node: MindNode,
  branchIndex: number,
  inheritedColor: string,
  depth: number,
  theme: ThemeDefinition,
  rainbowBranches: boolean
): string {
  if (node.style?.branchColor) return node.style.branchColor;
  if (depth === 0) return theme.defaultBranchColor;
  if (depth === 1) {
    if (!rainbowBranches) return theme.defaultBranchColor;
    const palette = theme.branchPalette;
    return palette[branchIndex % palette.length];
  }
  return inheritedColor;
}

interface SubtreeBox {
  node: MindNode;
  depth: number;
  side: 'left' | 'right' | 'center' | 'down';
  branchIndex: number;
  branchColor: string;
  width: number;
  height: number;
  subtreeSpan: number; // vertical span for horizontal layouts, horizontal span for org chart
  children: SubtreeBox[];
}

export function computeLayout(
  root: MindNode,
  layoutType: LayoutType,
  theme: ThemeDefinition,
  options: {
    rainbowBranches: boolean;
    compactMode: boolean;
    measuredSizes?: Record<string, NodeSize>;
  }
): LayoutResult {
  const { rainbowBranches, compactMode, measuredSizes } = options;

  const hGapRoot = compactMode ? 52 : 68;
  const hGapChild = compactMode ? 36 : 48;
  const vGapMain = compactMode ? 18 : 26;
  const vGapSub = compactMode ? 10 : 14;
  const orgVGap = compactMode ? 48 : 62;
  const orgHGap = compactMode ? 18 : 26;

  const getSize = (node: MindNode, depth: number): NodeSize => {
    const measured = measuredSizes?.[node.id];
    if (measured && measured.width > 20 && measured.height > 16) {
      return measured;
    }
    return estimateNodeSize(node, depth, compactMode);
  };

  const nodes: LayoutNode[] = [];
  const nodeMap: Record<string, LayoutNode> = {};
  const edges: LayoutEdge[] = [];

  const registerNode = (
    box: SubtreeBox,
    parentId: string | null,
    x: number,
    y: number
  ): LayoutNode => {
    const ln: LayoutNode = {
      id: box.node.id,
      node: box.node,
      depth: box.depth,
      parentId,
      side: box.side,
      branchIndex: box.branchIndex,
      branchColor: box.branchColor,
      x,
      y,
      width: box.width,
      height: box.height,
      hiddenChildCount: box.node.collapsed ? countDescendants(box.node) : 0,
    };
    nodes.push(ln);
    nodeMap[ln.id] = ln;
    return ln;
  };

  // Compute anchor Y for horizontal layouts (underline sub-nodes connect near bottom!)
  const getHorizontalAnchorY = (ln: LayoutNode): number => {
    if (ln.depth >= 2) {
      const shape = ln.node.style?.shape ?? theme.defaultSubShape;
      if (shape === 'underline' && !ln.node.style?.fill) {
        return ln.y + ln.height - 2;
      }
    }
    return ln.y + ln.height / 2;
  };

  if (layoutType === 'org') {
    // Top-down Organization Chart
    const buildOrgBox = (
      node: MindNode,
      depth: number,
      branchIndex: number,
      parentColor: string
    ): SubtreeBox => {
      const size = getSize(node, depth);
      const color = getBranchColor(
        node,
        branchIndex,
        parentColor,
        depth,
        theme,
        rainbowBranches
      );
      const visibleChildren = node.collapsed ? [] : node.children;
      const children = visibleChildren.map((c, idx) =>
        buildOrgBox(c, depth + 1, depth === 0 ? idx : branchIndex, color)
      );
      const childrenWidth =
        children.length > 0
          ? children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
            orgHGap * (children.length - 1)
          : 0;
      return {
        node,
        depth,
        side: depth === 0 ? 'center' : 'down',
        branchIndex,
        branchColor: color,
        width: size.width,
        height: size.height,
        subtreeSpan: Math.max(size.width, childrenWidth),
        children,
      };
    };

    const rootBox = buildOrgBox(root, 0, 0, theme.defaultBranchColor);

    const placeOrg = (
      box: SubtreeBox,
      parentLn: LayoutNode | null,
      centerX: number,
      topY: number
    ) => {
      const x = centerX - box.width / 2;
      const y = topY;
      const ln = registerNode(box, parentLn?.id ?? null, x, y);
      if (parentLn) {
        edges.push({
          id: `${parentLn.id}->${ln.id}`,
          fromId: parentLn.id,
          toId: ln.id,
          fromX: parentLn.x + parentLn.width / 2,
          fromY: parentLn.y + parentLn.height,
          toX: ln.x + ln.width / 2,
          toY: ln.y,
          side: 'down',
          depth: ln.depth,
          color: ln.branchColor,
          isRootEdge: parentLn.depth === 0,
        });
      }
      if (box.children.length > 0) {
        const totalW =
          box.children.reduce((s, c) => s + c.subtreeSpan, 0) +
          orgHGap * (box.children.length - 1);
        let cursorX = centerX - totalW / 2;
        const nextY = y + box.height + orgVGap;
        for (const child of box.children) {
          placeOrg(child, ln, cursorX + child.subtreeSpan / 2, nextY);
          cursorX += child.subtreeSpan + orgHGap;
        }
      }
    };

    placeOrg(rootBox, null, 0, -rootBox.height / 2);
  } else if (layoutType === 'tree') {
    // Indented Tree Structure (XMind Tree Table / Bracket feel)
    const indentX = compactMode ? 40 : 52;
    const rowGap = compactMode ? 12 : 16;

    const buildTreeBox = (
      node: MindNode,
      depth: number,
      branchIndex: number,
      parentColor: string
    ): SubtreeBox => {
      const size = getSize(node, depth);
      const color = getBranchColor(
        node,
        branchIndex,
        parentColor,
        depth,
        theme,
        rainbowBranches
      );
      const visibleChildren = node.collapsed ? [] : node.children;
      const children = visibleChildren.map((c, idx) =>
        buildTreeBox(c, depth + 1, depth === 0 ? idx : branchIndex, color)
      );
      return {
        node,
        depth,
        side: depth === 0 ? 'center' : 'right',
        branchIndex,
        branchColor: color,
        width: size.width,
        height: size.height,
        subtreeSpan: size.height,
        children,
      };
    };

    const rootBox = buildTreeBox(root, 0, 0, theme.defaultBranchColor);
    let cursorY = 0;

    const placeTree = (
      box: SubtreeBox,
      parentLn: LayoutNode | null,
      x: number
    ) => {
      const y = cursorY;
      const ln = registerNode(box, parentLn?.id ?? null, x, y);
      cursorY += box.height + (box.depth === 0 ? rowGap + 6 : rowGap);

      if (parentLn) {
        edges.push({
          id: `${parentLn.id}->${ln.id}`,
          fromId: parentLn.id,
          toId: ln.id,
          fromX: parentLn.x + Math.min(24, parentLn.width * 0.25),
          fromY: parentLn.y + parentLn.height,
          toX: ln.x,
          toY: getHorizontalAnchorY(ln),
          side: 'right',
          depth: ln.depth,
          color: ln.branchColor,
          isRootEdge: parentLn.depth === 0,
        });
      }

      for (const child of box.children) {
        placeTree(child, ln, x + indentX);
      }
    };

    placeTree(rootBox, null, 0);
  } else {
    // 'mindmap' (Balanced left & right) OR 'logic' (All right)
    const buildHorizontalBox = (
      node: MindNode,
      depth: number,
      side: 'left' | 'right',
      branchIndex: number,
      parentColor: string
    ): SubtreeBox => {
      const size = getSize(node, depth);
      const color = getBranchColor(
        node,
        branchIndex,
        parentColor,
        depth,
        theme,
        rainbowBranches
      );
      const visibleChildren = node.collapsed ? [] : node.children;
      const children = visibleChildren.map((c) =>
        buildHorizontalBox(c, depth + 1, side, branchIndex, color)
      );
      const gap = depth === 0 ? vGapMain : vGapSub;
      const childrenHeight =
        children.length > 0
          ? children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
            gap * (children.length - 1)
          : 0;
      return {
        node,
        depth,
        side,
        branchIndex,
        branchColor: color,
        width: size.width,
        height: size.height,
        subtreeSpan: Math.max(size.height, childrenHeight),
        children,
      };
    };

    const rootSize = getSize(root, 0);
    const rootBox: SubtreeBox = {
      node: root,
      depth: 0,
      side: 'center',
      branchIndex: 0,
      branchColor: theme.defaultBranchColor,
      width: rootSize.width,
      height: rootSize.height,
      subtreeSpan: rootSize.height,
      children: [],
    };

    const rootLn = registerNode(
      rootBox,
      null,
      -rootSize.width / 2,
      -rootSize.height / 2
    );

    const visibleRootChildren = root.collapsed ? [] : root.children;
    const rightBoxes: SubtreeBox[] = [];
    const leftBoxes: SubtreeBox[] = [];

    if (layoutType === 'logic') {
      visibleRootChildren.forEach((child, idx) => {
        rightBoxes.push(
          buildHorizontalBox(child, 1, 'right', idx, theme.defaultBranchColor)
        );
      });
    } else {
      // Smart balance: first half right, second half left (or respect explicit side)
      const splitPoint = Math.ceil(visibleRootChildren.length / 2);
      visibleRootChildren.forEach((child, idx) => {
        const chosenSide: 'left' | 'right' =
          child.side ?? (idx < splitPoint ? 'right' : 'left');
        const box = buildHorizontalBox(
          child,
          1,
          chosenSide,
          idx,
          theme.defaultBranchColor
        );
        if (chosenSide === 'right') {
          rightBoxes.push(box);
        } else {
          leftBoxes.push(box);
        }
      });
    }

    const placeSideBranch = (
      box: SubtreeBox,
      parentLn: LayoutNode,
      side: 'left' | 'right',
      centerY: number
    ) => {
      const gapX = parentLn.depth === 0 ? hGapRoot : hGapChild;
      const x =
        side === 'right'
          ? parentLn.x + parentLn.width + gapX
          : parentLn.x - gapX - box.width;
      const y = centerY - box.height / 2;
      const ln = registerNode(box, parentLn.id, x, y);

      const fromX =
        parentLn.depth === 0
          ? side === 'right'
            ? parentLn.x + parentLn.width * 0.88
            : parentLn.x + parentLn.width * 0.12
          : side === 'right'
            ? parentLn.x + parentLn.width
            : parentLn.x;
      const fromY =
        parentLn.depth === 0
          ? parentLn.y + parentLn.height / 2
          : getHorizontalAnchorY(parentLn);

      const toX = side === 'right' ? ln.x : ln.x + ln.width;
      const toY = getHorizontalAnchorY(ln);

      edges.push({
        id: `${parentLn.id}->${ln.id}`,
        fromId: parentLn.id,
        toId: ln.id,
        fromX,
        fromY,
        toX,
        toY,
        side,
        depth: ln.depth,
        color: ln.branchColor,
        isRootEdge: parentLn.depth === 0,
      });

      if (box.children.length > 0) {
        const totalH =
          box.children.reduce((sum, c) => sum + c.subtreeSpan, 0) +
          vGapSub * (box.children.length - 1);
        let cursorY = centerY - totalH / 2;
        for (const child of box.children) {
          placeSideBranch(child, ln, side, cursorY + child.subtreeSpan / 2);
          cursorY += child.subtreeSpan + vGapSub;
        }
      }
    };

    const placeSideList = (list: SubtreeBox[], side: 'left' | 'right') => {
      if (list.length === 0) return;
      const totalH =
        list.reduce((sum, b) => sum + b.subtreeSpan, 0) +
        vGapMain * (list.length - 1);
      let cursorY = -totalH / 2;
      for (const box of list) {
        placeSideBranch(box, rootLn, side, cursorY + box.subtreeSpan / 2);
        cursorY += box.subtreeSpan + vGapMain;
      }
    };

    placeSideList(rightBoxes, 'right');
    placeSideList(leftBoxes, 'left');
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }

  if (!Number.isFinite(minX)) {
    minX = -100;
    minY = -50;
    maxX = 100;
    maxY = 50;
  }

  return {
    nodes,
    nodeMap,
    edges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}
