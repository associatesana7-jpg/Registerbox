// Stable page identities keep selection, rotation and duplicates attached to a card.
export function reorderPdfPages<T extends { key: number }>(
  pages: readonly T[],
  sourceKey: number,
  targetKey: number,
): T[] {
  const source = pages.findIndex((page) => page.key === sourceKey);
  const target = pages.findIndex((page) => page.key === targetKey);
  if (source < 0 || target < 0 || source === target) return [...pages];
  const ordered = [...pages];
  const [page] = ordered.splice(source, 1);
  ordered.splice(target, 0, page);
  return ordered;
}
