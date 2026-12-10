// More print checks (openspec add-print-proof): hairlines, small text in
// four-colour black, transparent areas that print as paper, and the order of
// fronts and backs. `collectPrintChecks` runs in the export page via
// page.evaluate, so it is self-contained: no imports, no closures.

export interface PrintCheckOptions {
  cardSelector: string;
  /** Text smaller than this, in pt, is "small" for the rich-black check. */
  smallTextPt: number;
}

export interface PrintCheckFinding {
  check: 'hairline' | 'rich-black-text' | 'printed-transparency' | 'side-order';
  severity: 'error' | 'warning' | 'info';
  message: string;
  selector?: string;
  card?: number;
}

/** In-page: the four print checks for every card. */
export function collectPrintChecks(opts: PrintCheckOptions): PrintCheckFinding[] {
  const out: PrintCheckFinding[] = [];
  const PX_PER_PT = 96 / 72;
  const HAIRLINE_PX = 0.25 * PX_PER_PT;
  const cards = Array.from(document.querySelectorAll(opts.cardSelector)) as HTMLElement[];
  const name = (el: Element): string => {
    const tag = el.tagName.toLowerCase();
    const cls = typeof (el as HTMLElement).className === 'string' ? (el as HTMLElement).className.trim().split(/\s+/)[0] : '';
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32);
    return (cls ? tag + '.' + cls : tag) + (text ? ' "' + text + '"' : '');
  };
  const rgba = (c: string): number[] | null => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const scaleOf = (el: Element): number => {
    const r = el.getBoundingClientRect();
    const w = (el as HTMLElement).offsetWidth;
    return w > 0 && r.width > 0 ? r.width / w : 1;
  };
  cards.forEach((card, i) => {
    const cardNo = cards.length > 1 ? i + 1 : undefined;
    const seen = { hairline: 0, black: 0 };
    const all = [card, ...Array.from(card.querySelectorAll('*'))];
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const s = scaleOf(el);
      // Hairlines: borders and SVG strokes under 0.25 pt vanish or break up in print.
      // Chrome draws a CSS border under 1 px at 1 px, so a thin border only counts
      // once a transform scales it down; SVG strokes keep their width.
      if (seen.hairline < 6) {
        const widths = ['Top', 'Right', 'Bottom', 'Left']
          .filter((side) => (cs as unknown as Record<string, string>)['border' + side + 'Style'] !== 'none')
          .map((side) => parseFloat((cs as unknown as Record<string, string>)['border' + side + 'Width']) * s)
          .filter((w) => w > 0);
        const isSvgShape = el instanceof SVGElement && /^(line|path|rect|circle|ellipse|polyline|polygon)$/.test(el.tagName.toLowerCase());
        let stroke = 0;
        if (isSvgShape && cs.stroke && cs.stroke !== 'none') {
          const ctm = (el as SVGGraphicsElement).getScreenCTM?.();
          const k = ctm ? Math.sqrt(Math.abs(ctm.a * ctm.d - ctm.b * ctm.c)) : 1;
          stroke = parseFloat(cs.strokeWidth) * (cs.vectorEffect === 'non-scaling-stroke' ? 1 : k);
        }
        const thin = [...widths, ...(stroke > 0 ? [stroke] : [])].find((w) => w < HAIRLINE_PX);
        if (thin !== undefined) {
          seen.hairline++;
          out.push({ check: 'hairline', severity: 'warning', message: name(el) + ' has a line ' + (thin / PX_PER_PT).toFixed(2) + ' pt thick; lines under 0.25 pt can disappear or break up in print. Make it at least 0.25 pt (0.35 px), or remove it.', selector: name(el), card: cardNo });
        }
      }
      // Small text in near-black RGB is printed in all four inks (rich black) and blurs if the plates shift.
      if (seen.black < 4 && el.childNodes.length && Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || '').trim())) {
        const size = (parseFloat(cs.fontSize) * s) / PX_PER_PT;
        const c = rgba(cs.color);
        if (c && c[3] > 0.9 && size < opts.smallTextPt && Math.max(c[0], c[1], c[2]) <= 40 && !(c[0] === 0 && c[1] === 0 && c[2] === 0 && el.closest('[data-od-black="k"]'))) {
          seen.black++;
          out.push({ check: 'rich-black-text', severity: 'info', message: name(el) + ' is ' + size.toFixed(1) + ' pt text in near-black. A printer converts it to four-colour black, which can look fuzzy at small sizes; ask for 100% black (K only) text, or mark the area data-od-black="k" once the print house has agreed.', selector: name(el), card: cardNo });
        }
      }
    }
    // Transparent card background: whatever isn't painted prints as bare paper (or nothing, on clear stock).
    let painted = false;
    for (let el: Element | null = card; el; el = el.parentElement) {
      const cs = getComputedStyle(el);
      const c = rgba(cs.backgroundColor);
      if ((c && c[3] > 0.99) || (cs.backgroundImage && cs.backgroundImage !== 'none')) {
        painted = true;
        break;
      }
    }
    if (!painted) out.push({ check: 'printed-transparency', severity: 'info', message: 'The card has no background colour, so unpainted areas print as bare paper (white on most stock, see-through on clear or coloured stock). Give the card a background, or confirm that the paper colour is wanted.', selector: name(card), card: cardNo });
  });
  // Fronts and backs: a back needs a front, and they alternate front, back.
  // Checked once, on the fronts' pass (the backs get their own pass with a back selector).
  const sides = Array.from(document.querySelectorAll('[data-od-card]')).map((c) => (c.getAttribute('data-od-side') || '').toLowerCase());
  if (!/back/.test(opts.cardSelector) && sides.some((s) => s === 'back')) {
    const fronts = sides.filter((s) => s !== 'back').length;
    const backs = sides.filter((s) => s === 'back').length;
    if (sides[0] === 'back') out.push({ check: 'side-order', severity: 'error', message: 'The first card is a back: the front should come first, so the printer pairs them the right way round.' });
    else if (fronts !== backs) out.push({ check: 'side-order', severity: 'warning', message: 'There are ' + fronts + ' front(s) and ' + backs + ' back(s). Each front needs its back (or none), or the printer pairs the wrong sides.' });
    else if (sides.some((s, i) => (i % 2 === 1) !== (s === 'back'))) out.push({ check: 'side-order', severity: 'warning', message: 'Fronts and backs are not in front, back order. Put each back straight after its front.' });
  }
  return out;
}
