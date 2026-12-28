import assert from "node:assert/strict";
import { visibleWordText } from "../client/src/components/expandable-text";

const words = (value: string) => value.match(/\S+/g)?.length || 0;
for (const count of [99, 100]) {
  const text = Array.from({ length: count }, (_, i) => "word" + i).join(" ");
  const result = visibleWordText(text);
  assert.equal(result.truncated, false);
  assert.equal(result.text, text);
}
const long = Array.from({ length: 101 }, (_, i) => "word" + i).join(" ");
const result = visibleWordText(long);
assert.equal(result.truncated, true);
assert.equal(words(result.text), 100);
assert(result.text.endsWith("word99"));
assert.equal(visibleWordText("first\nsecond\nthird", 2).text, "first\nsecond");
console.log("PASS expandable text 99/100/101 word boundaries and line preservation");
