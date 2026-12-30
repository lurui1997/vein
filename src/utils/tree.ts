import type { MindNode } from '../types/mindmap';

let counter = 0;

export function createId(prefix = 'n'): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createNode(text = '分支主题', extra?: Partial<MindNode>): MindNode {
  return {
    id: createId(),
    text,
    children: [],
    ...extra,
  };
}

export function findNode(root: MindNode, id: string): MindNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findNodeWithParent(
  root: MindNode,
  id: string,
  parent: MindNode | null = null
): { node: MindNode; parent: MindNode | null; index: number } | null {
  if (root.id === id) {
    const idx = parent ? parent.children.findIndex((c) => c.id === id) : -1;
    return { node: root, parent, index: idx };
  }
  for (let i = 0; i < root.children.length; i++) {
    const res = findNodeWithParent(root.children[i], id, root);
    if (res) return res;
  }
  return null;
}

export function getPathToNode(root: MindNode, id: string): MindNode[] {
  if (root.id === id) return [root];
  for (const child of root.children) {
    const sub = getPathToNode(child, id);
    if (sub.length > 0) return [root, ...sub];
  }
  return [];
}

export function isDescendant(
  root: MindNode,
  ancestorId: string,
  candidateId: string
): boolean {
  const ancestor = findNode(root, ancestorId);
  if (!ancestor) return false;
  return findNode(ancestor, candidateId) !== null;
}

export function cloneSubtree(node: MindNode, regenerateIds = true): MindNode {
  return {
    ...node,
    id: regenerateIds ? createId() : node.id,
    tags: node.tags ? [...node.tags] : undefined,
    style: node.style ? { ...node.style } : undefined,
    children: node.children.map((c) => cloneSubtree(c, regenerateIds)),
  };
}

