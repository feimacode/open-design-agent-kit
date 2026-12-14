// The Copilot build's tool-name note (scripts/build-copilot-plugin.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COPILOT_TOOL_NOTE, withToolNote } from '../build-copilot-plugin.mjs';

test('puts the tool-name note right after the frontmatter', () => {
  const out = withToolNote('---\nname: "x"\n---\n\nCall list_feima_design_skills.\n');
  assert.equal(out, `---\nname: "x"\n---\n\n${COPILOT_TOOL_NOTE}\n\nCall list_feima_design_skills.\n`);
});

test('puts it first in a file with no frontmatter', () => {
  assert.ok(withToolNote('# Ref\n').startsWith(`\n${COPILOT_TOOL_NOTE}\n# Ref`));
});
