import type { MindDocument } from '../types/mindmap';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate the tree structure required to clone and render an imported backup. */
export function isImportableDocument(value: unknown): value is MindDocument {
  if (!isRecord(value) || !isRecord(value.root)) return false;
  if (value.title != null && typeof value.title !== 'string') return false;
  if (value.id != null && typeof value.id !== 'string') return false;
  if (value.layout != null && !['mindmap', 'logic', 'org', 'tree'].includes(value.layout as string)) return false;
  if (
    value.themeId != null &&
    !['paper', 'business', 'botanical', 'ink', 'monochrome'].includes(value.themeId as string)
  ) {
    return false;
  }
  if (value.curveStyle != null && !['tapered', 'bezier', 'orthogonal'].includes(value.curveStyle as string)) {
    return false;
  }
  if (value.rainbowBranches != null && typeof value.rainbowBranches !== 'boolean') return false;
  if (value.compactMode != null && typeof value.compactMode !== 'boolean') return false;
  for (const field of ['createdAt', 'updatedAt']) {
    const stamp = value[field];
    if (
      stamp != null &&
      (typeof stamp !== 'number' || !Number.isFinite(stamp) || Math.abs(stamp) > 8.64e15)
    ) {
      return false;
    }
  }
  const pending: unknown[] = [value.root];
  while (pending.length > 0) {
    const node = pending.pop();
    if (!isRecord(node) || typeof node.text !== 'string' || !Array.isArray(node.children)) {
      return false;
    }
    if (node.note != null && typeof node.note !== 'string') return false;
    if (
      node.priority != null &&
      (typeof node.priority !== 'number' ||
        !Number.isInteger(node.priority) ||
        node.priority < 1 ||
        node.priority > 5)
    ) {
      return false;
    }
    if (
      node.tags != null &&
      (!Array.isArray(node.tags) || !node.tags.every((tag) => typeof tag === 'string'))
    ) {
      return false;
    }
    if (node.link != null && typeof node.link !== 'string') return false;
    if (node.id != null && typeof node.id !== 'string') return false;
    if (node.checked != null && typeof node.checked !== 'boolean') return false;
    if (node.collapsed != null && typeof node.collapsed !== 'boolean') return false;
    if (node.side != null && node.side !== 'left' && node.side !== 'right') return false;
    if (node.progress != null && ![0, 25, 50, 75, 100].includes(node.progress as number)) return false;
    if (
      node.icon != null &&
      !['star', 'flag', 'bulb', 'fire', 'heart', 'warning', 'bookmark', 'rocket', 'question', 'check'].includes(
        node.icon as string
      )
    ) {
      return false;
    }
    if (node.style != null) {
      if (!isRecord(node.style)) return false;
      for (const key of ['fill', 'textColor', 'borderColor', 'branchColor']) {
        if (node.style[key] != null && typeof node.style[key] !== 'string') return false;
      }
      if (
        node.style.shape != null &&
        !['rounded', 'pill', 'underline', 'rect'].includes(node.style.shape as string)
      ) {
        return false;
      }
      if (
        node.style.fontWeight != null &&
        !['normal', 'medium', 'bold'].includes(node.style.fontWeight as string)
      ) {
        return false;
      }
    }
    for (const child of node.children) pending.push(child);
  }
  return true;
}