export function updateNode(
  root: MindNode,
  id: string,
  updater: (node: MindNode) => MindNode
): MindNode {
  if (root.id === id) {
    return updater(root);
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNode(child, id, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function addChildNode(
  root: MindNode,
  parentId: string,
  newNode: MindNode,
  insertIndex?: number
): MindNode {
  return updateNode(root, parentId, (parent) => {
    const children = [...parent.children];
    if (
      insertIndex !== undefined &&
      insertIndex >= 0 &&
      insertIndex <= children.length
    ) {
      children.splice(insertIndex, 0, newNode);
    } else {
      children.push(newNode);
    }
    return { ...parent, collapsed: false, children };
  });
}

export function addSiblingNode(
  root: MindNode,
  targetId: string,
  newNode: MindNode,
  position: 'before' | 'after' = 'after'
): MindNode {
  const info = findNodeWithParent(root, targetId);
  if (!info) return root;
  if (!info.parent) {
    // Target is root: add as child instead
    return addChildNode(root, root.id, newNode);
  }
  const idx = position === 'before' ? info.index : info.index + 1;
  const childToInsert: MindNode =
    info.parent.id === root.id && info.node.side
      ? { ...newNode, side: info.node.side }
      : newNode;
  return addChildNode(root, info.parent.id, childToInsert, idx);
}

export function deleteNode(
  root: MindNode,
  targetId: string
): { root: MindNode; nextSelectedId: string } {
  if (root.id === targetId) {
    return { root, nextSelectedId: root.id };
  }
  const info = findNodeWithParent(root, targetId);
  if (!info || !info.parent) {
    return { root, nextSelectedId: root.id };
  }
  const parent = info.parent;
  const idx = info.index;
  let nextSelectedId = parent.id;
  if (parent.children.length > 1) {
    if (idx > 0) {
      nextSelectedId = parent.children[idx - 1].id;
    } else {
      nextSelectedId = parent.children[1].id;
    }
  }
  const nextRoot = updateNode(root, parent.id, (p) => ({
    ...p,
    children: p.children.filter((c) => c.id !== targetId),
  }));
  return { root: nextRoot, nextSelectedId };
}

export function indentNode(root: MindNode, targetId: string): MindNode {
  const info = findNodeWithParent(root, targetId);
  if (!info || !info.parent || info.index <= 0) return root;
  const prevSibling = info.parent.children[info.index - 1];
  const movingNode: MindNode = { ...info.node, side: undefined };
  const withoutNode = updateNode(root, info.parent.id, (p) => ({
    ...p,
    children: p.children.filter((c) => c.id !== targetId),
  }));
  return addChildNode(withoutNode, prevSibling.id, movingNode);
}

export function outdentNode(
  root: MindNode,
  targetId: string,
  stopAtRootId?: string
): MindNode {
  const info = findNodeWithParent(root, targetId);
  if (!info || !info.parent) return root;
  if (stopAtRootId && info.parent.id === stopAtRootId) return root;
  const grandInfo = findNodeWithParent(root, info.parent.id);
  if (!grandInfo || !grandInfo.parent) return root;

  const movingNode =
    grandInfo.parent.id === root.id && grandInfo.node.side
      ? { ...info.node, side: grandInfo.node.side }
      : info.node;
  const withoutNode = updateNode(root, info.parent.id, (p) => ({
    ...p,
    children: p.children.filter((c) => c.id !== targetId),
  }));
  return addChildNode(
    withoutNode,
    grandInfo.parent.id,
    movingNode,
    grandInfo.index + 1
  );
}

export function moveNodeSibling(
  root: MindNode,
  targetId: string,
  direction: 'up' | 'down'
): MindNode {
  const info = findNodeWithParent(root, targetId);
  if (!info || !info.parent) return root;
  const siblings = [...info.parent.children];
  const nextIdx = direction === 'up' ? info.index - 1 : info.index + 1;
  if (nextIdx < 0 || nextIdx >= siblings.length) return root;
  const [item] = siblings.splice(info.index, 1);
  siblings.splice(nextIdx, 0, item);
  return updateNode(root, info.parent.id, (p) => ({
    ...p,
    children: siblings,
  }));
}

export function reparentNode(
  root: MindNode,
  dragId: string,
  targetId: string,
  position: 'inside' | 'before' | 'after' = 'inside'
): MindNode {
  if (dragId === targetId || dragId === root.id) return root;
  if (isDescendant(root, dragId, targetId)) return root;

  const dragInfo = findNodeWithParent(root, dragId);
  const targetInfo = findNodeWithParent(root, targetId);
  if (!dragInfo || !dragInfo.parent || !targetInfo) return root;

  const movingNode: MindNode = { ...dragInfo.node };
  const withoutDrag = updateNode(root, dragInfo.parent.id, (p) => ({
    ...p,
    children: p.children.filter((c) => c.id !== dragId),
  }));

  if (position === 'inside' || !targetInfo.parent) {
    if (targetId !== root.id) {
      movingNode.side = undefined;
    }
    return addChildNode(withoutDrag, targetId, movingNode);
  }

  const freshTarget = findNodeWithParent(withoutDrag, targetId);
  if (!freshTarget || !freshTarget.parent) return root;
  if (freshTarget.parent.id === root.id && freshTarget.node.side) {
    movingNode.side = freshTarget.node.side;
  } else if (freshTarget.parent.id !== root.id) {
    movingNode.side = undefined;
  }
  const insertIdx =
    position === 'before' ? freshTarget.index : freshTarget.index + 1;
  return addChildNode(withoutDrag, freshTarget.parent.id, movingNode, insertIdx);
}

export function flattenVisibleNodes(
  root: MindNode,
  includeRoot = true
): MindNode[] {
  const result: MindNode[] = [];
  const walk = (node: MindNode, isRoot: boolean) => {
    if (!isRoot || includeRoot) {
      result.push(node);
    }
    if (!node.collapsed) {
      for (const child of node.children) {
        walk(child, false);
      }
    }
  };
  walk(root, true);
  return result;
}

export function countDescendants(node: MindNode): number {
  let total = 0;
  for (const child of node.children) {
    total += 1 + countDescendants(child);
  }
  return total;
}

export function countNodes(root: MindNode): number {
  return 1 + countDescendants(root);
}

export function countTasks(root: MindNode): { total: number; done: number } {
  let total = 0;
  let done = 0;
  const walk = (n: MindNode) => {
    if (typeof n.checked === 'boolean') {
      total += 1;
      if (n.checked) done += 1;
    }
    for (const c of n.children) walk(c);
  };
  walk(root);
  return { total, done };
}

export function setCollapseAll(root: MindNode, collapsed: boolean): MindNode {
  const walk = (node: MindNode, depth: number): MindNode => ({
    ...node,
    collapsed: depth === 0 ? false : node.children.length > 0 ? collapsed : false,
    children: node.children.map((c) => walk(c, depth + 1)),
  });
  return walk(root, 0);
}

export function expandToDepth(root: MindNode, maxDepth: number): MindNode {
  const walk = (node: MindNode, depth: number): MindNode => ({
    ...node,
    collapsed:
      node.children.length > 0 && depth >= maxDepth ? true : false,
    children: node.children.map((c) => walk(c, depth + 1)),
  });
  return walk(root, 0);
}

export function searchNodes(
  root: MindNode,
  query: string
): Array<{ node: MindNode; path: string[] }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: Array<{ node: MindNode; path: string[] }> = [];
  const walk = (node: MindNode, trail: string[]) => {
    const matchText = node.text.toLowerCase().includes(q);
    const matchNote = node.note?.toLowerCase().includes(q);
    const tagQuery = q.startsWith('#') && q.length > 1 ? q.slice(1) : q;
    const matchTag = node.tags?.some((t) => t.toLowerCase().includes(tagQuery));
    if (matchText || matchNote || matchTag) {
      results.push({ node, path: trail });
    }
    for (const child of node.children) {
      walk(child, [...trail, node.text]);
    }
  };
  walk(root, []);
  return results;
}
