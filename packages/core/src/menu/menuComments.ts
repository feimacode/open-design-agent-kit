// Menu comments (openspec add-menu-format, "edits and comments"): a menu is
// rendered again after every edit, so a comment keeps the section and item it
// is on, and its message asks for a menu edit, never an HTML edit. Free of
// node: imports: the previews use it.
import type { ArtifactComment, MenuAnchor } from '../workspace/artifactCommentTypes';

export const EDIT_MENU_TOOL = 'edit_feima_design_menu';

type MenuComment = Pick<ArtifactComment, 'id' | 'note'> & Partial<Pick<ArtifactComment, 'menu'>>;

export function isMenuComment(c: Partial<Pick<ArtifactComment, 'menu'>>): boolean {
  return Boolean(c.menu);
}

export function menuAnchorLabel(a: MenuAnchor): string {
  return a.item ? `Item ${a.item}${a.section ? ` in ${a.section}` : ''}` : a.section ? `Section ${a.section}` : 'The menu';
}

export function menuCommentLine(c: MenuComment): string {
  return `- ${c.id}${c.menu ? ` [${c.menu.item ? `item "${c.menu.item}"` : ''}${c.menu.item && c.menu.section ? ', ' : ''}${c.menu.section ? `section "${c.menu.section}"` : ''}]` : ''}: ${c.note}`;
}

/** The chat message for menu comments: menu edits through the menu tool, never HTML edits. */
export function menuCommentsMessage(entryPath: string, comments: MenuComment[]): string {
  return `Apply my ${comments.length === 1 ? 'comment' : `${comments.length} comments`} on the Feima Design menu "${entryPath}":\n${comments.map(menuCommentLine).join('\n')}\n\nThis is a menu: change it with ${EDIT_MENU_TOOL} (items and sections by the ids given; one edit per comment), never by editing the HTML, which the next render overwrites. Pass the comment ids as its resolvedCommentIds so they are marked done. If the phone menu is published, run sync_feima_design_menu afterwards.`;
}
