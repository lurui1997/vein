import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Download,
  FileImage,
  FileJson,
  FileText,
  Keyboard,
  Network,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { MindDocument, MindNode, ThemeDefinition } from '../types/mindmap';
import {
  documentToOpml,
  downloadBlob,
  exportSvgToPng,
  markdownToNode,
  nodeToMarkdown,
  renderDocumentToSvg,
} from '../utils/exportImport';
import { searchNodes } from '../utils/tree';
import { isImportableDocument } from '../utils/importValidation';

/* ============================================================================
   1. COMMAND PALETTE & NODE SEARCH (Cmd/Ctrl + K)
   ============================================================================ */

export interface QuickAction {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteModalProps {
  doc: MindDocument;
  actions: QuickAction[];
  onJumpToNode: (id: string) => void;
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  doc,
  actions,
  onJumpToNode,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNodes = q
      ? searchNodes(doc.root, q).slice(0, 12).map((hit) => ({
          id: `node:${hit.node.id}`,
          label: hit.node.text,
          sub: hit.path.length > 0 ? hit.path.join(' / ') : '中心主题',
          hint: '定位节点',
          run: () => onJumpToNode(hit.node.id),
        }))
      : [];

    const matchedActions = actions
      .filter((a) => !q || a.label.toLowerCase().includes(q))
      .map((a) => ({
        id: `act:${a.id}`,
        label: a.label,
        sub: undefined as string | undefined,
        hint: a.hint,
        run: a.run,
      }));

