import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Download,
  Keyboard,
  ListTree,
  Network,
  PanelLeft,
  PanelRight,
  Redo2,
  Search,
  Undo2,
} from 'lucide-react';
import type { MindDocument, MindNode, ViewMode } from './types/mindmap';
import { THEMES } from './themes/themes';
import {
  createStarterDocuments,
  type TemplatePreset,
} from './data/templates';
import {
  addChildNode,
  addSiblingNode,
  cloneSubtree,
  createId,
  createNode,
  deleteNode,
  findNode,
  findNodeWithParent,
  flattenVisibleNodes,
  indentNode,
  moveNodeSibling,
  outdentNode,
  reparentNode,
  setCollapseAll,
  updateNode,
} from './utils/tree';
import { DocumentSidebar } from './components/DocumentSidebar';
import {
  InspectorPanel,
  type InspectorTab,
} from './components/InspectorPanel';
import { MindMapCanvas } from './components/MindMapCanvas';
import { OutlinerView } from './components/OutlinerView';
import {
  CommandPaletteModal,
  ExportImportModal,
  ShortcutsModal,
  type QuickAction,
} from './components/Modals';
import { isImportableDocument } from './utils/importValidation';

const STORAGE_DOCS_KEY = 'vein_documents_v1';
const STORAGE_ACTIVE_KEY = 'vein_active_doc_v1';

function loadInitialDocuments(): MindDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MindDocument[];
      if (Array.isArray(parsed)) {
        // Drop stored documents that no longer have a usable tree instead of rendering them.
        const valid = parsed.filter((doc) => isImportableDocument(doc));
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // Fallback to starter documents
  }
  return createStarterDocuments();
}

