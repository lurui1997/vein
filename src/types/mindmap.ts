export type NodeIconKey =
  | 'star'
  | 'flag'
  | 'bulb'
  | 'fire'
  | 'heart'
  | 'warning'
  | 'bookmark'
  | 'rocket'
  | 'question'
  | 'check';

export type NodeShape = 'rounded' | 'pill' | 'underline' | 'rect';

export interface NodeStyleOverride {
  fill?: string;
  textColor?: string;
  borderColor?: string;
  branchColor?: string;
  shape?: NodeShape;
  fontWeight?: 'normal' | 'medium' | 'bold';
}

export interface MindNode {
  id: string;
  text: string;
  note?: string;
  children: MindNode[];
  collapsed?: boolean;
  side?: 'left' | 'right';
  checked?: boolean | null;
  priority?: 1 | 2 | 3 | 4 | 5;
  progress?: 0 | 25 | 50 | 75 | 100;
  icon?: NodeIconKey;
  tags?: string[];
  link?: string;
  style?: NodeStyleOverride;
}

export type LayoutType = 'mindmap' | 'logic' | 'org' | 'tree';
export type CurveStyle = 'tapered' | 'bezier' | 'orthogonal';
export type ThemeId = 'paper' | 'business' | 'botanical' | 'ink' | 'monochrome';
export type ViewMode = 'mindmap' | 'split' | 'outliner';

export interface MindDocument {
  id: string;
  title: string;
  root: MindNode;
  layout: LayoutType;
  themeId: ThemeId;
  curveStyle: CurveStyle;
  rainbowBranches: boolean;
  compactMode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  canvasBg: string;
  surfaceBg: string;
  rootBg: string;
  rootText: string;
  rootBorder: string;
  mainBg: string;
  mainText: string;
  mainBorder: string;
  subBg: string;
  subText: string;
  subBorder: string;
  noteText: string;
  defaultBranchColor: string;
  branchPalette: string[];
  accentColor: string;
  selectionRing: string;
  defaultCurve: CurveStyle;
  defaultSubShape: NodeShape;
}

export interface LayoutNode {
  id: string;
  node: MindNode;
  depth: number;
  parentId: string | null;
  side: 'left' | 'right' | 'center' | 'down';
  branchIndex: number;
  branchColor: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hiddenChildCount: number;
}

export interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  side: 'left' | 'right' | 'down';
  depth: number;
  color: string;
  isRootEdge: boolean;
}

export interface LayoutResult {
  nodes: LayoutNode[];
  nodeMap: Record<string, LayoutNode>;
  edges: LayoutEdge[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}
