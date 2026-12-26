const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("language-latex", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-latex");
    await lumine.packages.activatePackage("language-log");
  });

  it("loads the LaTeX grammars", () => {
    const grammars = lumine.grammars
      .getGrammars()
      .filter((grammar) => grammar.scopeName === "text.tex.latex");
    const types = grammars.map((grammar) => grammar.constructor.name).sort();
    assert.equal(grammars.length, 1);
    assert.ok(types.includes("TreeSitterGrammar"));
  });

  it("loads the companion grammars", () => {
    for (const scopeName of ["text.log.latex"]) {
      const grammar = lumine.grammars.grammarForScopeName(scopeName);
      assert.ok(grammar);
    }
  });

  it("uses Tree-sitter for LaTeX logs", async () => {
    const editor = await lumine.workspace.open("document.log");
    editor.setText("This is pdfTeX, Version 3.141592653\nOverfull \\hbox (1.0pt too wide)\n");
    lumine.grammars.autoAssignLanguageMode(editor.getBuffer());
    await editor.languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "text.log.latex");
    assert.equal(editor.getGrammar().type, "tree-sitter");
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 2])
        .getScopesArray()
        .includes("invalid.deprecated.log.latex"),
    );
  });

  it("selects a LaTeX grammar for .tex files", () => {
    const grammar = lumine.grammars.selectGrammar("document.tex", "");
    assert.equal(grammar.scopeName, "text.tex.latex");
  });

  it("uses the tree-sitter grammar in an editor", async () => {
    const editor = await lumine.workspace.open("document.tex");
    editor.setText("\\documentclass{article}\n\\begin{document}\nHello\n\\end{document}\n");
    const languageMode = editor.getBuffer().getLanguageMode();
    assert.equal(languageMode.grammar.scopeName, "text.tex.latex");
    if (languageMode.ready) {
      await languageMode.ready;
      const scopes = editor.scopeDescriptorForBufferPosition([0, 1]).getScopesArray();
      assert.equal(scopes[0], "text.tex.latex");
    }
  });

  it("highlights complete file paths with consistent argument braces", async () => {
    const editor = await lumine.workspace.open("document.tex");
    const paths = [
      "../assets/sofi/[r] supps-4.png",
      "../assets/sofi/[r] supps-#1.png",
      "[figure].png",
      "figure].png",
      "figure[.png",
      "#1.png",
    ];
    const commands = paths.map(
      (path) =>
        String.raw`\includegraphics[frame,width=\textwidth,height=\textheight,scale=0.999,keepaspectratio]{${path}}`,
    );
    commands.push(
      String.raw`\documentclass{[custom]#1}`,
      String.raw`\usepackage{[first]#1,[second]#2}`,
      String.raw`\input{chapters/[draft]#1.tex}`,
      String.raw`\include{chapters/[draft]#1}`,
      String.raw`\verbatiminput{examples/[draft]#1.txt}`,
      String.raw`\import{chapters/[draft]#1/}{[intro]#2.tex}`,
      String.raw`\bibliographystyle{[custom]#1}`,
      String.raw`\bibliography{refs/[draft]#1,refs/[final]#2}`,
      String.raw`\includesvg{figures/[draft]#1.svg}`,
      String.raw`\includeinkscape{figures/[draft]#1.pdf_tex}`,
      String.raw`\usetikzlibrary{[first]#1,[second]#2}`,
    );
    editor.setText([...commands, String.raw`\section{After includes}`].join("\n"));
    assert.equal(await editor.whenGrammarSettled(), true);

    for (let row = 0; row < commands.length; row++) {
      const command = commands[row];
      assert.ok(
        editor
          .scopeDescriptorForBufferPosition([row, 1])
          .getScopesArray()
          .includes("keyword.control.import.latex"),
      );
      for (let column = command.indexOf("{"); column < command.length; column++) {
        const scopes = editor.scopeDescriptorForBufferPosition([row, column]).getScopesArray();
        if ("{}".includes(command[column])) {
          assert.equal(
            scopes.at(-1),
            "punctuation.bracket.latex",
            `${command} at ${column}: ${scopes.join(", ")}`,
          );
        } else {
          assert.ok(scopes.includes("string.other.path.latex"));
        }
        assert.ok(!scopes.includes("variable.other.placeholder.latex"));
      }
    }
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([commands.length, 1])
        .getScopesArray()
        .includes("keyword.control.section.latex"),
    );
  });

  it("highlights bibliography resource patterns containing brackets and hashes", async () => {
    const editor = await lumine.workspace.open("document.tex");
    const path = "refs/[draft]#1*.bib";
    const command = String.raw`\addbibresource[location=local]{${path}}`;
    editor.setText(command);
    assert.equal(await editor.whenGrammarSettled(), true);

    const start = command.indexOf("{") + 1;
    for (let column = start; column < start + path.length; column++) {
      assert.ok(
        editor
          .scopeDescriptorForBufferPosition([0, column])
          .getScopesArray()
          .includes("string.regexp.latex"),
      );
    }
    for (const column of [start - 1, start + path.length]) {
      const scopes = editor.scopeDescriptorForBufferPosition([0, column]).getScopesArray();
      assert.equal(scopes.at(-1), "punctuation.bracket.latex");
    }
  });

  it("highlights specialized counter commands", async () => {
    const editor = await lumine.workspace.open("document.tex");
    const commands = [
      "\\newcounter{example}[chapter]",
      "\\counterwithin*{figure}{chapter}",
      "\\counterwithout{figure}{chapter}",
      "\\value{figure}",
      "\\setcounter{secnumdepth}{4}",
      "\\addtocounter{section}{1}",
      "\\stepcounter{section}",
      "\\arabic{section}",
    ];
    editor.setText(commands.join("\n"));
    await editor.getBuffer().getLanguageMode().ready;

    for (let row = 0; row < commands.length; row++) {
      const scopes = editor.scopeDescriptorForBufferPosition([row, 1]).getScopesArray();
      assert.ok(scopes.includes("support.function.latex"));
    }

    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 12])
        .getScopesArray()
        .includes("variable.other.counter.latex"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 21])
        .getScopesArray()
        .includes("variable.other.counter.latex"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([4, 25])
        .getScopesArray()
        .includes("constant.numeric.latex"),
    );
  });

  it("highlights the remaining parser-specific commands", async () => {
    const editor = await lumine.workspace.open("document.tex");
    const cases = [
      {
        text: "\\definecolorset{rgb}{prefix}{suffix}{red,1,0,0}",
        nodeType: "color_set_definition",
        scope: "keyword.control.definition.latex",
      },
      { text: "\\todo{fix}", nodeType: "todo", scope: "support.function.latex" },
      { text: "\\FXtodo[inline]{fix}", nodeType: "todo", scope: "support.function.latex" },
      {
        text: "\\replaced{new}{old}",
        nodeType: "changes_replaced",
        scope: "support.function.latex",
      },
      {
        text: "\\item* Starred item",
        nodeType: "enum_item",
        scope: "support.function.latex",
      },
    ];
    editor.setText(cases.map(({ text }) => text).join("\n"));
    await editor.getBuffer().getLanguageMode().ready;

    for (let row = 0; row < cases.length; row++) {
      const { nodeType, scope } = cases[row];
      assert.notEqual(
        editor.getSyntaxNodeAtBufferPosition([row, 1], (node) => node.type === nodeType),
        null,
      );
      assert.ok(editor.scopeDescriptorForBufferPosition([row, 1]).getScopesArray().includes(scope));
    }
  });

  it("highlights list commands without coloring their labels or text as commands", async () => {
    const editor = await lumine.workspace.open("document.tex");
    const items = [
      "\\item współczynnik dostosowawczy:",
      "\\item[Label] Labeled item",
      "\\item* Starred item",
      "\\item*[Label] Starred labeled item",
    ];
    editor.setText(
      [
        "\\begin{minipage}[t]{85mm}",
        "\\begin{itemize}",
        ...items,
        "\\end{itemize}",
        "\\end{minipage}",
      ].join("\n"),
    );
    assert.equal(await editor.whenGrammarSettled(), true);

    for (let index = 0; index < items.length; index++) {
      const row = index + 2;
      const item = editor.getSyntaxNodeAtBufferPosition(
        [row, 1],
        (node) => node.type === "enum_item",
      );
      assert.notEqual(item, null);
      const command = item.childForFieldName("command");
      for (
        let column = command.startPosition.column;
        column < command.endPosition.column;
        column++
      ) {
        assert.ok(
          editor
            .scopeDescriptorForBufferPosition([row, column])
            .getScopesArray()
            .includes("support.function.latex"),
        );
      }
      for (let column = command.endPosition.column; column < items[index].length; column++) {
        assert.ok(
          !editor
            .scopeDescriptorForBufferPosition([row, column])
            .getScopesArray()
            .includes("support.function.latex"),
        );
      }
    }
  });

  it("highlights raw environments and minted language names", async () => {
    const editor = await lumine.workspace.open("document.tex");
    editor.setText(
      [
        "\\begin{verbatim}",
        "raw { text }",
        "\\end{verbatim}",
        "\\begin{lstlisting}",
        "const value = 1;",
        "\\end{lstlisting}",
        "\\begin{minted}{python}",
        'print("value")',
        "\\end{minted}",
      ].join("\n"),
    );
    await editor.getBuffer().getLanguageMode().ready;

    for (const row of [1, 4, 7]) {
      assert.ok(
        editor
          .scopeDescriptorForBufferPosition([row, 1])
          .getScopesArray()
          .includes("markup.raw.block.latex"),
      );
    }
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([6, 16])
        .getScopesArray()
        .includes("storage.modifier.language.python.latex"),
    );
  });

  // The per-grammar settings live in the `grammar` namespace; under the
  // legacy `editor` one nothing reads them.
  describe("scoped settings", () => {
    it("soft wraps LaTeX documents", async () => {
      const editor = await lumine.workspace.open("document.tex");
      assert.equal(editor.getGrammar().scopeName, "text.tex.latex");
      assert.equal(editor.isSoftWrapped(), true);
    });

    it("comments a line with a percent sign", async () => {
      const editor = await lumine.workspace.open("document.tex");
      editor.setText("\\section{Intro}");
      editor.toggleLineCommentsForBufferRows(0, 0);
      assert.equal(editor.lineTextForBufferRow(0), "% \\section{Intro}");
    });

    it("offers the environment completions", () => {
      const completions = lumine.config.get("editor.completions", {
        scope: [".text.tex.latex"],
      });
      assert.ok(completions.includes("itemize"));
    });
  });
});
