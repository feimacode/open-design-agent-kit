// The readiness list (openspec add-gallery-preview-skill): each rule of the guide
// "Create for the gallery", passed, failed or not checked here, with its fix. The
// gallery preview tool, the try page and the pull request comment all use these
// rules, so a designer reads the same list wherever they look.

export type ReadinessState = 'pass' | 'fail' | 'not-checked';

export type ReadinessRuleId = 'details' | 'files' | 'size' | 'pictures' | 'safe' | 'check' | 'critic' | 'licence';

export interface ReadinessRule {
  id: ReadinessRuleId;
  /** The rule as the guide says it. */
  rule: string;
  /** What to do when it fails. */
  fix: string;
  /** Where it is checked: in the browser, by the kit's tools, or only by the person. */
  where: 'files' | 'kit' | 'person';
  /** The guide's section. */
  guide: string;
}

const GUIDE = 'docs/guides/create-for-the-gallery.md';

export const READINESS_RULES: readonly ReadinessRule[] = [
  { id: 'details', rule: 'It has a title, a description, a kind and the brief it was made from', fix: 'Fill in the missing details; the brief is what was asked for, with nothing private in it.', where: 'files', guide: `${GUIDE}#submit-a-design` },
  { id: 'files', rule: 'It is one web page with its pictures and fonts beside it', fix: 'Keep index.html, design.json, IMAGES.md and NOTICES.md at the top and everything else in assets/.', where: 'files', guide: `${GUIDE}#what-makes-a-gallery-design` },
  { id: 'size', rule: 'Pictures are under 400 KB together and the design under 1 MB', fix: 'Save pictures as WebP at the size they are shown, and drop files the page does not load.', where: 'files', guide: `${GUIDE}#pictures-fonts-and-names` },
  { id: 'pictures', rule: 'IMAGES.md says where every picture came from', fix: 'Add a "## <file>" part for each picture with its Source and Licence, or the Model, Prompt and Date that made it.', where: 'files', guide: `${GUIDE}#pictures-fonts-and-names` },
  { id: 'safe', rule: 'Nothing loads from another site or sends data anywhere', fix: 'Copy fonts and pictures into assets/ (Google Fonts may stay), and remove code that calls out.', where: 'files', guide: `${GUIDE}#pictures-fonts-and-names` },
  { id: 'check', rule: 'The design check finds no errors (clipped text, weak contrast, phone layout)', fix: 'Fix each error the check names; a design with errors gets a page but no listing.', where: 'kit', guide: `${GUIDE}#check-it-first` },
  { id: 'critic', rule: 'A second opinion says "ship"', fix: 'Ask for a second opinion and make the fixes it gives, then ask again.', where: 'kit', guide: `${GUIDE}#check-it-first` },
  { id: 'licence', rule: 'You made it, may share it under CC BY 4.0, and it holds no client work or real brand', fix: 'Only share what is yours to share; ask the client first for paid work.', where: 'person', guide: `${GUIDE}#what-sharing-means` },
];

export interface ReadinessLine extends ReadinessRule {
  state: ReadinessState;
  /** What failed, one entry per finding. */
  details: string[];
}

export interface ReadinessInput {
  /** Problems by rule, from packing the design (shareToCommunity's parts). Leave a rule out when it wasn't checked. */
  found: Partial<Record<'details' | 'files' | 'size' | 'pictures' | 'safe', string[]>>;
  /** The design check, when it ran. */
  check?: { errors: string[]; failure?: string };
  /** The critic's verdict, when there is one. */
  critic?: { verdict: 'ship' | 'polish' | 'rework'; fixes?: string[] };
  /** The person said yes to the licence and that the design is theirs to share. */
  confirmed?: boolean;
}

/** Each rule with its state. */
export function galleryReadiness(input: ReadinessInput): ReadinessLine[] {
  return READINESS_RULES.map((r): ReadinessLine => {
    let state: ReadinessState = 'not-checked';
    let details: string[] = [];
    if (r.id === 'check') {
      if (input.check) {
        details = input.check.failure ? [`The check couldn't run: ${input.check.failure}`] : input.check.errors;
        state = details.length ? 'fail' : 'pass';
      }
    } else if (r.id === 'critic') {
      if (input.critic) {
        state = input.critic.verdict === 'ship' ? 'pass' : 'fail';
        details = state === 'fail' ? [`Verdict: ${input.critic.verdict}`, ...(input.critic.fixes ?? [])] : [];
      }
    } else if (r.id === 'licence') {
      state = input.confirmed ? 'pass' : 'not-checked';
    } else {
      const found = input.found[r.id];
      if (found) {
        details = found;
        state = found.length ? 'fail' : 'pass';
      }
    }
    return { ...r, state, details };
  });
}

/** Ready means every rule passed; one not checked yet is not ready either. */
export function isGalleryReady(lines: readonly ReadinessLine[]): boolean {
  return lines.every((l) => l.state === 'pass');
}

const MARK: Record<ReadinessState, string> = { pass: '✓', fail: '✗', 'not-checked': '○' };

/** The list as Markdown, for a reply or a pull request comment. */
export function readinessMarkdown(lines: readonly ReadinessLine[], notCheckedHint = 'not checked yet'): string {
  return lines
    .map((l) => {
      const head = `- ${MARK[l.state]} ${l.rule}${l.state === 'not-checked' ? ` (${notCheckedHint})` : ''}`;
      if (l.state !== 'fail') return head;
      const shown = l.details.slice(0, 10).map((d) => `  - ${d}`);
      const more = l.details.length > 10 ? [`  - and ${l.details.length - 10} more`] : [];
      return [head, ...shown, ...more, `  - Fix: ${l.fix}`].join('\n');
    })
    .join('\n');
}
