import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
const js = ts.transpileModule(
  readFileSync(
    new URL("../src/lib/pdf-page-order.ts", import.meta.url),
    "utf8",
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const { reorderPdfPages } = await import(
  `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
);
const pages = [
  { key: 1, source: 0, page: 0, rotation: 90 },
  { key: 2, source: 1, page: 0, rotation: 0 },
  { key: 3, source: 0, page: 0, rotation: 180 },
  { key: 4, source: 0, page: 2, rotation: 0 },
];
test("dragging forward/backward uses the displayed target position without losing duplicate pages", () => {
  assert.deepEqual(
    reorderPdfPages(pages, 1, 4).map((p) => p.key),
    [2, 3, 4, 1],
  );
  assert.deepEqual(
    reorderPdfPages(pages, 4, 1).map((p) => p.key),
    [4, 1, 2, 3],
  );
  assert.deepEqual(
    reorderPdfPages(pages, 2, 3).map((p) => p.key),
    [1, 3, 2, 4],
  );
});
test("page identities, rotation, sources and selection remain attached to moved cards", () => {
  const selected = new Set([1, 3]);
  for (const from of pages)
    for (const to of pages) {
      const ordered = reorderPdfPages(pages, from.key, to.key);
      assert.equal(ordered.length, pages.length);
      for (const original of pages)
        assert.equal(
          ordered.find((p) => p.key === original.key),
          original,
        );
      assert.deepEqual(
        ordered
          .filter((p) => selected.has(p.key))
          .map((p) => p.rotation)
          .sort((a, b) => a - b),
        [90, 180],
      );
    }
  assert.deepEqual(
    pages.map((p) => p.key),
    [1, 2, 3, 4],
  );
});
test("stale/cancelled drag targets are harmless", () => {
  assert.deepEqual(reorderPdfPages(pages, 10, 2), pages);
  assert.deepEqual(reorderPdfPages(pages, 2, 20), pages);
  assert.deepEqual(reorderPdfPages(pages, 2, 2), pages);
  assert.deepEqual(reorderPdfPages([], 1, 2), []);
});
