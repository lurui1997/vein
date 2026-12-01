import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Focus,
  Plus,
  Trash2,
} from 'lucide-react';
import type { MindDocument, MindNode, ThemeDefinition } from '../types/mindmap';
import {
  countNodes,
  countTasks,
  findNode,
  flattenVisibleNodes,
  getPathToNode,
} from '../utils/tree';
import { NodeMarkers } from './NodeMarkers';

interface OutlinerViewProps {
  doc: MindDocument;
  theme: ThemeDefinition;
  selectedId: string;
  focusRootId: string | null;
  onSelect: (id: string) => void;
  onUpdateText: (id: string, text: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onAddChild: (parentId: string, insertIndex?: number) => string;
  onAddSibling: (targetId: string, pos?: 'before' | 'after') => string;
  onDeleteNode: (id: string) => string;
  onIndent: (id: string) => void;
  onOutdent: (id: string, stopAtId?: string) => void;
  onMoveSibling: (id: string, dir: 'up' | 'down') => void;
  onToggleCollapse: (id: string) => void;
  onToggleCheck: (id: string, forceEnable?: boolean) => void;
  onReparent: (
    dragId: string,
    targetId: string,
    pos: 'inside' | 'before' | 'after'
  ) => void;
  onSetFocusRoot: (id: string | null) => void;
}

export const OutlinerView: React.FC<OutlinerViewProps> = ({
  doc,
  theme,
  selectedId,
  focusRootId,
  onSelect,
  onUpdateText,
  onUpdateNote,
  onAddChild,
  onAddSibling,
  onDeleteNode,
  onIndent,
  onOutdent,
  onMoveSibling,
  onToggleCollapse,
  onToggleCheck,
  onReparent,
  onSetFocusRoot,
}) => {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const noteRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const isComposingRef = useRef(false);

  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});
  const [dragState, setDragState] = useState<{
    dragId: string | null;
    overId: string | null;
    pos: 'inside' | 'before' | 'after' | null;
  }>({ dragId: null, overId: null, pos: null });

  const displayRoot = useMemo(() => {
    if (focusRootId) {
      return findNode(doc.root, focusRootId) ?? doc.root;
    }
    return doc.root;
  }, [doc.root, focusRootId]);

  const breadcrumbs = useMemo(() => {
    if (!focusRootId) return [];
    return getPathToNode(doc.root, focusRootId);
  }, [doc.root, focusRootId]);

  const visibleList = useMemo(
    () => flattenVisibleNodes(displayRoot, false),
    [displayRoot]
  );

  const totalCount = useMemo(() => countNodes(displayRoot), [displayRoot]);
  const taskStats = useMemo(() => countTasks(displayRoot), [displayRoot]);

  const focusInputById = (id: string, atEnd = true) => {
    requestAnimationFrame(() => {
      const el = inputRefs.current[id];
      if (el) {
        el.focus();
        if (atEnd) {
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      }
    });
  };

  // Keep selected node scrolled into view when clicking on Mind Map in Split mode
  useEffect(() => {
    const el = inputRefs.current[selectedId];
    if (el && document.activeElement !== el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedId]);

  const renderItem = (
    node: MindNode,
    depth: number,
    branchColor: string
  ): React.ReactNode => {
    const isSelected = selectedId === node.id;
    const hasChildren = node.children.length > 0;
    const showNote = Boolean(node.note && node.note.length > 0) || Boolean(openNoteIds[node.id]);
    const isDropTarget = dragState.overId === node.id;

    return (
      <div key={node.id} className="ol-item">
        <div
          className={[
            'ol-row',
            isSelected ? 'selected' : '',
            isDropTarget && dragState.pos ? `drop-${dragState.pos}` : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() => onSelect(node.id)}
          onDragOver={(e) => {
            if (!dragState.dragId || dragState.dragId === node.id) return;
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            const ratioY = (e.clientY - rect.top) / rect.height;
            const pos: 'inside' | 'before' | 'after' =
              ratioY < 0.28 ? 'before' : ratioY > 0.72 ? 'after' : 'inside';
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
              onReparent(dragState.dragId, node.id, dragState.pos ?? 'inside');
            }
            setDragState({ dragId: null, overId: null, pos: null });
          }}
        >
          {/* Gutter: fold chevron + Mubu focus bullet */}
          <div className="ol-gutter">
            <button
              type="button"
              className={`ol-chevron-btn ${node.collapsed ? 'is-collapsed' : ''}`}
              style={{ visibility: hasChildren ? 'visible' : 'hidden' }}
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(node.id);
              }}
              title={node.collapsed ? '展开子节点' : '折叠子节点'}
              aria-label="折叠或展开"
            >
              {node.collapsed ? (
                <ChevronRight size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>

            <button
              type="button"
              draggable
              className={`ol-bullet-btn ${node.collapsed && hasChildren ? 'has-collapsed' : ''}`}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', node.id);
                setDragState({ dragId: node.id, overId: null, pos: null });
              }}
              onDragEnd={() =>
                setDragState({ dragId: null, overId: null, pos: null })
              }
              onClick={(e) => {
                e.stopPropagation();
                onSetFocusRoot(node.id);
                onSelect(node.id);
              }}
              title="点击聚焦此分支 · 拖拽可调整层级"
              aria-label={`聚焦到 ${node.text}`}
            >
              <span
                className="ol-bullet-dot"
                style={{
                  background: doc.rainbowBranches ? branchColor : undefined,
                }}
              />
            </button>
          </div>

          {/* Content: Markers + Inline Input + Tags + Mubu Note */}
          <div className="ol-content">
            <div className="ol-line">
              <NodeMarkers
                node={node}
                onToggleCheck={() => onToggleCheck(node.id)}
              />

              <input
                ref={(el) => {
                  inputRefs.current[node.id] = el;
                }}
                type="text"
                className={`ol-text-input ${depth === 1 ? 'depth-1' : ''} ${
                  node.checked === true ? 'completed' : ''
                }`}
                value={node.text}
                placeholder="输入主题内容..."
                onFocus={() => onSelect(node.id)}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={() => {
                  isComposingRef.current = false;
                }}
                onChange={(e) => onUpdateText(node.id, e.target.value)}
                onKeyDown={(e) => {
                  if (isComposingRef.current) return;

                  if (e.key === 'Enter' && e.shiftKey) {
                    e.preventDefault();
                    setOpenNoteIds((prev) => ({ ...prev, [node.id]: true }));
                    requestAnimationFrame(() => {
                      noteRefs.current[node.id]?.focus();
                    });
                    return;
                  }

                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    onToggleCheck(node.id, true);
                    return;
                  }

                  if (e.key === 'Enter') {
                    e.preventDefault();
                    // Empty line at depth > 1 outdents cleanly (Mubu behavior)
                    if (!node.text.trim() && depth > 1) {
                      onOutdent(node.id, displayRoot.id);
                      focusInputById(node.id);
                      return;
                    }
                    // If node has visible children, Enter creates first child; otherwise next sibling
                    const createdId =
                      hasChildren && !node.collapsed
                        ? onAddChild(node.id, 0)
                        : onAddSibling(node.id, 'after');
                    focusInputById(createdId);
                    return;
                  }

                  if (e.key === 'Tab') {
                    e.preventDefault();
                    if (e.shiftKey) {
                      onOutdent(node.id, displayRoot.id);
                    } else {
                      onIndent(node.id);
                    }
                    focusInputById(node.id);
                    return;
                  }

                  if (e.key === 'Backspace' && node.text === '' && !hasChildren) {
                    e.preventDefault();
                    const idx = visibleList.findIndex((n) => n.id === node.id);
                    const prevId = idx > 0 ? visibleList[idx - 1].id : null;
                    const fallbackId = onDeleteNode(node.id);
                    focusInputById(prevId ?? fallbackId);
                    return;
                  }

                  if (e.key === 'ArrowUp' && e.altKey) {
                    e.preventDefault();
                    onMoveSibling(node.id, 'up');
                    focusInputById(node.id);
                    return;
                  }

                  if (e.key === 'ArrowDown' && e.altKey) {
                    e.preventDefault();
                    onMoveSibling(node.id, 'down');
                    focusInputById(node.id);
                    return;
                  }

                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const idx = visibleList.findIndex((n) => n.id === node.id);
                    if (idx > 0) {
                      const prevId = visibleList[idx - 1].id;
                      onSelect(prevId);
                      focusInputById(prevId);
                    }
                    return;
                  }

                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const idx = visibleList.findIndex((n) => n.id === node.id);
                    if (idx >= 0 && idx < visibleList.length - 1) {
                      const nextId = visibleList[idx + 1].id;
                      onSelect(nextId);
                      focusInputById(nextId);
                    }
                    return;
                  }

                  if ((e.metaKey || e.ctrlKey) && e.key === '.') {
                    e.preventDefault();
                    if (hasChildren) onToggleCollapse(node.id);
                  }
                }}
              />

              {node.tags && node.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  {node.tags.map((tag) => (
                    <span key={tag} className="mm-tag-pill">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {node.link?.trim() && (
                <a
                  href={node.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ol-mini-btn"
                  title={node.link}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink size={13} />
                </a>
              )}
            </div>

            {showNote && (
              <textarea
                ref={(el) => {
                  noteRefs.current[node.id] = el;
                }}
                className="ol-note-input"
                rows={Math.max(1, (node.note || '').split('\n').length)}
                placeholder="添加描述或备注（幕布笔记）..."
                value={node.note ?? ''}
                onChange={(e) => onUpdateNote(node.id, e.target.value)}
                onBlur={() => {
                  if (!node.note?.trim()) {
                    setOpenNoteIds((prev) => ({ ...prev, [node.id]: false }));
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    focusInputById(node.id);
                  }
                }}
              />
            )}
          </div>

          {/* Hover micro-actions */}
          <div className="ol-hover-tools">
            <button
              type="button"
              className="ol-mini-btn"
              title="添加/编辑备注 (Shift+Enter)"
              onClick={(e) => {
                e.stopPropagation();
                setOpenNoteIds((prev) => ({ ...prev, [node.id]: true }));
                requestAnimationFrame(() => noteRefs.current[node.id]?.focus());
              }}
            >
              <FileText size={13} />
            </button>
            <button
              type="button"
              className="ol-mini-btn"
              title="切换任务待办 (⌘/Ctrl+Enter)"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCheck(node.id, true);
              }}
            >
              <CheckSquare size={13} />
            </button>
            <button
              type="button"
              className="ol-mini-btn"
              title="聚焦此节点"
              onClick={(e) => {
                e.stopPropagation();
                onSetFocusRoot(node.id);
              }}
            >
              <Focus size={13} />
            </button>
            <button
              type="button"
              className="ol-mini-btn"
              title="删除节点"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteNode(node.id);
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Nested children with crisp guide line */}
        {hasChildren && !node.collapsed && (
          <div className="ol-children">
            {node.children.map((child) =>
              renderItem(child, depth + 1, branchColor)
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div id="vein-outliner-view" className="outliner-shell">
      <div className="outliner-sheet">
        {/* Focus breadcrumbs */}
        {focusRootId && breadcrumbs.length > 0 && (
          <nav className="outliner-breadcrumbs" aria-label="大纲聚焦面包屑">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight size={13} style={{ opacity: 0.45 }} />}
                <button
                  type="button"
                  className={`breadcrumb-btn ${
                    idx === breadcrumbs.length - 1 ? 'current' : ''
                  }`}
                  onClick={() => onSetFocusRoot(idx === 0 ? null : crumb.id)}
                >
                  {crumb.text}
                </button>
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Document / Focused Subtree Title Header */}
        <div className="outliner-doc-header">
          <h1 className="outliner-h1">
            <input
              id="outliner-root-title"
              type="text"
              className="outliner-h1-input"
              value={displayRoot.text}
              onChange={(e) => onUpdateText(displayRoot.id, e.target.value)}
              onFocus={() => onSelect(displayRoot.id)}
              placeholder="输入中心主题..."
            />
          </h1>
          <textarea
            id="outliner-root-note"
            className="outliner-root-note"
            rows={Math.max(1, (displayRoot.note || '').split('\n').length)}
            value={displayRoot.note ?? ''}
            onChange={(e) => onUpdateNote(displayRoot.id, e.target.value)}
            placeholder="添加文档摘要或背景说明..."
          />
          <div className="outliner-stats-bar">
            <span>共 {totalCount} 个节点</span>
            {taskStats.total > 0 && (
              <span>
                待办完成 {taskStats.done}/{taskStats.total}
                <span className="task-progress-track">
                  <span
                    className="task-progress-fill"
                    style={{
                      width: `${Math.round((taskStats.done / taskStats.total) * 100)}%`,
                    }}
                  />
                </span>
              </span>
            )}
            <span style={{ marginLeft: 'auto' }}>
              Enter 新建 · Tab 缩进 · Shift+Enter 备注
            </span>
          </div>
        </div>

        {/* Bullet Tree */}
        <div className="outliner-tree" role="tree">
          {displayRoot.children.map((child, idx) => {
            const branchColor =
              child.style?.branchColor ??
              theme.branchPalette[idx % theme.branchPalette.length];
            return renderItem(child, 1, branchColor);
          })}
        </div>

        <button
          id="outliner-add-node-btn"
          type="button"
          className="ol-add-root-btn"
          onClick={() => {
            const createdId = onAddChild(displayRoot.id);
            focusInputById(createdId);
          }}
        >
          <Plus size={15} /> 添加新主题
        </button>
      </div>
    </div>
  );
};