export function App() {
  const [documents, setDocuments] = useState<MindDocument[]>(loadInitialDocuments);
  const [activeDocId, setActiveDocId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
    const docs = loadInitialDocuments();
    if (saved && docs.some((d) => d.id === saved)) return saved;
    return docs[0].id;
  });

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId]
  );

  const activeTheme = THEMES[activeDoc.themeId] ?? THEMES.paper;

  const [viewMode, setViewMode] = useState<ViewMode>('mindmap');
  const [showSidebar, setShowSidebar] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('style');
  const [splitRatio, setSplitRatio] = useState(40); // percentage for left outliner pane
  const [isResizingSplit, setIsResizingSplit] = useState(false);

  const [selectedId, setSelectedId] = useState<string>(activeDoc.root.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [focusRootId, setFocusRootId] = useState<string | null>(null);

  const [presenting, setPresenting] = useState(false);
  const [presentIndex, setPresentIndex] = useState(0);

  const [showCmdPalette, setShowCmdPalette] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const clipboardRef = useRef<MindNode | null>(null);
  const historyRef = useRef<{ past: MindNode[]; future: MindNode[] }>({
    past: [],
    future: [],
  });
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const syncHistoryState = useCallback(() => {
    setHistoryState({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);
  const toastTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(documents));
      localStorage.setItem(STORAGE_ACTIVE_KEY, activeDoc.id);
    } catch {
      // Ignore quota errors
    }
  }, [documents, activeDoc.id]);

  // Apply light/dark chrome mode to root element
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme-mode',
      activeTheme.isDark ? 'dark' : 'light'
    );
  }, [activeTheme.isDark]);

  // Keep selectedId valid when switching docs or mutating tree
  const selectedNode = useMemo(
    () => findNode(activeDoc.root, selectedId) ?? activeDoc.root,
    [activeDoc.root, selectedId]
  );

  // Presentation order based on current focus root
  const presentOrder = useMemo(() => {
    const startNode =
      (focusRootId ? findNode(activeDoc.root, focusRootId) : null) ??
      activeDoc.root;
    return flattenVisibleNodes(startNode, true);
  }, [activeDoc.root, focusRootId]);

  const mutateRoot = useCallback(
    (
      updater: (root: MindNode) => MindNode,
      options?: { recordHistory?: boolean; syncTitle?: boolean }
    ) => {
      const recordHistory = options?.recordHistory ?? true;
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDoc.id) return d;
          const nextRoot = updater(d.root);
          if (nextRoot === d.root) return d;
          if (recordHistory) {
            historyRef.current.past = [
              ...historyRef.current.past.slice(-79),
              d.root,
            ];
            historyRef.current.future = [];
            syncHistoryState();
          }
          return {
            ...d,
            title:
              options?.syncTitle !== false && nextRoot.text !== d.root.text
                ? nextRoot.text || d.title
                : d.title,
            root: nextRoot,
            updatedAt: Date.now(),
          };
        })
      );
    },
    [activeDoc.id]
  );

  const updateActiveDocMeta = useCallback(
    (patch: Partial<MindDocument>) => {
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDoc.id) return d;
          const next: MindDocument = { ...d, ...patch, updatedAt: Date.now() };
          if (patch.title !== undefined && patch.title !== d.root.text) {
            next.root = { ...d.root, text: patch.title };
          }
          return next;
        })
      );
    },
    [activeDoc.id]
  );

  const handleUndo = useCallback(() => {
    const past = historyRef.current.past;
    if (past.length === 0) return;
    const previousRoot = past[past.length - 1];
    historyRef.current.past = past.slice(0, -1);
    historyRef.current.future = [activeDoc.root, ...historyRef.current.future];
    syncHistoryState();
    mutateRoot(() => previousRoot, { recordHistory: false });
    notify('已撤销');
  }, [activeDoc.root, mutateRoot, notify]);

  const handleRedo = useCallback(() => {
    const future = historyRef.current.future;
    if (future.length === 0) return;
    const nextRoot = future[0];
    historyRef.current.future = future.slice(1);
    historyRef.current.past = [...historyRef.current.past, activeDoc.root];
    syncHistoryState();
    mutateRoot(() => nextRoot, { recordHistory: false });
    notify('已重做');
  }, [activeDoc.root, mutateRoot, notify]);

  // Tree actions
  const handleSelectDoc = useCallback((docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    historyRef.current = { past: [], future: [] };
    syncHistoryState();
    setActiveDocId(docId);
    setSelectedId(target.root.id);
    setEditingId(null);
    setFocusRootId(null);
    setPresenting(false);
  }, [documents]);

  const handleCreateDoc = useCallback(
    (preset?: TemplatePreset) => {
      const nextDoc = preset
        ? preset.create()
        : {
            id: createId('doc'),
            title: '未命名思维导图',
            layout: 'mindmap' as const,
            themeId: 'paper' as const,
            curveStyle: 'tapered' as const,
            rainbowBranches: true,
            compactMode: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            root: createNode('中心主题', {
              children: [createNode('分支主题 1'), createNode('分支主题 2')],
            }),
          };
      setDocuments((prev) => [nextDoc, ...prev]);
      historyRef.current = { past: [], future: [] };
      syncHistoryState();
      setActiveDocId(nextDoc.id);
      setSelectedId(nextDoc.root.id);
      setFocusRootId(null);
      setPresenting(false);
      notify(`已创建「${nextDoc.title}」`);
    },
    [notify]
  );

  const handleDuplicateDoc = useCallback(
    (docId: string) => {
      const source = documents.find((d) => d.id === docId);
      if (!source) return;
      const now = Date.now();
      const copy: MindDocument = {
        ...source,
        id: createId('doc'),
        title: `${source.title} (副本)`,
        root: cloneSubtree(source.root, true),
        createdAt: now,
        updatedAt: now,
      };
      setDocuments((prev) => [copy, ...prev]);
      setActiveDocId(copy.id);
      setSelectedId(copy.root.id);
      notify('已创建文档副本');
    },
    [documents, notify]
  );

  const handleDeleteDoc = useCallback(
    (docId: string) => {
      if (documents.length <= 1) return;
      const remaining = documents.filter((d) => d.id !== docId);
      setDocuments(remaining);
      if (activeDocId === docId) {
        setActiveDocId(remaining[0].id);
        setSelectedId(remaining[0].root.id);
        setFocusRootId(null);
      }
      notify('已删除文档');
    },
    [documents, activeDocId, notify]
  );

  const handleAddChild = useCallback(
    (parentId: string, insertIndex?: number, startEdit = true): string => {
      const created = createNode('');
      mutateRoot((root) => addChildNode(root, parentId, created, insertIndex));
      setSelectedId(created.id);
      if (startEdit && viewMode !== 'outliner') {
        setEditingId(created.id);
      }
      return created.id;
    },
    [mutateRoot, viewMode]
  );

  const handleAddSibling = useCallback(
    (
      targetId: string,
      position: 'before' | 'after' = 'after',
      startEdit = true
    ): string => {
      const created = createNode('');
      mutateRoot((root) => addSiblingNode(root, targetId, created, position));
      setSelectedId(created.id);
      if (startEdit && viewMode !== 'outliner') {
        setEditingId(created.id);
      }
      return created.id;
    },
    [mutateRoot, viewMode]
  );

  const handleDeleteNode = useCallback(
    (targetId: string): string => {
      if (targetId === activeDoc.root.id) return activeDoc.root.id;
      let nextSel = activeDoc.root.id;
      mutateRoot((root) => {
        const res = deleteNode(root, targetId);
        nextSel = res.nextSelectedId;
        return res.root;
      });
      if (focusRootId === targetId) setFocusRootId(null);
      setSelectedId(nextSel);
      setEditingId(null);
      return nextSel;
    },
    [activeDoc.root.id, focusRootId, mutateRoot]
  );

  const handleUpdateText = useCallback(
    (id: string, text: string) => {
      mutateRoot((root) => updateNode(root, id, (n) => ({ ...n, text })));
    },
    [mutateRoot]
  );

  const handleCommitCanvasEdit = useCallback(
    (id: string, draft: string) => {
      const finalText = draft.trim() || '分支主题';
      const existing = findNode(activeDoc.root, id);
      const isInitialName = existing?.text === '';
      mutateRoot(
        (root) =>
          updateNode(root, id, (n) =>
            n.text === finalText ? n : { ...n, text: finalText }
          ),
        { recordHistory: !isInitialName }
      );
      setEditingId(null);
    },
    [activeDoc.root, mutateRoot]
  );

  const handleToggleCollapse = useCallback(
    (id: string) => {
      mutateRoot((root) =>
        updateNode(root, id, (n) =>
          n.children.length > 0 ? { ...n, collapsed: !n.collapsed } : n
        )
      );
    },
    [mutateRoot]
  );

  const handleToggleCheck = useCallback(
    (id: string, forceEnable = false) => {
      mutateRoot((root) =>
        updateNode(root, id, (n) => {
          if (typeof n.checked === 'boolean') {
            return { ...n, checked: !n.checked };
          }
          if (forceEnable) {
            return { ...n, checked: false };
          }
          return n;
        })
      );
    },
    [mutateRoot]
  );

  const handleTogglePresent = useCallback(() => {
    setPresenting((prev) => {
      if (!prev) {
        const idx = presentOrder.findIndex((n) => n.id === selectedId);
        setPresentIndex(idx >= 0 ? idx : 0);
        setShowSidebar(false);
        setShowInspector(false);
        setEditingId(null);
        if (viewMode === 'outliner') setViewMode('mindmap');
        notify('进入演说模式 · 使用 ← → 键逐节点演示');
        return true;
      }
      return false;
    });
  }, [presentOrder, selectedId, viewMode, notify]);

  const handlePresentStep = useCallback(
    (delta: number) => {
      setPresentIndex((idx) => {
        const next = Math.max(0, Math.min(presentOrder.length - 1, idx + delta));
        if (presentOrder[next]) {
          setSelectedId(presentOrder[next].id);
        }
        return next;
      });
    },
    [presentOrder]
  );

  // Split-view horizontal divider resize
  useEffect(() => {
    if (!isResizingSplit) return;
    const onMove = (e: MouseEvent) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.max(24, Math.min(72, pct)));
    };
    const onUp = () => setIsResizingSplit(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isResizingSplit]);

  // Global keyboard shortcuts (Canvas navigation, Undo/Redo, Copy/Paste, Command Palette)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      // Global Cmd/Ctrl+K command palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmdPalette((v) => !v);
        return;
      }

      // Global Undo / Redo (when not inside a native text field)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTextInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !isTextInput) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (showCmdPalette || showExportModal || showShortcutsModal) {
        if (e.key === 'Escape') {
          setShowCmdPalette(false);
          setShowExportModal(false);
          setShowShortcutsModal(false);
        }
        return;
      }

      if (presenting) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setPresenting(false);
        } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          handlePresentStep(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePresentStep(-1);
        }
        return;
      }

      if (isTextInput || editingId) return;

      // Mind Map Canvas keyboard-first workflow
      if (e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal(true);
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        handleAddChild(selectedId);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.metaKey || e.ctrlKey) {
          handleToggleCheck(selectedId, true);
        } else {
          handleAddSibling(selectedId, e.shiftKey ? 'before' : 'after');
        }
        return;
      }

      if (e.key === 'F2' || e.key === ' ') {
        e.preventDefault();
        setEditingId(selectedId);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteNode(selectedId);
        return;
      }

      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === '.')) {
        e.preventDefault();
        handleToggleCollapse(selectedId);
        return;
      }

      if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (focusRootId === selectedId || selectedId === activeDoc.root.id) {
          setFocusRootId(null);
        } else {
          setFocusRootId(selectedId);
        }
        return;
      }

      if (e.key === 'Escape' && focusRootId) {
        e.preventDefault();
        setFocusRootId(null);
        return;
      }

      // Copy / Cut / Paste subtree
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        const node = findNode(activeDoc.root, selectedId);
        if (node) {
          clipboardRef.current = cloneSubtree(node, true);
          notify('已复制节点分支');
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'x') {
        if (selectedId !== activeDoc.root.id) {
          const node = findNode(activeDoc.root, selectedId);
          if (node) {
            clipboardRef.current = cloneSubtree(node, true);
            handleDeleteNode(selectedId);
            notify('已剪切节点分支');
          }
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current) {
          e.preventDefault();
          const pasted = cloneSubtree(clipboardRef.current, true);
          mutateRoot((root) => addChildNode(root, selectedId, pasted));
          setSelectedId(pasted.id);
          notify('已粘贴分支');
        }
        return;
      }

      // Reorder siblings with Alt + ArrowUp / ArrowDown
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        mutateRoot((root) =>
          moveNodeSibling(root, selectedId, e.key === 'ArrowUp' ? 'up' : 'down')
        );
        return;
      }

      // Spatial navigation with Arrow keys
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const info = findNodeWithParent(activeDoc.root, selectedId);
        if (!info) return;

        if (e.key === 'ArrowUp' && info.parent) {
          if (info.index > 0) setSelectedId(info.parent.children[info.index - 1].id);
        } else if (e.key === 'ArrowDown' && info.parent) {
          if (info.index < info.parent.children.length - 1) {
            setSelectedId(info.parent.children[info.index + 1].id);
          }
        } else if (e.key === 'ArrowRight') {
          if (info.node.children.length > 0 && !info.node.collapsed) {
            setSelectedId(info.node.children[0].id);
          }
        } else if (e.key === 'ArrowLeft') {
          if (info.parent && info.node.id !== focusRootId) {
            setSelectedId(info.parent.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDoc.root,
    editingId,
    focusRootId,
    handleAddChild,
    handleAddSibling,
    handleDeleteNode,
    handlePresentStep,
    handleRedo,
    handleToggleCheck,
    handleToggleCollapse,
    handleUndo,
    mutateRoot,
    notify,
    presenting,
    selectedId,
    showCmdPalette,
    showExportModal,
    showShortcutsModal,
  ]);

  // Quick actions for Command Palette
  const quickActions: QuickAction[] = useMemo(
    () => [
      {
        id: 'view-mindmap',
        label: '切换至「思维导图」视图',
        hint: 'XMind',
        run: () => setViewMode('mindmap'),
      },
      {
        id: 'view-split',
        label: '切换至「分屏联动」视图',
        hint: '双栏',
        run: () => setViewMode('split'),
      },
      {
        id: 'view-outliner',
        label: '切换至「大纲笔记」视图',
        hint: '幕布',
        run: () => setViewMode('outliner'),
      },
      {
        id: 'layout-mindmap',
        label: '结构：双向平衡思维导图',
        run: () => updateActiveDocMeta({ layout: 'mindmap' }),
      },
      {
        id: 'layout-logic',
        label: '结构：向右逻辑图',
        run: () => updateActiveDocMeta({ layout: 'logic' }),
      },
      {
        id: 'layout-org',
        label: '结构：组织架构图',
        run: () => updateActiveDocMeta({ layout: 'org' }),
      },
      {
        id: 'layout-tree',
        label: '结构：树状大纲图',
        run: () => updateActiveDocMeta({ layout: 'tree' }),
      },
      {
        id: 'theme-ink',
        label: '切换夜间主题「简黑专注」',
        run: () => updateActiveDocMeta({ themeId: 'ink', curveStyle: 'tapered' }),
      },
      {
        id: 'theme-paper',
        label: '切换日间主题「素纸经典」',
        run: () => updateActiveDocMeta({ themeId: 'paper', curveStyle: 'tapered' }),
      },
      {
        id: 'present',
        label: '开始演说模式（逐节点演示）',
        run: handleTogglePresent,
      },
      {
        id: 'expand-all',
        label: '展开全部节点',
        run: () => mutateRoot((r) => setCollapseAll(r, false)),
      },
      {
        id: 'collapse-all',
        label: '折叠全部次级分支',
        run: () => mutateRoot((r) => setCollapseAll(r, true)),
      },
      {
        id: 'export',
        label: '导出 PNG / SVG / Markdown / OPML',
        run: () => setShowExportModal(true),
      },
    ],
    [handleTogglePresent, mutateRoot, updateActiveDocMeta]
  );

  const { canUndo, canRedo } = historyState;

  return (
    <div className="vein-app">
      {/* Studio Top Bar */}
      <header className="vein-header">
        <div className="vein-header-left">
          <button
            id="toggle-sidebar-btn"
            type="button"
            className={`icon-btn ${showSidebar ? 'active' : ''}`}
            onClick={() => setShowSidebar((v) => !v)}
            title="文档库"
            aria-label="展开或收起文档列表"
          >
            <PanelLeft size={17} />
          </button>

          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
                <rect width="64" height="64" rx="16" fill="#1C2026" />
                <path d="M18 32C24 32 27 20 34 20H46" stroke="#64B58D" strokeWidth="4" strokeLinecap="round" />
                <path d="M18 32H46" stroke="#5CA8D6" strokeWidth="4" strokeLinecap="round" />
                <path d="M18 32C24 32 27 44 34 44H46" stroke="#E08A5E" strokeWidth="4" strokeLinecap="round" />
                <circle cx="18" cy="32" r="6" fill="#FAF9F6" />
                <circle cx="46" cy="20" r="4" fill="#64B58D" />
                <circle cx="46" cy="32" r="4" fill="#5CA8D6" />
                <circle cx="46" cy="44" r="4" fill="#E08A5E" />
              </svg>
            </span>
            <span>Vein</span>
          </div>

          <div className="header-divider" />

          {viewMode === 'mindmap' && (
            <h1
              style={{
                position: 'absolute',
                width: 1,
                height: 1,
                overflow: 'hidden',
                clip: 'rect(0,0,0,0)',
                whiteSpace: 'nowrap',
              }}
            >
              {activeDoc.title} — Vein 思维导图
            </h1>
          )}

          <input
            id="header-doc-title"
            type="text"
            className="doc-title-input"
            value={activeDoc.title}
            onChange={(e) => updateActiveDocMeta({ title: e.target.value })}
            aria-label="文档标题"
          />

          <div className="header-divider" />

          <button
            id="undo-btn"
            type="button"
            className="icon-btn"
            disabled={!canUndo}
            onClick={handleUndo}
            title="撤销 (⌘Z)"
            aria-label="撤销"
          >
            <Undo2 size={16} />
          </button>
          <button
            id="redo-btn"
            type="button"
            className="icon-btn"
            disabled={!canRedo}
            onClick={handleRedo}
            title="重做 (⌘⇧Z)"
            aria-label="重做"
          >
            <Redo2 size={16} />
          </button>

          <span className="save-badge" title="所有修改已自动保存在本地浏览器">
            <span className="save-dot" /> 已保存
          </span>
        </div>

        {/* Center Segmented View Switcher */}
        <nav className="view-switcher" aria-label="视图切换">
          <button
            id="view-mode-mindmap"
            type="button"
            className={`view-switcher-btn ${viewMode === 'mindmap' ? 'active' : ''}`}
            onClick={() => setViewMode('mindmap')}
          >
            <Network size={14} /> 思维导图
          </button>
          <button
            id="view-mode-split"
            type="button"
            className={`view-switcher-btn ${viewMode === 'split' ? 'active' : ''}`}
            onClick={() => setViewMode('split')}
          >
            <Columns2 size={14} /> 分屏联动
          </button>
          <button
            id="view-mode-outliner"
            type="button"
            className={`view-switcher-btn ${viewMode === 'outliner' ? 'active' : ''}`}
            onClick={() => setViewMode('outliner')}
          >
            <ListTree size={14} /> 大纲笔记
          </button>
        </nav>

        {/* Right Actions */}
        <div className="vein-header-right">
          <button
            id="open-command-btn"
            type="button"
            className="pill-btn"
            onClick={() => setShowCmdPalette(true)}
            title="搜索节点与命令 (⌘K)"
          >
            <Search size={14} />
            <span className="kbd-hint">⌘K</span>
          </button>

          <button
            id="open-shortcuts-btn"
            type="button"
            className="icon-btn"
            onClick={() => setShowShortcutsModal(true)}
            title="键盘快捷键 (?)"
            aria-label="查看快捷键"
          >
            <Keyboard size={16} />
          </button>

          <button
            id="open-export-btn"
            type="button"
            className="pill-btn accent-outline"
            onClick={() => setShowExportModal(true)}
          >
            <Download size={14} /> 导入 / 导出
          </button>

          <button
            id="toggle-inspector-btn"
            type="button"
            className={`icon-btn ${showInspector ? 'active' : ''}`}
            onClick={() => setShowInspector((v) => !v)}
            title="样式与属性面板"
            aria-label="展开或收起样式面板"
          >
            <PanelRight size={17} />
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="vein-body">
        {showSidebar && (
          <DocumentSidebar
            documents={documents}
            activeDocId={activeDoc.id}
            onSelectDoc={handleSelectDoc}
            onCreateDoc={handleCreateDoc}
            onDuplicateDoc={handleDuplicateDoc}
            onDeleteDoc={handleDeleteDoc}
          />
        )}

        <main ref={stageRef} className="vein-stage">
          {(viewMode === 'outliner' || viewMode === 'split') && (
            <div
              className="split-pane"
              style={{
                width: viewMode === 'split' ? `${splitRatio}%` : '100%',
              }}
            >
              <OutlinerView
                doc={activeDoc}
                theme={activeTheme}
                selectedId={selectedId}
                focusRootId={focusRootId}
                onSelect={setSelectedId}
                onUpdateText={handleUpdateText}
                onUpdateNote={(id, note) =>
                  mutateRoot((root) =>
                    updateNode(root, id, (n) => ({ ...n, note }))
                  )
                }
                onAddChild={(parentId, idx) =>
                  handleAddChild(parentId, idx, false)
                }
                onAddSibling={(targetId, pos) =>
                  handleAddSibling(targetId, pos, false)
                }
                onDeleteNode={handleDeleteNode}
                onIndent={(id) => mutateRoot((r) => indentNode(r, id))}
                onOutdent={(id, stopAt) =>
                  mutateRoot((r) => outdentNode(r, id, stopAt))
                }
                onMoveSibling={(id, dir) =>
                  mutateRoot((r) => moveNodeSibling(r, id, dir))
                }
                onToggleCollapse={handleToggleCollapse}
                onToggleCheck={handleToggleCheck}
                onReparent={(dragId, targetId, pos) =>
                  mutateRoot((r) => reparentNode(r, dragId, targetId, pos))
                }
                onSetFocusRoot={setFocusRootId}
              />
            </div>
          )}

          {viewMode === 'split' && (
            <div
              className={`split-resizer ${isResizingSplit ? 'dragging' : ''}`}
              onMouseDown={() => setIsResizingSplit(true)}
              title="拖动调整分屏宽度"
            />
          )}

          {(viewMode === 'mindmap' || viewMode === 'split') && (
            <div
              className="split-pane"
              style={{
                flex: 1,
              }}
            >
              <MindMapCanvas
                doc={activeDoc}
                theme={activeTheme}
                viewMode={viewMode === 'split' ? 'split' : 'mindmap'}
                selectedId={selectedId}
                editingId={editingId}
                focusRootId={focusRootId}
                presenting={presenting}
                presentOrder={presentOrder}
                presentIndex={presentIndex}
                onSelect={setSelectedId}
                onStartEdit={setEditingId}
                onCommitEdit={handleCommitCanvasEdit}
                onCancelEdit={() => setEditingId(null)}
                onAddChild={(parentId) => handleAddChild(parentId)}
                onAddSibling={(targetId) => handleAddSibling(targetId)}
                onToggleCollapse={handleToggleCollapse}
                onToggleCheck={(id) => handleToggleCheck(id, false)}
                onReparent={(dragId, targetId, pos) =>
                  mutateRoot((r) => reparentNode(r, dragId, targetId, pos))
                }
                onSetFocusRoot={setFocusRootId}
                onTogglePresent={handleTogglePresent}
                onPresentStep={handlePresentStep}
                onExpandAll={(collapsed) =>
                  mutateRoot((r) => setCollapseAll(r, collapsed))
                }
                onOpenNoteInspector={(id) => {
                  setSelectedId(id);
                  setShowInspector(true);
                  setInspectorTab('note');
                }}
              />
            </div>
          )}
        </main>

        {showInspector && (
          <InspectorPanel
            doc={activeDoc}
            selectedNode={selectedNode}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            onUpdateDoc={updateActiveDocMeta}
            onUpdateNode={(id, updater) =>
              mutateRoot((root) => updateNode(root, id, updater))
            }
          />
        )}
      </div>

      {/* Modals */}
      {showCmdPalette && (
        <CommandPaletteModal
          doc={activeDoc}
          actions={quickActions}
          onJumpToNode={(id) => {
            setSelectedId(id);
            setFocusRootId(null);
          }}
          onClose={() => setShowCmdPalette(false)}
        />
      )}

      {showExportModal && (
        <ExportImportModal
          doc={activeDoc}
          theme={activeTheme}
          onImportMarkdown={(root, title) => {
            const now = Date.now();
            const imported: MindDocument = {
              id: createId('doc'),
              title: title || '导入的思维导图',
              layout: 'mindmap',
              themeId: 'paper',
              curveStyle: 'tapered',
              rainbowBranches: true,
              compactMode: false,
              createdAt: now,
              updatedAt: now,
              root,
            };
            setDocuments((prev) => [imported, ...prev]);
            setActiveDocId(imported.id);
            setSelectedId(imported.root.id);
            setFocusRootId(null);
            notify(`已导入「${imported.title}」`);
          }}
          onImportJsonDoc={(importedDoc) => {
            const now = Date.now();
            const fresh: MindDocument = {
              ...importedDoc,
              id: createId('doc'),
              root: cloneSubtree(importedDoc.root, true),
              updatedAt: now,
            };
            setDocuments((prev) => [fresh, ...prev]);
            setActiveDocId(fresh.id);
            setSelectedId(fresh.root.id);
            setFocusRootId(null);
            notify(`已恢复「${fresh.title}」`);
          }}
          onNotify={notify}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showShortcutsModal && (
        <ShortcutsModal onClose={() => setShowShortcutsModal(false)} />
      )}

      {toast && (
        <div className="vein-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
