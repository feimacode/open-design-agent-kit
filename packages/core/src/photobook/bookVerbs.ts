// Photo book verbs and comment messages (openspec add-photo-book-steering).
// Free of node: imports so the preview shells can show the verbs and build
// the chat message. A book is changed through its plan, never its HTML, so
// every book comment points the agent at edit_feima_design_photo_book.
import { BOOK_VERBS, type ArtifactComment, type BookAnchor, type BookPick, type BookVerb } from '../workspace/artifactCommentTypes';

export { BOOK_VERBS, type BookVerb };

export const EDIT_PHOTO_BOOK_TOOL = 'edit_feima_design_photo_book';

export const BOOK_VERB_LABELS: Record<BookVerb, string> = {
  swap: 'Swap photo',
  layout: 'Change layout',
  move: 'Move to…',
  recrop: 'Re-crop here',
  quieter: 'Quieter chapter',
  busier: 'Busier chapter',
};

export const BOOK_VERB_HINTS: Record<BookVerb, string> = {
  swap: 'put another photo from the set in this slot',
  layout: 'another layout for this spread with the same number of photos',
  move: 'move this photo to a spread in another chapter',
  recrop: 'keep the point you clicked in view when the photo is cropped',
  quieter: 'fewer photos per spread in this chapter, more single-photo spreads',
  busier: 'more photos per spread in this chapter',
};

/** Verbs that need a photo slot (the others work on any part of a spread). */
export const PHOTO_BOOK_VERBS: readonly BookVerb[] = ['swap', 'move', 'recrop'];

export function isBookVerb(value: unknown): value is BookVerb {
  return typeof value === 'string' && (BOOK_VERBS as readonly string[]).includes(value);
}

/** "Spread 4, slot p2, photo #7" for lists. */
export function bookAnchorLabel(book: BookAnchor): string {
  const s = where(book);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function where(book: BookAnchor | undefined): string {
  if (!book) return 'this part';
  const parts: string[] = [];
  if (book.spread) parts.push(`spread ${book.spread}`);
  else if (book.page) parts.push(`page ${book.page}`);
  if (book.slot) parts.push(`slot ${book.slot}`);
  if (book.photo) parts.push(`photo #${book.photo}`);
  return parts.join(', ') || 'this part';
}

/** The note a book verb saves on its comment. */
export function bookVerbNote(verb: BookVerb, book: BookAnchor | undefined, pick: BookPick | undefined, chapterTitle?: string): string {
  const at = where(book);
  switch (verb) {
    case 'swap':
      return pick?.photo ? `Swap ${at} for photo #${pick.photo}` : `Swap the photo at ${at} for a better one`;
    case 'layout':
      return pick?.layout ? `Use layout ${pick.layout} for spread ${book?.spread ?? '?'}` : `Try another layout for spread ${book?.spread ?? '?'} with the same photos`;
    case 'move':
      return pick?.chapter !== undefined ? `Move photo #${book?.photo ?? '?'} to ${chapterTitle ?? `chapter ${pick.chapter + 1}`}` : `Move photo #${book?.photo ?? '?'} to a better place`;
    case 'recrop':
      return pick?.focus ? `Re-crop ${at} to keep the point at ${Math.round(pick.focus[0] * 100)}% across, ${Math.round(pick.focus[1] * 100)}% down in view` : `Re-crop ${at}`;
    case 'quieter':
      return `Make ${book?.chapter ? `the chapter "${book.chapter}"` : 'this chapter'} quieter: fewer photos per spread`;
    case 'busier':
      return `Make ${book?.chapter ? `the chapter "${book.chapter}"` : 'this chapter'} busier: more photos per spread`;
  }
}

/** The edit a picked verb maps to exactly, when the person chose everything; else undefined and the agent decides. */
export function bookVerbEdit(verb: BookVerb, book: BookAnchor | undefined, pick: BookPick | undefined): Record<string, unknown> | undefined {
  if (!book?.spread) return undefined;
  if (verb === 'swap' && book.slot && pick?.photo) return { op: 'swap', spread: book.spread, slot: book.slot, photo: pick.photo };
  if (verb === 'layout' && pick?.layout) return { op: 'layout', spread: book.spread, layout: pick.layout };
  if (verb === 'recrop' && book.slot && pick?.focus) return { op: 'focus', spread: book.spread, slot: book.slot, focus: pick.focus };
  return undefined;
}

type BookComment = Pick<ArtifactComment, 'id' | 'note'> & Partial<Pick<ArtifactComment, 'book' | 'bookVerb' | 'pick'>>;

/** One comment as a line for the agent: its note, where it is, and the exact edit when there is one. */
export function bookCommentLine(c: BookComment): string {
  const edit = c.bookVerb ? bookVerbEdit(c.bookVerb, c.book, c.pick) : undefined;
  const at = c.book ? ` [${where(c.book)}]` : '';
  return `- ${c.id}${at}: ${c.note}${edit ? ` (edit: ${JSON.stringify(edit)})` : ''}`;
}

/** The chat message for book comments: plan edits through the book tool, never HTML edits. */
export function bookCommentsMessage(entryPath: string, comments: BookComment[]): string {
  const list = comments.map(bookCommentLine).join('\n');
  return `Apply my ${comments.length === 1 ? 'comment' : `${comments.length} comments`} on the Feima Design photo book "${entryPath}":\n${list}\n\nThis is a photo book: change it with ${EDIT_PHOTO_BOOK_TOOL} (spreads are numbered as in the comments; use the edits given, else choose them), never by editing the HTML, which the next render overwrites. Pass the comment ids as its resolvedCommentIds so they are marked done.`;
}

export function isBookComment(c: Partial<Pick<ArtifactComment, 'book' | 'bookVerb'>>): boolean {
  return Boolean(c.book || c.bookVerb);
}
