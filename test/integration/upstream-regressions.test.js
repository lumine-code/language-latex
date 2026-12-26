const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("LaTeX upstream parser regressions", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-latex");
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("text.tex.latex"));
  });

  afterEach(() => editor?.destroy());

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
