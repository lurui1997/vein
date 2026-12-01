import type { ThemeDefinition, ThemeId } from '../types/mindmap';

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  paper: {
    id: 'paper',
    name: '素纸经典',
    subtitle: '温润米白 · 优雅彩枝',
    isDark: false,
    canvasBg: '#F6F5F1',
    surfaceBg: '#FFFFFF',
    rootBg: '#1C2026',
    rootText: '#FAF9F6',
    rootBorder: '#1C2026',
    mainBg: '#FFFFFF',
    mainText: '#1F242C',
    mainBorder: '#E2E0D8',
    subBg: 'transparent',
    subText: '#303640',
    subBorder: 'transparent',
    noteText: '#767D87',
    defaultBranchColor: '#3B6E8C',
    branchPalette: [
      '#2B6CB0', // Cobalt Ink
      '#C05621', // Terracotta
      '#2F855A', // Forest Pine
      '#B7791F', // Ochre Gold
      '#9B2C2C', // Rosewood
      '#2C7A7B', // Deep Teal
    ],
    accentColor: '#2563EB',
    selectionRing: '#2563EB',
    defaultCurve: 'tapered',
    defaultSubShape: 'underline',
  },
  business: {
    id: 'business',
    name: '墨玉商务',
    subtitle: '清晰理性 · 结构汇报',
    isDark: false,
    canvasBg: '#F4F6F9',
    surfaceBg: '#FFFFFF',
    rootBg: '#0F2942',
    rootText: '#FFFFFF',
    rootBorder: '#0F2942',
    mainBg: '#FFFFFF',
    mainText: '#0F172A',
    mainBorder: '#CBD5E1',
    subBg: '#FFFFFF',
    subText: '#334155',
    subBorder: '#E2E8F0',
    noteText: '#64748B',
    defaultBranchColor: '#1D4ED8',
    branchPalette: [
      '#1D4ED8', // Royal Blue
      '#0284C7', // Cerulean
      '#0F766E', // Slate Teal
      '#475569', // Executive Slate
      '#D97706', // Warm Amber
      '#BE123C', // Crimson Accent
    ],
    accentColor: '#1D4ED8',
    selectionRing: '#1D4ED8',
    defaultCurve: 'orthogonal',
    defaultSubShape: 'rounded',
  },
  botanical: {
    id: 'botanical',
    name: '森野自然',
    subtitle: '亚麻质感 · 柔和草木',
    isDark: false,
    canvasBg: '#F2EFE8',
    surfaceBg: '#FAF8F3',
    rootBg: '#234236',
    rootText: '#F5F3EC',
    rootBorder: '#234236',
    mainBg: '#FAF8F3',
    mainText: '#23302A',
    mainBorder: '#D8D2C5',
    subBg: 'transparent',
    subText: '#36443D',
    subBorder: 'transparent',
    noteText: '#6F7A72',
    defaultBranchColor: '#3B6B56',
    branchPalette: [
      '#3B6B56', // Sage Pine
      '#B5623B', // Clay
      '#8C7A3B', // Moss Ochre
      '#4B6C7C', // Mist Lake
      '#8F4F4F', // Dried Berry
      '#5C7847', // Olive Leaf
    ],
    accentColor: '#2E664E',
    selectionRing: '#2E664E',
    defaultCurve: 'tapered',
    defaultSubShape: 'underline',
  },
  ink: {
    id: 'ink',
    name: '简黑专注',
    subtitle: '深炭护眼 · 夜间思考',
    isDark: true,
    canvasBg: '#16181C',
    surfaceBg: '#1F2228',
    rootBg: '#ECEAE4',
    rootText: '#16181C',
    rootBorder: '#ECEAE4',
    mainBg: '#242830',
    mainText: '#F1F3F5',
    mainBorder: '#353B45',
    subBg: 'transparent',
    subText: '#D5D9E0',
    subBorder: 'transparent',
    noteText: '#8E96A4',
    defaultBranchColor: '#5BA3C9',
    branchPalette: [
      '#5CA8D6', // Clear Sky
      '#E08A5E', // Warm Terracotta
      '#64B58D', // Mint Sage
      '#DFB15B', // Soft Gold
      '#D9727F', // Coral Rose
      '#5FB8B3', // Seafoam
    ],
    accentColor: '#5CA8D6',
    selectionRing: '#5CA8D6',
    defaultCurve: 'tapered',
    defaultSubShape: 'underline',
  },
  monochrome: {
    id: 'monochrome',
    name: '极简线稿',
    subtitle: '黑白出版 · 极致克制',
    isDark: false,
    canvasBg: '#FFFFFF',
    surfaceBg: '#FFFFFF',
    rootBg: '#111111',
    rootText: '#FFFFFF',
    rootBorder: '#111111',
    mainBg: '#FFFFFF',
    mainText: '#111111',
    mainBorder: '#1A1A1A',
    subBg: 'transparent',
    subText: '#262626',
    subBorder: 'transparent',
    noteText: '#737373',
    defaultBranchColor: '#222222',
    branchPalette: [
      '#1F1F1F',
      '#3A3A3A',
      '#525252',
      '#2B2B2B',
      '#454545',
      '#1A1A1A',
    ],
    accentColor: '#111111',
    selectionRing: '#111111',
    defaultCurve: 'bezier',
    defaultSubShape: 'underline',
  },
};

export const THEME_LIST: ThemeDefinition[] = Object.values(THEMES);

export const PRIORITY_META: Record<
  1 | 2 | 3 | 4 | 5,
  { label: string; bg: string; color: string }
> = {
  1: { label: 'P1', bg: '#DC2626', color: '#FFFFFF' },
  2: { label: 'P2', bg: '#EA580C', color: '#FFFFFF' },
  3: { label: 'P3', bg: '#D97706', color: '#FFFFFF' },
  4: { label: 'P4', bg: '#2563EB', color: '#FFFFFF' },
  5: { label: 'P5', bg: '#64748B', color: '#FFFFFF' },
};

export const NODE_SWATCHES = [
  { name: '默认', value: '' },
  { name: '晴蓝', value: '#DBEAFE', text: '#1E3A8A', border: '#93C5FD' },
  { name: '松绿', value: '#DCFCE7', text: '#14532D', border: '#86EFAC' },
  { name: '琥珀', value: '#FEF3C7', text: '#78350F', border: '#FCD34D' },
  { name: '珊瑚', value: '#FFE4E6', text: '#881337', border: '#FDA4AF' },
  { name: '砂灰', value: '#E2E8F0', text: '#1E293B', border: '#94A3B8' },
  { name: '深墨', value: '#1E293B', text: '#F8FAFC', border: '#0F172A' },
];
