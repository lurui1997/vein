import React, { useState } from 'react';
import {
  CheckSquare,
  Link2,
  Plus,
  RotateCcw,
  Tag,
  X,
} from 'lucide-react';
import type {
  CurveStyle,
  LayoutType,
  MindDocument,
  MindNode,
  NodeShape,
  ThemeId,
} from '../types/mindmap';
import { NODE_SWATCHES, PRIORITY_META, THEME_LIST } from '../themes/themes';
import { NODE_ICON_OPTIONS, ProgressRing, renderNodeIcon } from './NodeMarkers';

export type InspectorTab = 'style' | 'structure' | 'marker' | 'note';

interface InspectorPanelProps {
  doc: MindDocument;
  selectedNode: MindNode | null;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onUpdateDoc: (patch: Partial<MindDocument>) => void;
  onUpdateNode: (id: string, updater: (node: MindNode) => MindNode) => void;
}

const LAYOUT_ITEMS: Array<{
  type: LayoutType;
  label: string;
  svg: React.ReactNode;
}> = [
  {
    type: 'mindmap',
    label: '思维导图',
    svg: (
      <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
        <rect x="16" y="8" width="10" height="8" rx="2.5" fill="currentColor" />
        <path d="M26 12C30 12 31 6 35 6H39" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M26 12C30 12 31 18 35 18H39" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 12C12 12 11 6 7 6H3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 12C12 12 11 18 7 18H3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    type: 'logic',
    label: '逻辑图',
    svg: (
      <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
        <rect x="3" y="8" width="10" height="8" rx="2.5" fill="currentColor" />
        <path d="M13 12C19 12 20 5 26 5H38" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M13 12H38" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M13 12C19 12 20 19 26 19H38" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    type: 'org',
    label: '组织架构',
    svg: (
      <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
        <rect x="15" y="2" width="12" height="6" rx="2" fill="currentColor" />
        <path d="M21 8V13M8 13H34M8 13V17M21 13V17M34 13V17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="4" y="17" width="8" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <rect x="17" y="17" width="8" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <rect x="30" y="17" width="8" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    type: 'tree',
    label: '树状大纲',
    svg: (
      <svg width="42" height="24" viewBox="0 0 42 24" fill="none">
        <rect x="4" y="2" width="14" height="5.5" rx="2" fill="currentColor" />
        <path d="M9 8V19M9 12H18M9 19H18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="18" y="9.5" width="16" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="18" y="16.5" width="14" height="4.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    ),
  },
];

const CURVE_ITEMS: Array<{ value: CurveStyle; label: string }> = [
  { value: 'tapered', label: '渐细有机' },
  { value: 'bezier', label: '平滑曲线' },
  { value: 'orthogonal', label: '圆角折线' },
];

const SHAPE_ITEMS: Array<{ value: NodeShape; label: string }> = [
  { value: 'rounded', label: '圆角' },
  { value: 'pill', label: '胶囊' },
  { value: 'underline', label: '下划线' },
  { value: 'rect', label: '方框' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  selectedNode,
  activeTab,
  onTabChange,
  onUpdateDoc,
  onUpdateNode,
}) => {
  const [tagDraft, setTagDraft] = useState('');

  const handleAddTag = () => {
    if (!selectedNode) return;
    const cleaned = tagDraft.trim().replace(/^#/, '');
    if (!cleaned) return;
    onUpdateNode(selectedNode.id, (n) => {
      const existing = n.tags ?? [];
      if (existing.includes(cleaned)) return n;
      return { ...n, tags: [...existing, cleaned] };
    });
    setTagDraft('');
  };

  return (
    <aside id="vein-inspector" className="vein-inspector" aria-label="样式与属性面板">
      <div className="inspector-tabs" role="tablist">
        {(
          [
            ['style', '样式'],
            ['structure', '结构'],
            ['marker', '标记'],
            ['note', '备注'],
          ] as Array<[InspectorTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            id={`inspector-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={`inspector-tab ${activeTab === key ? 'active' : ''}`}
            onClick={() => onTabChange(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="inspector-body">
        {activeTab === 'style' && (
          <>
            <div className="insp-group">
              <div className="insp-label">画布主题</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    id={`theme-opt-${t.id}`}
                    type="button"
                    className={`theme-option ${doc.themeId === t.id ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateDoc({
                        themeId: t.id as ThemeId,
                        curveStyle: t.defaultCurve,
                      })
                    }
                  >
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                        {t.subtitle}
                      </div>
                    </div>
                    <div className="theme-swatches">
                      <span
                        className="theme-swatch-dot"
                        style={{ background: t.canvasBg }}
                      />
                      <span
                        className="theme-swatch-dot"
                        style={{ background: t.rootBg }}
                      />
                      <span
                        className="theme-swatch-dot"
                        style={{ background: t.branchPalette[0] }}
                      />
                      <span
                        className="theme-swatch-dot"
                        style={{ background: t.branchPalette[1] }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="insp-group">
              <div className="insp-label">全局选项</div>
              <div className="toggle-row">
                <span>彩虹分支配色</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={doc.rainbowBranches}
                  className={`switch-btn ${doc.rainbowBranches ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateDoc({ rainbowBranches: !doc.rainbowBranches })
                  }
                >
                  <span className="switch-thumb" />
                </button>
              </div>
              <div className="toggle-row">
                <span>紧凑排版间距</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={doc.compactMode}
                  className={`switch-btn ${doc.compactMode ? 'on' : ''}`}
                  onClick={() => onUpdateDoc({ compactMode: !doc.compactMode })}
                >
                  <span className="switch-thumb" />
                </button>
              </div>
            </div>

            {selectedNode && (
              <div className="insp-group">
                <div className="insp-label">
                  <span>当前节点样式</span>
                  {selectedNode.style && (
                    <button
                      type="button"
                      style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                      onClick={() =>
                        onUpdateNode(selectedNode.id, (n) => ({
                          ...n,
                          style: undefined,
                        }))
                      }
                    >
                      <RotateCcw size={11} /> 恢复默认
                    </button>
                  )}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  填充色
                </div>
                <div className="swatch-row">
                  {NODE_SWATCHES.map((sw) => {
                    const active = (selectedNode.style?.fill ?? '') === sw.value;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        title={sw.name}
                        className={`color-dot-btn ${active ? 'active' : ''}`}
                        style={{
                          background: sw.value || 'transparent',
                        }}
                        onClick={() =>
                          onUpdateNode(selectedNode.id, (n) => ({
                            ...n,
                            style: {
                              ...n.style,
                              fill: sw.value || undefined,
                              textColor: sw.text || undefined,
                              borderColor: sw.border || undefined,
                            },
                          }))
                        }
                      >
                        {!sw.value && <X size={11} style={{ opacity: 0.5 }} />}
                      </button>
                    );
                  })}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  节点外形
                </div>
                <div className="insp-grid-2">
                  {SHAPE_ITEMS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={`marker-chip ${
                        selectedNode.style?.shape === item.value ? 'active' : ''
                      }`}
                      onClick={() =>
                        onUpdateNode(selectedNode.id, (n) => ({
                          ...n,
                          style: {
                            ...n.style,
                            shape:
                              n.style?.shape === item.value
                                ? undefined
                                : item.value,
                          },
                        }))
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  文字字重
                </div>
                <div className="insp-grid-2">
                  <button
                    type="button"
                    className={`marker-chip ${
                      !selectedNode.style?.fontWeight ||
                      selectedNode.style.fontWeight === 'normal'
                        ? 'active'
                        : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        style: { ...n.style, fontWeight: 'normal' },
                      }))
                    }
                  >
                    常规
                  </button>
                  <button
                    type="button"
                    className={`marker-chip ${
                      selectedNode.style?.fontWeight === 'bold' ? 'active' : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        style: { ...n.style, fontWeight: 'bold' },
                      }))
                    }
                  >
                    加粗
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'structure' && (
          <>
            <div className="insp-group">
              <div className="insp-label">思维导图结构</div>
              <div className="insp-grid-2">
                {LAYOUT_ITEMS.map((item) => (
                  <button
                    key={item.type}
                    id={`layout-opt-${item.type}`}
                    type="button"
                    className={`insp-card-btn ${
                      doc.layout === item.type ? 'active' : ''
                    }`}
                    onClick={() => onUpdateDoc({ layout: item.type })}
                  >
                    {item.svg}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="insp-group">
              <div className="insp-label">分支线条风格</div>
              <div className="insp-grid-3">
                {CURVE_ITEMS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`marker-chip ${
                      doc.curveStyle === item.value ? 'active' : ''
                    }`}
                    style={{ fontSize: 11.5 }}
                    onClick={() => onUpdateDoc({ curveStyle: item.value })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedNode && selectedNode.id !== doc.root.id && doc.layout === 'mindmap' && (
              <div className="insp-group">
                <div className="insp-label">主分支方向</div>
                <div className="insp-grid-2">
                  <button
                    type="button"
                    className={`marker-chip ${
                      selectedNode.side === 'left' ? 'active' : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        side: 'left',
                      }))
                    }
                  >
                    置于左侧
                  </button>
                  <button
                    type="button"
                    className={`marker-chip ${
                      selectedNode.side === 'right' ? 'active' : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        side: 'right',
                      }))
                    }
                  >
                    置于右侧
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'marker' && selectedNode && (
          <>
            <div className="insp-group">
              <div className="insp-label">任务待办（幕布清单）</div>
              <button
                type="button"
                className={`marker-chip ${
                  typeof selectedNode.checked === 'boolean' ? 'active' : ''
                }`}
                style={{ width: '100%', gap: 7 }}
                onClick={() =>
                  onUpdateNode(selectedNode.id, (n) => ({
                    ...n,
                    checked:
                      typeof n.checked === 'boolean' ? undefined : false,
                  }))
                }
              >
                <CheckSquare size={14} />
                {typeof selectedNode.checked === 'boolean'
                  ? '移除任务复选框'
                  : '添加任务复选框'}
              </button>
            </div>

            <div className="insp-group">
              <div className="insp-label">优先级 (Priority)</div>
              <div className="marker-grid">
                {([1, 2, 3, 4, 5] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`marker-chip ${
                      selectedNode.priority === p ? 'active' : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        priority: n.priority === p ? undefined : p,
                      }))
                    }
                  >
                    <span
                      className="priority-badge"
                      style={{
                        background: PRIORITY_META[p].bg,
                        color: PRIORITY_META[p].color,
                      }}
                    >
                      P{p}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="insp-group">
              <div className="insp-label">完成进度</div>
              <div className="marker-grid">
                {([0, 25, 50, 75, 100] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`marker-chip ${
                      selectedNode.progress === val ? 'active' : ''
                    }`}
                    style={{ gap: 4 }}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        progress: n.progress === val ? undefined : val,
                      }))
                    }
                  >
                    <ProgressRing value={val} />
                    <span style={{ fontSize: 11 }}>{val}%</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="insp-group">
              <div className="insp-label">图标贴纸</div>
              <div className="marker-grid">
                {NODE_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    title={opt.label}
                    className={`marker-chip ${
                      selectedNode.icon === opt.key ? 'active' : ''
                    }`}
                    onClick={() =>
                      onUpdateNode(selectedNode.id, (n) => ({
                        ...n,
                        icon: n.icon === opt.key ? undefined : opt.key,
                      }))
                    }
                  >
                    {renderNodeIcon(opt.key, 15)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'note' && selectedNode && (
          <>
            <div className="insp-group">
              <div className="insp-label">节点备注 / 详细描述</div>
              <textarea
                id="inspector-note-textarea"
                className="insp-textarea"
                placeholder="在此撰写详细说明、参考论据或背景（与幕布大纲下方的灰色描述实时同步）..."
                value={selectedNode.note ?? ''}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, (n) => ({
                    ...n,
                    note: e.target.value,
                  }))
                }
              />
            </div>

            <div className="insp-group">
              <div className="insp-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Tag size={12} /> 标签
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  id="inspector-tag-input"
                  type="text"
                  className="insp-input"
                  placeholder="输入标签后回车..."
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  style={{
                    border: '1px solid var(--border-medium)',
                    width: 34,
                    height: 34,
                  }}
                  onClick={handleAddTag}
                  title="添加标签"
                >
                  <Plus size={14} />
                </button>
              </div>
              {selectedNode.tags && selectedNode.tags.length > 0 && (
                <div className="tag-chip-list">
                  {selectedNode.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateNode(selectedNode.id, (n) => ({
                            ...n,
                            tags: n.tags?.filter((t) => t !== tag),
                          }))
                        }
                        aria-label={`移除标签 ${tag}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="insp-group">
              <div className="insp-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Link2 size={12} /> 超链接
                </span>
              </div>
              <input
                id="inspector-link-input"
                type="url"
                className="insp-input"
                placeholder="https://example.com"
                value={selectedNode.link ?? ''}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, (n) => ({
                    ...n,
                    link: e.target.value,
                  }))
                }
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
