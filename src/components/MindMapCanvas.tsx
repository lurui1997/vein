import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ExternalLink,
  FileText,
  Focus,
  GitBranchPlus,
  ListCollapse,
  Map as MapIcon,
  Maximize2,
  Minus,
  Play,
  Plus,
  PlusCircle,
  Square,
  UnfoldVertical,
} from 'lucide-react';
import type {
  LayoutNode,
  MindDocument,
  MindNode,
  ThemeDefinition,
} from '../types/mindmap';
import { buildEdgePath } from '../utils/curves';
import { computeLayout, type NodeSize } from '../utils/layout';
import { findNode, getPathToNode } from '../utils/tree';
import { NodeMarkers } from './NodeMarkers';

interface MindMapCanvasProps {
  doc: MindDocument;
  theme: ThemeDefinition;
  viewMode: 'mindmap' | 'split';
  selectedId: string;
  editingId: string | null;
  focusRootId: string | null;
  presenting: boolean;
  presentOrder: MindNode[];
  presentIndex: number;
  onSelect: (id: string) => void;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, text: string) => void;
  onCancelEdit: () => void;
  onAddChild: (parentId: string) => void;
  onAddSibling: (targetId: string) => void;
  onToggleCollapse: (id: string) => void;
  onToggleCheck: (id: string) => void;
  onReparent: (
    dragId: string,
    targetId: string,
    pos: 'inside' | 'before' | 'after'
  ) => void;
  onSetFocusRoot: (id: string | null) => void;
  onTogglePresent: () => void;
  onPresentStep: (delta: number) => void;
  onExpandAll: (collapsed: boolean) => void;
  onOpenNoteInspector: (id: string) => void;
}

