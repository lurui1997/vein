import type {
  LayoutResult,
  MindDocument,
  MindNode,
  ThemeDefinition,
} from '../types/mindmap';
import { PRIORITY_META } from '../themes/themes';
import { buildEdgePath } from './curves';
import { computeLayout } from './layout';
import { createId } from './tree';

// XML 1.0 cannot represent most C0 control characters, even as character references.
function stripInvalidXmlChars(str: string): string {
  return str
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
}

function escapeXml(str: string): string {
  return stripInvalidXmlChars(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeXmlAttribute(str: string): string {
  return escapeXml(str)
    .replace(/\t/g, '&#9;')
    .replace(/\n/g, '&#10;')
    .replace(/\r/g, '&#13;');
}

export function nodeToMarkdown(root: MindNode): string {
  const lines: string[] = [];
  lines.push(`# ${(root.text || '未命名思维导图').replace(/\r\n?|\n/g, ' ')}`);
  if (root.note?.trim()) {
    lines.push(`> ${root.note.trim().replace(/\r\n?/g, '\n').replace(/\n/g, '\n> ')}`);
  }
  lines.push('');

  const walk = (node: MindNode, depth: number) => {
    const indent = '  '.repeat(Math.max(0, depth - 1));
    const check =
      typeof node.checked === 'boolean' ? (node.checked ? '[x] ' : '[ ] ') : '';
    const prio = node.priority ? `[P${node.priority}] ` : '';
    const tags =
      node.tags && node.tags.length > 0
        ? ` ${node.tags.map((t) => `#${t}`).join(' ')}`
        : '';
    lines.push(`${indent}- ${check}${prio}${node.text.replace(/\r\n?|\n/g, ' ')}${tags}`);
    if (node.note?.trim()) {
      for (const noteLine of node.note.trim().split(/\r\n?|\n/)) {
        lines.push(`${indent}  > ${noteLine}`);
      }
    }
    for (const child of node.children) {
      walk(child, depth + 1);
    }
  };

  for (const child of root.children) {
    walk(child, 1);
  }
  return lines.join('\n').trim() + '\n';
}

export function markdownToNode(markdown: string, fallbackTitle = '导入的思维导图'): MindNode {
  const rawLines = markdown.replace(/\r\n?/g, '\n').split('\n');
  let rootTitle = fallbackTitle;
  const root: MindNode = {
    id: createId('root'),
    text: rootTitle,
    children: [],
  };

  interface StackItem {
    level: number;
    node: MindNode;
  }

  const stack: StackItem[] = [{ level: -1, node: root }];
  let hasRootHeading = false;
  let sectionLevel = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Blockquote note attached to the most recent node
    if (trimmed.startsWith('>')) {
      const noteText = trimmed.replace(/^>\s?/, '');
      const current = stack[stack.length - 1]?.node;
      if (current) {
        current.note = current.note ? `${current.note}\n${noteText}` : noteText;
      }
      continue;
    }

    // Markdown heading (#, ##, ###)
    const headingMatch = rawLine.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const headingLevel = headingMatch[1].length;
      const content = headingMatch[2].trim();
      if (headingLevel === 1 && !hasRootHeading && root.children.length === 0) {
        root.text = content;
        hasRootHeading = true;
        continue;
      }
      const level = headingLevel - 1;
      const newNode = parseLineToNode(content);
      while (stack.length > 1 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }
      stack[stack.length - 1].node.children.push(newNode);
      stack.push({ level, node: newNode });
      sectionLevel = level;
      continue;
    }

    // Bullet or numbered list item
    const listMatch = rawLine.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const spaces = listMatch[1].replace(/\t/g, '  ').length;
      const level = sectionLevel + Math.floor(spaces / 2) + 1;
      const newNode = parseLineToNode(listMatch[2].trim());
      while (stack.length > 1 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }
      stack[stack.length - 1].node.children.push(newNode);
      stack.push({ level, node: newNode });
      continue;
    }

    // Plain indented text fallback
    const leadingSpaces = rawLine.match(/^(\s*)/)?.[1].replace(/\t/g, '  ').length ?? 0;
    const level = sectionLevel + Math.floor(leadingSpaces / 2) + 1;
    const newNode = parseLineToNode(trimmed);
    while (stack.length > 1 && stack[stack.length - 1].level >= level) {
      stack.pop();
    }
    stack[stack.length - 1].node.children.push(newNode);
    stack.push({ level, node: newNode });
  }

  return root;
}

