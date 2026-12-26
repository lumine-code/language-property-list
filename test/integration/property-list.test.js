const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const XML_HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "xml-plist-highlights.scm");

describe("Property List Tree-sitter grammars", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-property-list");
  });

  async function openFixture(name) {
    const editor = await lumine.workspace.open(path.join(__dirname, "../../spec/fixtures", name));
    await editor.languageMode.ready;
    return editor;
  }

  it("selects and parses OpenStep property lists", async () => {
    const editor = await openFixture("sample-old-style.plist");

    assert.equal(editor.getGrammar().scopeName, "source.plist");
    assert.equal(
      editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent).hasError,
      false,
    );

    const text = fs.readFileSync(
      path.join(__dirname, "../../spec/fixtures", "sample-old-style.plist"),
      "utf8",
    );
    const keyIndex = text.indexOf("archiveVersion");
    const keyPoint = editor.getBuffer().positionForCharacterIndex(keyIndex);
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition(keyPoint)
        .getScopesArray()
        .includes("constant.other.key.plist"),
    );
  });

  it("keeps numeric prefixes in OpenStep strings and still recognizes numbers", async () => {
    const text = "(1.7.4, 12.8px, -1.2.3, -12.5, 1.8)";
    const editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.plist"));
    editor.setText(text);
    await editor.whenGrammarSettled();

    const root = editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);
    assert.equal(root.hasError, false);
    assert.deepEqual(
      root.firstNamedChild.namedChildren.map((node) => [node.type, node.text]),
      [
        ["string", "1.7.4"],
        ["string", "12.8px"],
        ["string", "-1.2.3"],
        ["number", "-12.5"],
        ["number", "1.8"],
      ],
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 1])
        .getScopesArray()
        .includes("string.unquoted.plist"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, text.indexOf("-12.5")])
        .getScopesArray()
        .includes("constant.numeric.plist"),
    );
  });

  it("selects and parses XML property lists", async () => {
    const editor = await openFixture("sample.plist");

    assert.equal(editor.getGrammar().scopeName, "text.xml.plist");
    assert.equal(
      editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent).hasError,
      false,
    );

    const text = fs.readFileSync(
      path.join(__dirname, "../../spec/fixtures", "sample.plist"),
      "utf8",
    );
    const tagIndex = text.indexOf("<plist") + 1;
    const tagPoint = editor.getBuffer().positionForCharacterIndex(tagIndex);
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition(tagPoint)
        .getScopesArray()
        .includes("entity.name.tag.xml"),
    );
    assert.deepEqual(editor.getGrammar().injectionNames, ["plist", "xml-plist"]);
    assert.equal(lumine.grammars.treeSitterGrammarForLanguageString("plist"), editor.getGrammar());
  });

  it("keeps a six-row tile local inside a 6000-attribute XML tag", async () => {
    const editor = await lumine.workspace.open("large-attributes.plist");
    editor.setGrammar(lumine.grammars.grammarForScopeName("text.xml.plist"));
    const lines = [
      "<plist",
      ...Array.from({ length: 6000 }, (_, index) => `  key_${index}="value_${index}"`),
      ">body</plist>",
    ];
    editor.setText(lines.join("\r\n"));
    const languageMode = editor.getBuffer().languageMode;
    await languageMode.ready;
    assert.equal(
      editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent).hasError,
      false,
    );

    const capturesQuery = await editor.getGrammar().getQuery("highlightsQuery");
    const queryRoot = editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);
    const captures = capturesQuery.captures(queryRoot, {
      startPosition: new Point(3000, 0),
      endPosition: new Point(3006, 0),
    });

    assert.ok(captures.length > 0);
    assert.ok(captures.length <= 45);
    assert.equal(
      captures.every(({ node }) => node.startPosition.row >= 3000 && node.startPosition.row < 3006),
      true,
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([3000, 2])
        .getScopesArray()
        .includes("entity.other.attribute-name.xml"),
    );
  });

  it("keeps unbounded XML property-list contexts leaf-rooted", () => {
    const query = fs.readFileSync(XML_HIGHLIGHTS_PATH, "utf8");

    assert.ok(query.includes('(#is? test.childOfType "STag ETag EmptyElemTag")'));
    assert.ok(query.includes("(#is? test.childOfType doctypedecl)"));
    assert.doesNotMatch(query, /^\((?:doctypedecl|STag|ETag|EmptyElemTag)\b/m);
  });
});
