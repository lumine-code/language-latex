const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("LaTeX upstream parser regressions", () => {
  let editor;

  beforeEach(async (t) => {
    editor = await globalThis.grammarFixtures.open(t, "language-latex", "text.tex.latex");
  });

  it("keeps underscores inside label definitions and references", async () => {
    editor.setText("\\label{sec_example}\n\\ref{sec_example}\n");
    assert.equal(await editor.whenGrammarSettled(), true);
    const root = editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);
    assert.equal(root.hasError, false);
    assert.deepEqual(
      root.descendantsOfType("label").map((node) => node.text),
      ["sec_example", "sec_example"],
    );
  });
});
