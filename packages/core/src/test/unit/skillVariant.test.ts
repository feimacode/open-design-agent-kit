import * as assert from 'node:assert';
import { renderLocalPrompt, textForVariant, type LocalPrompt } from '../../content/localPrompts';

describe('hosted and local skill variants (openspec add-hosted-skill-sets)', () => {
  const text = 'Read it <!-- local-only -->with read_feima_design_source<!-- /local-only --><!-- hosted-only -->from the attachment<!-- /hosted-only -->.\n\n<!-- local-only -->\nOpen the preview.\n<!-- /local-only -->\n\nDone.\n';

  it('keeps local regions and drops hosted ones for the local variant', () => {
    assert.strictEqual(textForVariant(text, 'local'), 'Read it with read_feima_design_source.\n\nOpen the preview.\n\nDone.\n');
  });

  it('keeps hosted regions and drops local ones for the hosted variant', () => {
    assert.strictEqual(textForVariant(text, 'hosted'), 'Read it from the attachment.\n\nDone.\n');
  });

  it('leaves text without regions unchanged', () => {
    assert.strictEqual(textForVariant('Plain.\n\n\n\nText.', 'hosted'), 'Plain.\n\n\n\nText.');
  });

  it('renders a prompt for the variant asked', () => {
    const prompt: LocalPrompt = { name: 'p', description: 'd', body: 'Brief: {{brief}} <!-- hosted-only -->Attach it.<!-- /hosted-only -->', hosted: 'partial' } as LocalPrompt;
    assert.strictEqual(renderLocalPrompt(prompt, 'x', 'mcp', 'hosted'), 'Brief: x Attach it.');
    assert.strictEqual(renderLocalPrompt(prompt, 'x', 'mcp', 'local'), 'Brief: x');
  });
});
