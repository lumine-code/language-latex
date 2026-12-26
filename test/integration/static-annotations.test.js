const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const packagePath = (name) => {
  const sibling = path.resolve(__dirname, "../../..", name);
  return fs.existsSync(sibling) ? sibling : name;
};

describe("language-latex static annotation bodies", () => {
  let editor;

  beforeEach(async () => {
    for (const name of ["language-latex", "language-hyperlink", "language-todo"]) {
      await lumine.packages.activatePackage(packagePath(name));
    }
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("text.tex.latex"));
  });

  afterEach(() => editor?.destroy());

  it("highlights annotations in comment bodies that have syntax children", async () => {
    const text =
      "% TODO https://example.com/line\n\\iffalse\nFIXME https://example.com/block\n\\fi\n";
    editor.setText(text);
    await editor.languageMode.ready;
    await editor.languageMode.atGrammarSettlement();
    for (const token of ["TODO", "FIXME"]) {
      const position = editor.getBuffer().positionForCharacterIndex(text.indexOf(token));
      const scopes = editor.scopeDescriptorForBufferPosition(position).getScopesArray();
      assert.ok(scopes.includes("storage.type.class.todo"));
      assert.ok(!scopes.includes("text.todo"));
    }
    for (const token of ["https://example.com/line", "https://example.com/block"]) {
      const position = editor.getBuffer().positionForCharacterIndex(text.indexOf(token));
      const scopes = editor.scopeDescriptorForBufferPosition(position).getScopesArray();
      assert.ok(scopes.includes("markup.underline.link.hyperlink"));
      assert.ok(!scopes.includes("text.hyperlink"));
    }
  });
});
