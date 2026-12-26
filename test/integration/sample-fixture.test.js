const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

// The fixture beside this file is a plain sample of the language — the file to
// open when you want to look at the highlighting rather than assert on it. This
// spec is only what stops the sample quietly rotting: the grammar still claims
// it, and it still tokenizes.

describe("LaTeX sample fixtures", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-latex");
  });

  it("parses sample.tex without error", async () => {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.tex"),
    );
    const languageMode = editor.getBuffer().getLanguageMode();
    await languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "text.tex.latex");
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
  });
});
