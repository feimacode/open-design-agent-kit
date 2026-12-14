/// <reference lib="dom" />
// Menu anchors for comments (openspec add-menu-format): a menu is rendered
// again after every edit, so a pin is placed by item (or section) id rather
// than by CSS path. Printed menus, boards and the web menu mark items with
// [data-od-menu-item] and sections with [data-od-menu-section].
import type { MenuAnchor } from '../../workspace/artifactCommentTypes';

export function isMenuDocument(doc: Document): boolean {
  return Boolean(doc.body?.hasAttribute('data-od-menu') || doc.body?.hasAttribute('data-od-menu-web'));
}

/** The menu part an element is in, or undefined outside a menu. */
export function menuSnapshotOf(el: Element): MenuAnchor | undefined {
  if (!isMenuDocument(el.ownerDocument)) return undefined;
  const item = el.closest('[data-od-menu-item]');
  const section = (item ?? el).closest('[data-od-menu-section]') ?? item;
  const out: MenuAnchor = {
    ...(item ? { item: item.getAttribute('data-od-menu-item') ?? undefined } : {}),
    ...(section?.getAttribute('data-od-menu-section') ? { section: section.getAttribute('data-od-menu-section')! } : {}),
  };
  return out.item || out.section ? out : undefined;
}

/** The element a menu anchor points at now: the item wherever it moved, else its section's heading; null when both are gone. */
export function resolveMenuAnchor(doc: Document, a: MenuAnchor): Element | null {
  const sel = (attr: string, v: string): string => `[${attr}="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(v) : v}"]`;
  if (a.item) {
    const items = Array.from(doc.querySelectorAll(sel('data-od-menu-item', a.item))).filter((x) => !x.closest('[data-od-mirror], .od-pool, [hidden]'));
    if (items.length) return items[0];
  }
  if (a.section) {
    const head = doc.querySelector(`.od-u-head${sel('data-od-menu-section', a.section)}, section${sel('data-od-menu-section', a.section)}`);
    if (head) return head;
  }
  return null;
}
