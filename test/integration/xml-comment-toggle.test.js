const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Property list comment toggling", () => {
  let editor;

  beforeEach(async (t) => {
    for (const method of ["openExternal", "openPath", "showItemInFolder", "openApplication"])
      t.mock.method(lumine.shell, method, async () => {});
    t.mock.method(lumine.application, "openWindow", async () => {});
    await lumine.packages.activatePackage("language-property-list");
    editor = await lumine.workspace.open();
  });

  afterEach(() => editor?.destroy());

  it("creates a complete XML comment and restores the source on a second toggle", async () => {
    editor.setGrammar(lumine.grammars.grammarForScopeName("text.xml.plist"));
    const source = "<plist>\n<string>value</string>\n</plist>";
    editor.setText(source);
    await editor.languageMode.ready;
    editor.setCursorBufferPosition([1, 0]);
    editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), "<plist>\n<!-- <string>value</string> -->\n</plist>");
    await editor.languageMode.atTransactionEnd();
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.equal(editor.languageMode.tree.rootNode.descendantsOfType("Comment").length, 1);
    editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), source);
  });

  it("keeps OpenStep line comments and their inverse toggle", async () => {
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.plist"));
    editor.setText("entry = value;");
    await editor.languageMode.ready;
    editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), "// entry = value;");
    editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), "entry = value;");
  });
});
