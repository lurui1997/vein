import React, { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2 } from 'lucide-react';
import type { MindDocument } from '../types/mindmap';
import { THEMES } from '../themes/themes';
import { TEMPLATE_PRESETS, type TemplatePreset } from '../data/templates';
import { countNodes } from '../utils/tree';

interface DocumentSidebarProps {
  documents: MindDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (preset?: TemplatePreset) => void;
  onDuplicateDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  return `${Math.floor(diff / 86400_000)} 天前`;
}

export const DocumentSidebar: React.FC<DocumentSidebarProps> = ({
  documents,
  activeDocId,
  onSelectDoc,
  onCreateDoc,
  onDuplicateDoc,
  onDeleteDoc,
}) => {
  const [query, setQuery] = useState('');

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? documents.filter((d) => d.title.toLowerCase().includes(q))
      : documents;
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [documents, query]);

  return (
    <aside id="vein-sidebar" className="vein-sidebar" aria-label="文档列表">
      <div className="sidebar-top">
        <button
          id="sidebar-new-doc-btn"
          type="button"
          className="sidebar-new-btn"
          onClick={() => onCreateDoc(TEMPLATE_PRESETS[0])}
        >
          <Plus size={15} /> 新建思维导图
        </button>

        <div className="sidebar-search">
          <Search size={13} />
          <input
            type="text"
            placeholder="搜索文档..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜索文档"
          />
        </div>
      </div>

      <div className="sidebar-section-label">
        我的文档 ({documents.length})
      </div>

      <div className="sidebar-list">
        {filteredDocs.map((doc) => {
          const theme = THEMES[doc.themeId] ?? THEMES.paper;
          const total = countNodes(doc.root);
          const isActive = doc.id === activeDocId;
          return (
            <div
              key={doc.id}
              className={`doc-item ${isActive ? 'active' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => onSelectDoc(doc.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDoc(doc.id);
                }
              }}
            >
              <span
                className="doc-item-dot"
                style={{ background: theme.branchPalette[0] }}
              />
              <div className="doc-item-meta">
                <div className="doc-item-title">{doc.title || '未命名导图'}</div>
                <div className="doc-item-sub">
                  {total} 节点 · {formatRelativeTime(doc.updatedAt)}
                </div>
              </div>
              <div className="doc-item-actions">
                <button
                  type="button"
                  className="doc-item-action-btn"
                  title="创建副本"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicateDoc(doc.id);
                  }}
                >
                  <Copy size={12} />
                </button>
                {documents.length > 1 && (
                  <button
                    type="button"
                    className="doc-item-action-btn danger"
                    title="删除文档"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteDoc(doc.id);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="sidebar-templates">
        <div className="sidebar-section-label" style={{ paddingLeft: 6, paddingTop: 2 }}>
          场景模板
        </div>
        {TEMPLATE_PRESETS.slice(1).map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="template-chip"
            onClick={() => onCreateDoc(preset)}
          >
            <span className="template-chip-name">{preset.name}</span>
            <span className="template-chip-desc">{preset.desc}</span>
          </button>
        ))}
      </div>
    </aside>
  );
};