    return [...matchedNodes, ...matchedActions];
  }, [doc.root, actions, query, onJumpToNode]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="cmd-card"
        role="dialog"
        aria-label="全局搜索与命令面板"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmd-input-row">
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            className="cmd-input"
            placeholder="搜索导图节点、备注、标签，或输入命令..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[activeIdx]) {
                e.preventDefault();
                items[activeIdx].run();
                onClose();
              }
            }}
          />
          <span className="kbd-hint">ESC</span>
        </div>

        <div className="cmd-list">
          {items.length === 0 ? (
            <div
              style={{
                padding: '22px 12px',
                textAlign: 'center',
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              未找到匹配的节点或命令
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`cmd-item ${idx === activeIdx ? 'active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  item.run();
                  onClose();
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.label}
                  </div>
                  {item.sub && <div className="cmd-item-sub">{item.sub}</div>}
                </div>
                {item.hint && <span className="kbd-hint">{item.hint}</span>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. EXPORT & IMPORT MODAL
   ============================================================================ */

interface ExportImportModalProps {
  doc: MindDocument;
  theme: ThemeDefinition;
  onImportMarkdown: (root: MindNode, title: string) => void;
  onImportJsonDoc: (doc: MindDocument) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  doc,
  theme,
  onImportMarkdown,
  onImportJsonDoc,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [mdText, setMdText] = useState(
    '# 新主题\n- 核心模块一\n  - 关键要点 A\n  - 关键要点 B\n- 核心模块二\n  - [ ] 待办事项'
  );
  const [exportingPng, setExportingPng] = useState(false);

  const safeName = (doc.title || 'vein-mindmap').replace(/[\\/:*?"<>|]/g, '_');

  const handleExportSvg = () => {
    const svg = renderDocumentToSvg(doc, theme);
    downloadBlob(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${safeName}.svg`
    );
    onNotify('已导出矢量 SVG 文件');
  };

  const handleExportPng = async () => {
    try {
      setExportingPng(true);
      const svg = renderDocumentToSvg(doc, theme);
      await exportSvgToPng(svg, `${safeName}.png`, 2);
      onNotify('已导出 2× 高清 PNG 图片');
    } catch {
      onNotify('PNG 导出失败，请尝试导出 SVG');
    } finally {
      setExportingPng(false);
    }
  };

  const handleExportMd = () => {
    const md = nodeToMarkdown(doc.root);
    downloadBlob(
      new Blob([md], { type: 'text/markdown;charset=utf-8' }),
      `${safeName}.md`
    );
    onNotify('已导出 Markdown 大纲');
  };

  const handleExportOpml = () => {
    const opml = documentToOpml(doc);
    downloadBlob(
      new Blob([opml], { type: 'text/xml;charset=utf-8' }),
      `${safeName}.opml`
    );
    onNotify('已导出 OPML（支持导入 XMind / 幕布）');
  };

  const handleExportJson = () => {
    const json = JSON.stringify(doc, null, 2);
    downloadBlob(
      new Blob([json], { type: 'application/json;charset=utf-8' }),
      `${safeName}.vein.json`
    );
    onNotify('已导出 Vein 无损备份文件');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      if (file.name.toLowerCase().endsWith('.json')) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          onNotify('JSON 文件格式无效');
          return;
        }
        if (!isImportableDocument(parsed)) {
          onNotify('JSON 备份缺少有效的思维导图节点结构');
          return;
        }
        onImportJsonDoc(parsed);
        onClose();
        return;
      }
      const title = file.name.replace(/\.(md|markdown|txt)$/i, '');
      const root = markdownToNode(text, title);
      onImportMarkdown(root, root.text);
      onClose();
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-label="导入与导出"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="view-switcher">
            <button
              type="button"
              className={`view-switcher-btn ${tab === 'export' ? 'active' : ''}`}
              onClick={() => setTab('export')}
            >
              <Download size={14} /> 导出作品
            </button>
            <button
              type="button"
              className={`view-switcher-btn ${tab === 'import' ? 'active' : ''}`}
              onClick={() => setTab('import')}
            >
              <Upload size={14} /> 导入大纲
            </button>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {tab === 'export' ? (
            <>
              <div className="export-grid">
                <button
                  id="export-png-btn"
                  type="button"
                  className="export-card"
                  disabled={exportingPng}
                  onClick={handleExportPng}
                >
                  <FileImage size={20} style={{ color: '#2563EB', flexShrink: 0 }} />
                  <div>
                    <div className="export-card-title">
                      {exportingPng ? '正在渲染...' : '高清图片 (PNG)'}
                    </div>
                    <div className="export-card-desc">
                      2× Retina 高清画质，保留主题背景与配色，适合分享汇报
                    </div>
                  </div>
                </button>

                <button
                  id="export-svg-btn"
                  type="button"
                  className="export-card"
                  onClick={handleExportSvg}
                >
                  <Code2 size={20} style={{ color: '#0F766E', flexShrink: 0 }} />
                  <div>
                    <div className="export-card-title">矢量图形 (SVG)</div>
                    <div className="export-card-desc">
                      无限无损缩放，适合嵌入设计稿或印刷排版
                    </div>
                  </div>
                </button>

                <button
                  id="export-md-btn"
                  type="button"
                  className="export-card"
                  onClick={handleExportMd}
                >
                  <FileText size={20} style={{ color: '#D97706', flexShrink: 0 }} />
                  <div>
                    <div className="export-card-title">Markdown 大纲 (.md)</div>
                    <div className="export-card-desc">
                      保留层级、待办状态与备注，兼容 Obsidian / Typora
                    </div>
                  </div>
                </button>

                <button
                  id="export-opml-btn"
                  type="button"
                  className="export-card"
                  onClick={handleExportOpml}
                >
                  <Network size={20} style={{ color: '#C05621', flexShrink: 0 }} />
                  <div>
                    <div className="export-card-title">OPML 2.0 (.opml)</div>
                    <div className="export-card-desc">
                      通用大纲交换格式，可直接导入 XMind 与幕布
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                className="export-card"
                style={{ width: '100%' }}
                onClick={handleExportJson}
              >
                <FileJson size={20} style={{ color: '#475569', flexShrink: 0 }} />
                <div>
                  <div className="export-card-title">Vein 无损数据备份 (.vein.json)</div>
                  <div className="export-card-desc">
                    完整保存样式、主题、图标、进度、标签与结构配置，随时导入恢复
                  </div>
                </div>
              </button>
            </>
          ) : (
            <>
              <div className="insp-group">
                <div className="insp-label">从本地文件导入 (.md / .vein.json)</div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px dashed var(--border-medium)',
                    background: 'var(--chrome-subtle)',
                    cursor: 'pointer',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Upload size={16} />
                  <span>选择 Markdown 或 .vein.json 文件</span>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt,.json"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                  />
                </label>
              </div>

              <div className="insp-group">
                <div className="insp-label">或直接粘贴 Markdown / 缩进大纲文本</div>
                <textarea
                  className="insp-textarea"
                  style={{ minHeight: 150, fontFamily: 'var(--font-mono)', fontSize: 12.5 }}
                  value={mdText}
                  onChange={(e) => setMdText(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="pill-btn primary"
                    onClick={() => {
                      const root = markdownToNode(mdText);
                      onImportMarkdown(root, root.text);
                      onClose();
                    }}
                  >
                    生成新思维导图
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. KEYBOARD SHORTCUTS CHEAT SHEET
   ============================================================================ */

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const rows: Array<[string, string]> = [
    ['添加子主题', 'Tab'],
    ['添加同级主题', 'Enter'],
    ['编辑选中节点（导图）', '双击 / F2 / Space'],
    ['大纲缩进 / 取消缩进', 'Tab / Shift + Tab'],
    ['大纲添加或编辑备注', 'Shift + Enter'],
    ['切换任务完成状态', '⌘ / Ctrl + Enter'],
    ['调整同级节点上下顺序', 'Alt + ↑ / ↓'],
    ['折叠 / 展开分支', '⌘ / Ctrl + . 或 /'],
    ['聚焦当前分支（幕布钻取）', 'F'],
    ['删除选中节点', 'Delete / Backspace'],
    ['撤销 / 重做', '⌘ / Ctrl + Z / Shift + Z'],
    ['全局搜索与命令面板', '⌘ / Ctrl + K'],
    ['画布缩放', '⌘ / Ctrl + 滚轮'],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 460 }}
        role="dialog"
        aria-label="快捷键指南"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Keyboard size={17} /> 键盘快捷键指南
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="shortcut-table">
            {rows.map(([desc, keys]) => (
              <div key={desc} className="shortcut-row">
                <span>{desc}</span>
                <span className="kbd-hint">{keys}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