function parseLineToNode(raw: string): MindNode {
  let text = raw;
  let checked: boolean | undefined;
  let priority: 1 | 2 | 3 | 4 | 5 | undefined;

  const taskMatch = text.match(/^\[(x|X| )\]\s+(.*)$/);
  if (taskMatch) {
    checked = taskMatch[1].toLowerCase() === 'x';
    text = taskMatch[2];
  }

  const prioMatch = text.match(/^\[P([1-5])\]\s+(.*)$/);
  if (prioMatch) {
    priority = Number(prioMatch[1]) as 1 | 2 | 3 | 4 | 5;
    text = prioMatch[2];
  }

  const tags: string[] = [];
  text = text.replace(/(^|\s)#([^\s#]+)/g, (_, prefix, tag) => {
    tags.push(tag);
    return prefix;
  });
  if (tags.length > 0) {
    text = text.replace(/ {2,}/g, ' ');
  }
  text = text.trim();

  return {
    id: createId(),
    text: text || '未命名主题',
    checked,
    priority,
    tags: tags.length > 0 ? tags : undefined,
    children: [],
  };
}

function formatOpmlDate(updatedAt: string | number | Date): string {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return new Date(0).toUTCString();
  return date.toUTCString();
}

export function documentToOpml(doc: MindDocument): string {
  const renderOutline = (node: MindNode, indent: string): string => {
    const attrs = [`text="${escapeXmlAttribute(node.text)}"`];
    if (node.note?.trim()) {
      attrs.push(`_note="${escapeXmlAttribute(node.note.trim())}"`);
    }
    if (node.children.length === 0) {
      return `${indent}<outline ${attrs.join(' ')} />`;
    }
    const inner = node.children
      .map((c) => renderOutline(c, indent + '  '))
      .join('\n');
    return `${indent}<outline ${attrs.join(' ')}>\n${inner}\n${indent}</outline>`;
  };

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXml(doc.title)}</title>`,
    `    <dateModified>${formatOpmlDate(doc.updatedAt)}</dateModified>`,
    '  </head>',
    '  <body>',
    renderOutline(doc.root, '    '),
    '  </body>',
    '</opml>',
    '',
  ].join('\n');
}

function wrapTextForSvg(text: string, maxCharsPerLine: number): string[] {
  const paragraphs = (text || '未命名主题').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    let current = '';
    let units = 0;
    for (const ch of para) {
      const code = ch.codePointAt(0) ?? 0;
      const isWide =
        (code >= 0x2e80 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        code > 0x1f000;
      const w = isWide ? 1 : 0.56;
      if (units + w > maxCharsPerLine && current) {
        lines.push(current);
        current = ch;
        units = w;
      } else {
        current += ch;
        units += w;
      }
    }
    lines.push(current || '');
  }
  return lines;
}

export function renderDocumentToSvg(
  doc: MindDocument,
  theme: ThemeDefinition,
  existingLayout?: LayoutResult
): string {
  const layout =
    existingLayout ??
    computeLayout(doc.root, doc.layout, theme, {
      rainbowBranches: doc.rainbowBranches,
      compactMode: doc.compactMode,
    });

  const pad = 64;
  const vbX = Math.floor(layout.bounds.minX - pad);
  const vbY = Math.floor(layout.bounds.minY - pad);
  const vbW = Math.ceil(layout.bounds.width + pad * 2);
  const vbH = Math.ceil(layout.bounds.height + pad * 2);

  const edgeSvg = layout.edges
    .map((edge) => {
      const spec = buildEdgePath(edge, doc.curveStyle, doc.layout);
      if (spec.filled) {
        return `<path d="${spec.d}" fill="${escapeXml(edge.color)}" />`;
      }
      return `<path d="${spec.d}" fill="none" stroke="${escapeXml(edge.color)}" stroke-width="${spec.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`;
    })
    .join('\n    ');

  const nodeSvg = layout.nodes
    .map((ln) => {
      const { node, depth, x, y, width, height, branchColor } = ln;
      const style = node.style ?? {};
      const shape =
        style.shape ??
        (depth === 0 ? 'rounded' : depth === 1 ? 'rounded' : theme.defaultSubShape);

      let fill = style.fill;
      let stroke = style.borderColor;
      let textColor = style.textColor;

      if (depth === 0) {
        fill = fill || theme.rootBg;
        stroke = stroke || theme.rootBorder;
        textColor = textColor || theme.rootText;
      } else if (depth === 1) {
        fill = fill || theme.mainBg;
        stroke = stroke || (doc.rainbowBranches ? branchColor : theme.mainBorder);
        textColor = textColor || theme.mainText;
      } else {
        fill = fill || (shape === 'underline' ? 'none' : theme.subBg);
        stroke = stroke || (shape === 'underline' ? 'none' : theme.subBorder);
        textColor = textColor || theme.subText;
      }

      const rx = shape === 'pill' ? height / 2 : shape === 'rect' ? 4 : depth === 0 ? 12 : 8;
      const strokeW = depth === 1 ? 1.6 : depth === 0 ? 0 : 1;

      const shapeEl =
        shape === 'underline' && !style.fill && depth >= 2
          ? `<line x1="${x}" y1="${y + height - 2}" x2="${x + width}" y2="${y + height - 2}" stroke="${escapeXml(branchColor)}" stroke-width="1.8" stroke-linecap="round" />`
          : `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${escapeXml(String(fill))}" stroke="${escapeXml(String(stroke))}" stroke-width="${strokeW}" />`;

      const fontSize = depth === 0 ? 18 : depth === 1 ? 14.5 : 13.5;
      const fontWeight =
        style.fontWeight === 'bold'
          ? 700
          : style.fontWeight === 'medium'
            ? 500
            : style.fontWeight === 'normal'
              ? 400
          : depth === 0
            ? 700
            : depth === 1
              ? 600
              : 400;

      const prioTag = node.priority
        ? `<g transform="translate(${x + 10}, ${y + height / 2 - 9})">
            <rect width="22" height="18" rx="4" fill="${PRIORITY_META[node.priority].bg}" />
            <text x="11" y="13" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${PRIORITY_META[node.priority].label}</text>
          </g>`
        : '';

      const textOffsetX = node.priority ? 36 : depth === 0 ? width / 2 : 12;
      const textAnchor = depth === 0 && !node.priority ? 'middle' : 'start';
      const maxChars = Math.max(8, Math.floor((width - 28) / (fontSize * 0.96)));
      const lines = wrapTextForSvg(node.text, maxChars);
      const lineHeight = fontSize * 1.4;
      const startY =
        y + (height - (lines.length - 1) * lineHeight) / 2 + fontSize * 0.35;

      const textEl = lines
        .map(
          (line, idx) =>
            `<text x="${x + textOffsetX}" y="${startY + idx * lineHeight}" text-anchor="${textAnchor}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${escapeXml(String(textColor))}" ${
              node.checked === true ? 'text-decoration="line-through" opacity="0.6"' : ''
            }>${escapeXml(line)}</text>`
        )
        .join('');

      return `<g>${shapeEl}${prioTag}${textEl}</g>`;
    })
    .join('\n    ');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" style="font-family: 'Inter', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif;">`,
    `  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${escapeXml(theme.canvasBg)}" />`,
    '  <g class="edges">',
    `    ${edgeSvg}`,
    '  </g>',
    '  <g class="nodes">',
    `    ${nodeSvg}`,
    '  </g>',
    '</svg>',
  ].join('\n');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSvgToPng(
  svgString: string,
  filename: string,
  scale = 2
): Promise<void> {
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError('PNG export scale must be a positive finite number');
  }
  const svgBlob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(img.width * scale);
    canvas.height = Math.ceil(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to generate PNG blob'));
      }, 'image/png');
    });

    downloadBlob(pngBlob, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
