const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

describe("property-list editing settings", () => {
  let editor;

  beforeEach(async () => {
    const pack = await lumine.packages.activatePackage(path.resolve(__dirname, "../.."));
    await pack.resourceLoadPromise;
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.plist"));
    editor.update({ autoIndent: false });
    await editor.whenGrammarSettled();
  });

  afterEach(() => editor?.destroy());

  async function setText(text) {
    editor.setText(text);
    assert.equal(await editor.whenGrammarSettled(), true);
  }

  it("exposes both supported comment forms while keeping line toggles reversible", async () => {
    const delimiters = await editor.getCommentDelimitersForBufferPosition([0, 0]);
    assert.equal(delimiters.line, "//");
    assert.deepEqual(delimiters.block, ["/*", "*/"]);
    await setText("node");
    editor.setCursorBufferPosition([0, 0]);
    await editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), "// node");
    await editor.whenGrammarSettled();
    await editor.toggleLineCommentsInSelection();
    assert.equal(editor.getText(), "node");
  });
});
