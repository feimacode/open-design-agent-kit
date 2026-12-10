// Proofreading flags for print (openspec add-print-proof): names, dates,
// emails, phone numbers, links and handles are found and checked against each
// other, and listed for a person to confirm. Never changes the design.
import { load } from 'cheerio';

export interface ProofreadFinding {
  check: 'proofread';
  severity: 'info' | 'warning';
  message: string;
  selector?: string;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY_RE = '(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|nesday|rsday|urday|sday)?';

function monthIndex(m: string): number {
  return MONTHS.findIndex((full) => full.startsWith(m.toLowerCase().slice(0, 3)));
}
function dayIndex(d: string): number {
  return DAYS.findIndex((full) => full.startsWith(d.toLowerCase().slice(0, 3)));
}

/** The visible text of a page. */
export function visibleText(html: string): string {
  const $ = load(html);
  $('script, style, template, noscript, aside.notes').remove();
  // Elements end words: "Hack Night" then "Friday" must not read as "NightFriday".
  $('body *').each((_, el) => {
    $(el).prepend(' ').append(' ');
  });
  return $('body').text().replace(/\s+/g, ' ').trim() || $.root().text().replace(/\s+/g, ' ').trim();
}

/** Dates whose weekday doesn't match, for a year given or the coming one. */
export function weekdayMismatches(text: string, now = new Date()): ProofreadFinding[] {
  const out: ProofreadFinding[] = [];
  const res = [
    new RegExp(`\\b${DAY_RE},?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\.?(?:,?\\s+(\\d{4}))?`, 'gi'),
    new RegExp(`\\b${DAY_RE},?\\s+${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, 'gi'),
  ];
  res.forEach((re, form) => {
    for (const m of text.matchAll(re)) {
      const day = dayIndex(m[1]);
      const date = Number(form === 0 ? m[2] : m[3]);
      const month = monthIndex(form === 0 ? m[3] : m[2]);
      if (day < 0 || month < 0 || !(date >= 1 && date <= 31)) continue;
      let year = m[4] ? Number(m[4]) : now.getFullYear();
      if (!m[4] && new Date(year, month, date).getTime() < now.getTime() - 60 * 86400_000) year++;
      const d = new Date(year, month, date);
      if (d.getMonth() !== month) continue;
      if (d.getDay() !== day) {
        out.push({ check: 'proofread', severity: 'warning', message: `"${m[0].trim()}": ${date} ${MONTHS[month][0].toUpperCase()}${MONTHS[month].slice(1)} ${year} is a ${DAYS[d.getDay()][0].toUpperCase()}${DAYS[d.getDay()].slice(1)}${m[4] ? '' : ' (taking the year as ' + year + ')'}. Check the date or the day.`, selector: m[0].trim() });
      }
    }
  });
  return out;
}

const host = (u: string): string => u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#:]/)[0].toLowerCase();

/** Everything worth a second look, and the mismatches between them. */
export function proofreadText(text: string, now = new Date()): ProofreadFinding[] {
  const out: ProofreadFinding[] = [...weekdayMismatches(text, now)];
  const emails = [...new Set(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [])];
  const urls = [...new Set((text.match(/\b(?:https?:\/\/|www\.)[^\s,;)]+|\b[a-z0-9-]+\.(?:com|org|net|io|co|app|dev|shop|cafe|studio|design|uk|de|fr|au|nz|ca|us)(?:\/[^\s,;)]*)?\b/gi) ?? []).filter((u) => !emails.some((e) => e.toLowerCase().endsWith(host(u)) && !/^(https?:|www\.)/i.test(u))))];
  const phones = [...new Set((text.match(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}[\s.-]\d{3,4}(?:[\s.-]\d{2,4})?/g) ?? []).map((p) => p.trim()).filter((p) => p.replace(/\D/g, '').length >= 8))];
  const handles = [...new Set(text.match(/(?<![\w.])@[A-Za-z0-9_.]{2,30}\b/g) ?? [])].filter((h) => !emails.some((e) => e.includes(h.slice(1) + '.')) && !/\.$/.test(h));
  // An email on another domain than the site's.
  const siteHosts = [...new Set(urls.map(host))];
  if (siteHosts.length === 1) {
    for (const e of emails) {
      const domain = e.split('@')[1].toLowerCase();
      if (!/(gmail|outlook|hotmail|yahoo|icloud|proton)\./.test(domain) && domain !== siteHosts[0] && !domain.endsWith('.' + siteHosts[0])) {
        out.push({ check: 'proofread', severity: 'warning', message: `The email ${e} is on ${domain}, but the website is ${siteHosts[0]}. Check which is right.`, selector: e });
      }
    }
  }
  // Two phone numbers one or two digits apart: usually a typo.
  const digits = phones.map((p) => p.replace(/\D/g, ''));
  for (let i = 0; i < digits.length; i++) {
    for (let j = i + 1; j < digits.length; j++) {
      if (digits[i].length !== digits[j].length) continue;
      const diff = [...digits[i]].filter((c, k) => c !== digits[j][k]).length;
      if (diff > 0 && diff <= 2) out.push({ check: 'proofread', severity: 'warning', message: `The phone numbers ${phones[i]} and ${phones[j]} differ by ${diff} digit${diff === 1 ? '' : 's'}. If they should be the same, one has a typo.`, selector: phones[j] });
    }
  }
  const facts = [
    ...(emails.length ? [`emails: ${emails.join(', ')}`] : []),
    ...(phones.length ? [`phone numbers: ${phones.join(', ')}`] : []),
    ...(urls.length ? [`links: ${urls.join(', ')}`] : []),
    ...(handles.length ? [`handles: ${handles.join(', ')}`] : []),
  ];
  if (facts.length) out.push({ check: 'proofread', severity: 'info', message: `Confirm these before printing (a typo here can't be fixed after the run): ${facts.join('; ')}.` });
  return out;
}
