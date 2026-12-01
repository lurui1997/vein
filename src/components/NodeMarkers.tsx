import React from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Flag,
  Flame,
  Heart,
  HelpCircle,
  Lightbulb,
  Rocket,
  Star,
} from 'lucide-react';
import type { MindNode, NodeIconKey } from '../types/mindmap';
import { PRIORITY_META } from '../themes/themes';

export const NODE_ICON_OPTIONS: Array<{
  key: NodeIconKey;
  label: string;
  color: string;
}> = [
  { key: 'star', label: '星标', color: '#D97706' },
  { key: 'flag', label: '旗帜', color: '#DC2626' },
  { key: 'bulb', label: '灵感', color: '#CA8A04' },
  { key: 'fire', label: '热门', color: '#EA580C' },
  { key: 'rocket', label: '推进', color: '#2563EB' },
  { key: 'heart', label: '喜爱', color: '#E11D48' },
  { key: 'bookmark', label: '书签', color: '#0F766E' },
  { key: 'warning', label: '警示', color: '#D97706' },
  { key: 'question', label: '疑问', color: '#475569' },
  { key: 'check', label: '达成', color: '#16A34A' },
];

export function renderNodeIcon(iconKey: NodeIconKey, size = 14): React.ReactNode {
  const color =
    NODE_ICON_OPTIONS.find((o) => o.key === iconKey)?.color ?? 'currentColor';
  const props = { size, strokeWidth: 2, color };
  switch (iconKey) {
    case 'star':
      return <Star {...props} fill={color} fillOpacity={0.22} />;
    case 'flag':
      return <Flag {...props} fill={color} fillOpacity={0.22} />;
    case 'bulb':
      return <Lightbulb {...props} />;
    case 'fire':
      return <Flame {...props} fill={color} fillOpacity={0.2} />;
    case 'heart':
      return <Heart {...props} fill={color} fillOpacity={0.22} />;
    case 'warning':
      return <AlertTriangle {...props} />;
    case 'bookmark':
      return <Bookmark {...props} fill={color} fillOpacity={0.22} />;
    case 'rocket':
      return <Rocket {...props} />;
    case 'question':
      return <HelpCircle {...props} />;
    case 'check':
      return <CheckCircle2 {...props} />;
  }
}

export const ProgressRing: React.FC<{ value: 0 | 25 | 50 | 75 | 100 }> = ({
  value,
}) => {
  const r = 6;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - value / 100);
  const strokeColor = value === 100 ? '#16A34A' : '#2563EB';
  return (
    <svg
      className="progress-ring-svg"
      viewBox="0 0 16 16"
      aria-label={`进度 ${value}%`}
    >
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.2}
        strokeWidth="2"
      />
      {value > 0 && (
        <circle
          cx="8"
          cy="8"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 8 8)"
        />
      )}
      {value === 100 && (
        <path
          d="M5.5 8.1L7.2 9.8L10.7 6.3"
          fill="none"
          stroke="#16A34A"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

interface NodeMarkersProps {
  node: MindNode;
  onToggleCheck?: (e: React.MouseEvent) => void;
}

export const NodeMarkers: React.FC<NodeMarkersProps> = ({
  node,
  onToggleCheck,
}) => {
  const hasAny =
    typeof node.checked === 'boolean' ||
    Boolean(node.priority) ||
    typeof node.progress === 'number' ||
    Boolean(node.icon);

  if (!hasAny) return null;

  return (
    <>
      {typeof node.checked === 'boolean' && (
        <button
          type="button"
          className={`node-checkbox ${node.checked ? 'checked' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCheck?.(e);
          }}
          title={node.checked ? '标记为未完成' : '标记为已完成'}
          aria-label="切换任务完成状态"
        >
          {node.checked && <Check size={11} strokeWidth={3} />}
        </button>
      )}
      {node.priority && (
        <span
          className="priority-badge"
          style={{
            background: PRIORITY_META[node.priority].bg,
            color: PRIORITY_META[node.priority].color,
          }}
        >
          {PRIORITY_META[node.priority].label}
        </span>
      )}
      {typeof node.progress === 'number' && (
        <ProgressRing value={node.progress} />
      )}
      {node.icon && (
        <span className="node-icon-badge" aria-hidden="true">
          {renderNodeIcon(node.icon, 14)}
        </span>
      )}
    </>
  );
};