export const MindMapCanvas: React.FC<MindMapCanvasProps> = ({
  doc,
  theme,
  viewMode,
  selectedId,
  editingId,
  focusRootId,
  presenting,
  presentOrder,
  presentIndex,
  onSelect,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onAddChild,
  onAddSibling,
  onToggleCollapse,
  onToggleCheck,
  onReparent,
  onSetFocusRoot,
  onTogglePresent,
  onPresentStep,
  onExpandAll,
  onOpenNoteInspector,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isComposingRef = useRef(false);

  const [measuredSizes, setMeasuredSizes] = useState<Record<string, NodeSize>>({});
  const [viewportSize, setViewportSize] = useState({ width: 960, height: 640 });
  const [transform, setTransform] = useState({ x: 480, y: 320, scale: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [editDraft, setEditDraft] = useState('');
  const [dragState, setDragState] = useState<{
    dragId: string | null;
    overId: string | null;
    pos: 'inside' | 'before' | 'after' | null;
  }>({ dragId: null, overId: null, pos: null });

  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const displayRoot = useMemo(() => {
    if (focusRootId) {
      return findNode(doc.root, focusRootId) ?? doc.root;
    }
    return doc.root;
  }, [doc.root, focusRootId]);

  const focusPath = useMemo(() => {
    if (!focusRootId) return [];
    return getPathToNode(doc.root, focusRootId);
  }, [doc.root, focusRootId]);

  const layout = useMemo(
    () =>
      computeLayout(displayRoot, doc.layout, theme, {
        rainbowBranches: doc.rainbowBranches,
        compactMode: doc.compactMode,
        measuredSizes,
      }),
    [
      displayRoot,
      doc.layout,
      doc.rainbowBranches,
      doc.compactMode,
      theme,
      measuredSizes,
    ]
  );

  // Track viewport container resize
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({
        width: el.clientWidth || 960,
        height: el.clientHeight || 640,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Measure actual DOM node sizes for pixel-exact connectors
  useLayoutEffect(() => {
    const updates: Record<string, NodeSize> = {};
    let changed = false;
    for (const ln of layout.nodes) {
      const el = nodeRefs.current[ln.id];
      if (!el) continue;
      const w = Math.ceil(el.offsetWidth);
      const h = Math.ceil(el.offsetHeight);
      const prev = measuredSizes[ln.id];
      if (!prev || Math.abs(prev.width - w) > 1 || Math.abs(prev.height - h) > 1) {
        updates[ln.id] = { width: w, height: h };
        changed = true;
      }
    }
    if (changed) {
      setMeasuredSizes((prev) => ({ ...prev, ...updates }));
    }
  }, [layout.nodes, measuredSizes, editingId, doc.compactMode, doc.themeId]);

  const fitToView = useCallback(
    (animate = false) => {
      const vw = viewportRef.current?.clientWidth || viewportSize.width;
      const vh = viewportRef.current?.clientHeight || viewportSize.height;
      const pad = 88;
      const bw = Math.max(120, layout.bounds.width);
      const bh = Math.max(80, layout.bounds.height);
      const scale = Math.max(
        0.35,
        Math.min(1.12, Math.min((vw - pad * 2) / bw, (vh - pad * 2) / bh))
      );
      const centerX = layout.bounds.minX + bw / 2;
      const centerY = layout.bounds.minY + bh / 2;
      setTransform({
        x: vw / 2 - centerX * scale,
        y: vh / 2 - centerY * scale,
        scale,
      });
      void animate;
    },
    [layout.bounds, viewportSize.height, viewportSize.width]
  );

  const centerOnNode = useCallback(
    (nodeId: string, desiredScale?: number) => {
      const ln = layout.nodeMap[nodeId];
      if (!ln) return;
      const vw = viewportRef.current?.clientWidth || viewportSize.width;
      const vh = viewportRef.current?.clientHeight || viewportSize.height;
      setTransform((prev) => {
        const nextScale = desiredScale ?? prev.scale;
        return {
          x: vw / 2 - (ln.x + ln.width / 2) * nextScale,
          y: vh / 2 - (ln.y + ln.height / 2) * nextScale,
          scale: nextScale,
        };
      });
    },
    [layout.nodeMap, viewportSize.height, viewportSize.width]
  );

  // Auto-fit ONLY when switching document, layout, or focus root (never during user pan/edit)
  const fitToViewRef = useRef(fitToView);
  useEffect(() => {
    fitToViewRef.current = fitToView;
  }, [fitToView]);

  const layoutKey = `${doc.id}:${doc.layout}:${focusRootId ?? 'root'}:${viewMode}`;
  useEffect(() => {
    const t1 = setTimeout(() => fitToViewRef.current(), 40);
    const t2 = setTimeout(() => fitToViewRef.current(), 220);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [layoutKey]);

  // Smoothly pan to active node in Presentation mode
  useEffect(() => {
    if (presenting && presentOrder[presentIndex]) {
      centerOnNode(presentOrder[presentIndex].id, 1.15);
    }
  }, [presenting, presentIndex, presentOrder, centerOnNode]);

  // Initialize edit draft when editingId changes
  useEffect(() => {
    if (editingId) {
      const target = findNode(doc.root, editingId);
      setEditDraft(target?.text ?? '');
      requestAnimationFrame(() => {
        const ta = editTextareaRef.current;
        if (ta) {
          ta.focus();
          ta.select();
          ta.style.height = 'auto';
          ta.style.height = `${ta.scrollHeight}px`;
        }
      });
    }
  }, [editingId, doc.root]);

  // Wheel zoom & trackpad pan
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (e.ctrlKey || e.metaKey) {
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      setTransform((prev) => {
        const nextScale = Math.max(0.25, Math.min(2.5, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return {
          x: cursorX - (cursorX - prev.x) * ratio,
          y: cursorY - (cursorY - prev.y) * ratio,
          scale: nextScale,
        };
      });
    } else {
      setTransform((prev) => ({
        ...prev,
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    }
  }, []);

  // Mouse pan on empty canvas
  const handlePointerDownCanvas = (e: React.MouseEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    if ((e.target as HTMLElement).closest('.mm-node, .canvas-floating-dock, .canvas-zoom-hud, .canvas-focus-bar, .present-bar')) {
      return;
    }
    if (editingId) {
      onCommitEdit(editingId, editDraft);
    }
    setIsPanning(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: transform.x,
      origY: transform.y,
    };
  };

  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      const start = panStartRef.current;
      if (!start) return;
      setTransform((prev) => ({
        ...prev,
        x: start.origX + (e.clientX - start.clientX),
        y: start.origY + (e.clientY - start.clientY),
      }));
    };
    const onUp = () => {
      setIsPanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  const zoomStep = (delta: number) => {
    const vw = viewportSize.width;
    const vh = viewportSize.height;
    setTransform((prev) => {
      const nextScale = Math.max(0.25, Math.min(2.5, prev.scale + delta));
      const ratio = nextScale / prev.scale;
      return {
        x: vw / 2 - (vw / 2 - prev.x) * ratio,
        y: vh / 2 - (vh / 2 - prev.y) * ratio,
        scale: nextScale,
      };
    });
  };

  // Determine visual styling per node
  const getNodeAppearance = (ln: LayoutNode) => {
    const { node, depth, branchColor } = ln;
    const st = node.style ?? {};
    const shape =
      st.shape ??
      (depth === 0 ? 'rounded' : depth === 1 ? 'rounded' : theme.defaultSubShape);

    let background: string = theme.subBg;
    let color: string = theme.subText;
    let borderColor: string = theme.subBorder;

    if (depth === 0) {
      background = st.fill || theme.rootBg;
      color = st.textColor || theme.rootText;
      borderColor = st.borderColor || theme.rootBorder;
    } else if (depth === 1) {
      background = st.fill || theme.mainBg;
      color = st.textColor || theme.mainText;
      borderColor =
        st.borderColor || (doc.rainbowBranches ? branchColor : theme.mainBorder);
    } else {
      background = st.fill || (shape === 'underline' ? 'transparent' : theme.subBg);
      color = st.textColor || theme.subText;
      borderColor =
        st.borderColor || (shape === 'underline' ? 'transparent' : theme.subBorder);
    }

    const isUnderline = shape === 'underline' && !st.fill && depth >= 2;

    return {
      shape,
      isUnderline,
      style: {
        left: ln.x,
        top: ln.y,
        background,
        color,
        borderColor,
        fontWeight:
          st.fontWeight === 'bold'
            ? 700
            : st.fontWeight === 'medium'
              ? 500
              : undefined,
        ['--selection-ring' as string]: theme.selectionRing,
      } as React.CSSProperties,
    };
  };

  // Minimap coordinate math
  const minimapData = useMemo(() => {
    const pad = 70;
    const minX = layout.bounds.minX - pad;
    const minY = layout.bounds.minY - pad;
    const w = Math.max(200, layout.bounds.width + pad * 2);
    const h = Math.max(140, layout.bounds.height + pad * 2);

    const viewWorldX = -transform.x / transform.scale;
    const viewWorldY = -transform.y / transform.scale;
    const viewWorldW = viewportSize.width / transform.scale;
    const viewWorldH = viewportSize.height / transform.scale;

    return { minX, minY, w, h, viewWorldX, viewWorldY, viewWorldW, viewWorldH };
  }, [layout.bounds, transform, viewportSize]);

  const handleMinimapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const worldX = minimapData.minX + rx * minimapData.w;
    const worldY = minimapData.minY + ry * minimapData.h;
    setTransform((prev) => ({
      ...prev,
      x: viewportSize.width / 2 - worldX * prev.scale,
      y: viewportSize.height / 2 - worldY * prev.scale,
    }));
  };

  const activePresentNodeId = presenting ? presentOrder[presentIndex]?.id : null;

  return (
    <div
      ref={viewportRef}
      id="vein-mindmap-viewport"
      className={`mindmap-viewport ${isPanning ? 'panning' : ''}`}
      style={{ backgroundColor: theme.canvasBg }}
      onWheel={handleWheel}
      onMouseDown={handlePointerDownCanvas}
    >
      {/* Focus mode breadcrumb bar */}
      {focusRootId && focusPath.length > 0 && (
        <div className="canvas-focus-bar" role="navigation" aria-label="聚焦路径">
          <Focus size={14} style={{ color: theme.accentColor }} />
          {focusPath.map((item, idx) => (
            <React.Fragment key={item.id}>
              {idx > 0 && (
                <ChevronRight size={13} style={{ opacity: 0.45 }} />
              )}
              <button
                type="button"
                className={`breadcrumb-btn ${idx === focusPath.length - 1 ? 'current' : ''}`}
                onClick={() =>
                  onSetFocusRoot(idx === 0 ? null : item.id)
                }
              >
                {item.text}
              </button>
            </React.Fragment>
          ))}
          <button
            type="button"
            className="breadcrumb-btn"
            style={{ color: theme.accentColor, marginLeft: 4 }}
            onClick={() => onSetFocusRoot(null)}
          >
            退出聚焦
          </button>
        </div>
      )}

      {/* Transformed infinite stage */}
      <div
        className="mindmap-world"
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
          transition: presenting ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
        }}
      >
        {/* SVG Edges Layer */}
        <svg className="mindmap-edges-svg" width="1" height="1">
          {layout.edges.map((edge) => {
            const spec = buildEdgePath(edge, doc.curveStyle, doc.layout);
            const dimmed =
              presenting &&
              activePresentNodeId &&
              edge.toId !== activePresentNodeId &&
              edge.fromId !== activePresentNodeId;
            return spec.filled ? (
              <path
                key={edge.id}
                d={spec.d}
                fill={edge.color}
                opacity={dimmed ? 0.22 : 0.94}
              />
            ) : (
              <path
                key={edge.id}
                d={spec.d}
                fill="none"
                stroke={edge.color}
                strokeWidth={spec.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={dimmed ? 0.22 : 0.92}
              />
            );
          })}
        </svg>

        {/* Interactive Nodes Layer */}
        {layout.nodes.map((ln) => {
          const { node, depth, side, branchColor, hiddenChildCount } = ln;
          const isSelected = selectedId === node.id;
          const isEditing = editingId === node.id;
          const appearance = getNodeAppearance(ln);
          const isDropTarget = dragState.overId === node.id;
          const dimmed =
            Boolean(presenting && activePresentNodeId && activePresentNodeId !== node.id);

          const edgeSideClass =
            doc.layout === 'org'
              ? 'side-down'
              : side === 'left'
                ? 'side-left'
                : 'side-right';

          const depthClass =
            depth === 0 ? 'depth-0' : depth === 1 ? 'depth-1' : 'depth-sub';

          const shapeClass = appearance.isUnderline
            ? 'shape-underline'
            : appearance.shape === 'pill'
              ? 'shape-pill'
              : appearance.shape === 'rect'
                ? 'shape-rect'
                : '';

          return (
            <div
              key={node.id}
              ref={(el) => {
                nodeRefs.current[node.id] = el;
              }}
              data-node-id={node.id}
              draggable={depth > 0 && !isEditing}
              onDragStart={(e) => {
                if (depth === 0 || isEditing) {
                  e.preventDefault();
                  return;
                }
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', node.id);
                setDragState({ dragId: node.id, overId: null, pos: null });
              }}
              onDragOver={(e) => {
                if (!dragState.dragId || dragState.dragId === node.id) return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const ratioY = (e.clientY - rect.top) / rect.height;
                let pos: 'inside' | 'before' | 'after' = 'inside';
                if (depth > 0 && ratioY < 0.24) pos = 'before';
                else if (depth > 0 && ratioY > 0.76) pos = 'after';
                setDragState((prev) =>
                  prev.overId === node.id && prev.pos === pos
                    ? prev
                    : { ...prev, overId: node.id, pos }
                );
              }}
              onDragLeave={() => {
                setDragState((prev) =>
                  prev.overId === node.id ? { ...prev, overId: null, pos: null } : prev
                );
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragState.dragId && dragState.dragId !== node.id) {
                  onReparent(
                    dragState.dragId,
                    node.id,
                    dragState.pos ?? 'inside'
                  );
                }
                setDragState({ dragId: null, overId: null, pos: null });
              }}
              onDragEnd={() =>
                setDragState({ dragId: null, overId: null, pos: null })
              }
              className={[
                'mm-node',
                depthClass,
                shapeClass,
                doc.compactMode ? 'compact' : '',
                isSelected ? 'selected' : '',
                dimmed ? 'dimmed' : '',
                isDropTarget && dragState.pos ? `drop-${dragState.pos}` : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={appearance.style}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (editingId && editingId !== node.id) {
                  onCommitEdit(editingId, editDraft);
                }
                onSelect(node.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onStartEdit(node.id);
              }}
            >
              <div className="mm-node-row">
                <NodeMarkers
                  node={node}
                  onToggleCheck={() => onToggleCheck(node.id)}
                />

                {isEditing ? (
                  <textarea
                    ref={editTextareaRef}
                    className="mm-node-editor"
                    rows={1}
                    value={editDraft}
                    onCompositionStart={() => {
                      isComposingRef.current = true;
                    }}
                    onCompositionEnd={() => {
                      isComposingRef.current = false;
                    }}
                    onChange={(e) => {
                      setEditDraft(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${e.target.scrollHeight}px`;
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (isComposingRef.current) return;
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        onCommitEdit(node.id, editDraft);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        onCancelEdit();
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        onCommitEdit(node.id, editDraft);
                        onAddChild(node.id);
                      }
                    }}
                    onBlur={() => onCommitEdit(node.id, editDraft)}
                  />
                ) : (
                  <span
                    className={`mm-node-text ${node.checked === true ? 'completed' : ''}`}
                  >
                    {node.text || '未命名主题'}
                  </span>
                )}

                {node.note?.trim() && !isEditing && (
                  <button
                    type="button"
                    className="mm-note-badge"
                    title="查看或编辑备注"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenNoteInspector(node.id);
                    }}
                  >
                    <FileText size={13} />
                  </button>
                )}

                {node.link?.trim() && !isEditing && (
                  <a
                    href={node.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mm-link-badge"
                    title={node.link}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>

              {/* Tags row */}
              {node.tags && node.tags.length > 0 && (
                <div className="mm-node-tags">
                  {node.tags.map((tag) => (
                    <span key={tag} className="mm-tag-pill">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Underline accent bar for sub-nodes */}
              {appearance.isUnderline && (
                <div
                  className="mm-node-underline-bar"
                  style={{ background: branchColor }}
                />
              )}

              {/* Hover note preview popover */}
              {node.note?.trim() && !isEditing && (
                <div className="mm-note-popover">{node.note}</div>
              )}

              {/* Collapse / Expand button */}
              {node.children.length > 0 && depth > 0 && (
                <button
                  type="button"
                  className={`mm-collapse-btn ${edgeSideClass} ${
                    node.collapsed ? '' : 'hover-only'
                  }`}
                  style={{
                    borderColor: branchColor,
                    color: node.collapsed ? '#fff' : branchColor,
                    background: node.collapsed ? branchColor : theme.surfaceBg,
                  }}
                  title={node.collapsed ? '展开分支' : '折叠分支'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(node.id);
                  }}
                >
                  {node.collapsed ? hiddenChildCount : '−'}
                </button>
              )}

              {/* Quick-add '+' child button when selected & no children */}
              {node.children.length === 0 && !isEditing && (
                <button
                  type="button"
                  className={`mm-quick-add ${edgeSideClass}`}
                  title="添加子主题 (Tab)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddChild(node.id);
                  }}
                >
                  <Plus size={12} strokeWidth={2.8} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Presentation Mode Bar */}
      {presenting ? (
        <div className="present-bar" role="toolbar" aria-label="演说模式控制">
          <button
            type="button"
            disabled={presentIndex <= 0}
            onClick={() => onPresentStep(-1)}
          >
            <ChevronLeft size={15} /> 上一节点
          </button>
          <span className="present-counter">
            {presentIndex + 1} / {presentOrder.length}
          </span>
          <button
            type="button"
            disabled={presentIndex >= presentOrder.length - 1}
            onClick={() => onPresentStep(1)}
          >
            下一节点 <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onClick={onTogglePresent}
            style={{ background: 'rgba(255,255,255,0.16)' }}
          >
            <Square size={12} fill="currentColor" /> 退出演说
          </button>
        </div>
      ) : (
        /* Bottom Floating Action Dock (XMind quick controls) */
        <div
          className={`canvas-floating-dock ${viewportSize.width < 760 ? 'compact-dock' : ''}`}
          role="toolbar"
          aria-label="节点快捷操作"
        >
          <button
            id="dock-add-child"
            type="button"
            className="dock-btn"
            onClick={() => onAddChild(selectedId)}
            title="添加子主题 (Tab)"
          >
            <GitBranchPlus size={14} /> {viewportSize.width >= 760 && '子主题'}
          </button>
          <button
            id="dock-add-sibling"
            type="button"
            className="dock-btn"
            disabled={selectedId === displayRoot.id}
            onClick={() => onAddSibling(selectedId)}
            title="添加同级主题 (Enter)"
          >
            <PlusCircle size={14} /> {viewportSize.width >= 760 && '同级'}
          </button>
          <div className="header-divider" />
          <button
            id="dock-focus"
            type="button"
            className={`dock-btn ${focusRootId ? 'active' : ''}`}
            onClick={() =>
              onSetFocusRoot(
                focusRootId === selectedId
                  ? null
                  : selectedId === doc.root.id
                    ? null
                    : selectedId
              )
            }
            disabled={!focusRootId && selectedId === doc.root.id}
            title="聚焦当前分支 (F)"
          >
            <Focus size={14} /> {viewportSize.width >= 760 && '聚焦'}
          </button>
          <button
            id="dock-present"
            type="button"
            className="dock-btn"
            onClick={onTogglePresent}
            title="开启逐节点演说模式"
          >
            <Play size={13} /> {viewportSize.width >= 760 && '演说'}
          </button>
          <div className="header-divider" />
          <button
            id="dock-expand-all"
            type="button"
            className="dock-btn"
            onClick={() => onExpandAll(false)}
            title="展开全部节点"
          >
            <UnfoldVertical size={14} />
          </button>
          <button
            id="dock-collapse-all"
            type="button"
            className="dock-btn"
            onClick={() => onExpandAll(true)}
            title="折叠全部次级分支"
          >
            <ListCollapse size={14} />
          </button>
        </div>
      )}

      {/* Bottom-Right Zoom & Minimap HUD */}
      <div className="canvas-zoom-hud">
        {showMinimap && viewportSize.width >= 540 && (
          <div className="minimap-box" title="点击跳转视图区域">
            <svg
              width="100%"
              height="100%"
              viewBox={`${minimapData.minX} ${minimapData.minY} ${minimapData.w} ${minimapData.h}`}
              preserveAspectRatio="xMidYMid meet"
              onClick={handleMinimapClick}
            >
              {layout.edges.map((e) => (
                <line
                  key={e.id}
                  x1={e.fromX}
                  y1={e.fromY}
                  x2={e.toX}
                  y2={e.toY}
                  stroke={e.color}
                  strokeWidth={Math.max(4, minimapData.w / 140)}
                  strokeOpacity={0.55}
                />
              ))}
              {layout.nodes.map((n) => (
                <rect
                  key={n.id}
                  x={n.x}
                  y={n.y}
                  width={n.width}
                  height={n.height}
                  rx={4}
                  fill={n.depth === 0 ? theme.rootBg : n.branchColor}
                  opacity={n.id === selectedId ? 1 : 0.72}
                />
              ))}
              <rect
                className="minimap-viewport-rect"
                x={minimapData.viewWorldX}
                y={minimapData.viewWorldY}
                width={minimapData.viewWorldW}
                height={minimapData.viewWorldH}
              />
            </svg>
          </div>
        )}

        <div className="zoom-bar">
          <button
            id="zoom-out-btn"
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => zoomStep(-0.15)}
            title="缩小"
          >
            <Minus size={14} />
          </button>
          <button
            id="zoom-reset-btn"
            type="button"
            className="zoom-label"
            onClick={() => fitToView()}
            title="点击适应画布"
          >
            {Math.round(transform.scale * 100)}%
          </button>
          <button
            id="zoom-in-btn"
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => zoomStep(0.15)}
            title="放大"
          >
            <Plus size={14} />
          </button>
          <div className="header-divider" />
          <button
            id="zoom-fit-btn"
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => fitToView()}
            title="适应画布"
          >
            <Maximize2 size={13} />
          </button>
          <button
            id="zoom-center-btn"
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => centerOnNode(displayRoot.id, 1)}
            title="回到中心主题"
          >
            <Crosshair size={14} />
          </button>
          <button
            id="toggle-minimap-btn"
            type="button"
            className={`icon-btn ${showMinimap ? 'active' : ''}`}
            style={{ width: 28, height: 28 }}
            onClick={() => setShowMinimap((v) => !v)}
            title="显示/隐藏缩略图"
          >
            <MapIcon size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
