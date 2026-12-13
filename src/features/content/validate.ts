import { GUIDE_IDS, PUBLISHER_DOMAINS, REGIONAL_GUIDES, type Claim, type Guide, type Publisher, type Source, type WeekContent } from './types';

/**
 * Checks one content file and returns its problems (an empty list when it's fine). Used by the
 * content tests, and by writers to check a file as they go.
 */

/** Common British spellings; our own text is American English (source titles are exempt). */
const BRITISH =
  /\b(colour\w*|flavour\w*|favour\w*|behaviour\w*|labour\w*|neighbour\w*|odour\w*|centre[sd]?|metres?|litres?|fibres?|paediatric\w*|gynaecolog\w*|oestrogen|haem\w*|anaemi\w*|foet\w*|oedema|diarrhoea|programmes?|grey|cosy|yoghurts?|aluminium|whilst|mums?|nappy|nappies|jewellery|defence|ageing|manoeuvre\w*|travell\w*|cancell(?:ed|ing)|counsell\w*|labell\w*|fulfil|enrol|skilful|practise[sd]?|analys(?:e|ed|es|ing)|paralys(?:e|ed|es|ing)|emphasis(?:e|ed|es|ing)|(?:real|recogn|organ|minim|maxim|priorit|special|apolog|critic|summar|standard|stabil|steril|immun|hospital|categor|character|final|optim|personal|normal|util|visual|memor|moistur|author|familiar|sympath)is(?:e|ed|es|ing|ation|ations))\b/i;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function checkText(where: string, text: unknown, min: number, max: number, problems: string[]) {
  if (typeof text !== 'string') {
    problems.push(`${where}: should be text`);
    return;
  }
  if (text.trim() !== text) problems.push(`${where}: has spaces at the start or end`);
  if (text.length < min || text.length > max) problems.push(`${where}: is ${text.length} characters (allowed ${min}–${max})`);
  const british = text.match(BRITISH);
  if (british) problems.push(`${where}: British spelling "${british[0]}" (use American English)`);
  if (/\bimpossible\b/i.test(text)) problems.push(`${where}: never say "impossible"`);
  if (/!/.test(text)) problems.push(`${where}: no exclamation marks`);
  if (/\p{Extended_Pictographic}/u.test(text)) problems.push(`${where}: no emoji`);
}

function checkClaim(where: string, claim: Claim | undefined, sources: Record<string, Source>, used: Set<string>, problems: string[], max = 360) {
  if (!claim || typeof claim !== 'object') {
    problems.push(`${where}: missing`);
    return;
  }
  checkText(`${where}.text`, claim.text, 20, max, problems);
  if (!Array.isArray(claim.cite) || claim.cite.length === 0) problems.push(`${where}: cites no sources`);
  for (const key of claim.cite ?? []) {
    if (!sources[key]) problems.push(`${where}: cites "${key}", which isn't in sources`);
    used.add(key);
  }
  const extra = Object.keys(claim).filter((k) => k !== 'text' && k !== 'cite');
  if (extra.length) problems.push(`${where}: unexpected keys ${extra.join(', ')}`);
}

function checkSources(sources: Record<string, Source> | undefined, used: Set<string>, problems: string[], allowCharity: boolean) {
  if (!sources || typeof sources !== 'object') {
    problems.push('sources: missing');
    return;
  }
  for (const [key, source] of Object.entries(sources)) {
    const where = `sources.${key}`;
    if (!used.has(key)) problems.push(`${where}: never cited (remove it or cite it)`);
    if (!/^[a-z0-9-]+$/.test(key)) problems.push(`${where}: keys are lowercase letters, digits and dashes`);
    const domains = PUBLISHER_DOMAINS[source.publisher as Publisher] as readonly string[] | undefined;
    if (!domains) {
      problems.push(`${where}: publisher "${source.publisher}" isn't one we cite`);
      continue;
    }
    if (source.publisher === 'Charity' && !allowCharity) problems.push(`${where}: charities are cited only in the loss-support guide`);
    if (typeof source.title !== 'string' || source.title.trim().length < 3) problems.push(`${where}: needs the page title`);
    let host = '';
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'https:') problems.push(`${where}: use an https address`);
      host = url.hostname.replace(/^www\./, '');
    } catch {
      problems.push(`${where}: "${source.url}" isn't a web address`);
      continue;
    }
    if (domains.length && !domains.some((d) => host === d || host.endsWith(`.${d}`))) {
      problems.push(`${where}: ${host} isn't a ${source.publisher} address`);
    }
    const extra = Object.keys(source).filter((k) => !['publisher', 'title', 'url'].includes(k));
    if (extra.length) problems.push(`${where}: unexpected keys ${extra.join(', ')}`);
  }
}

function checkReviewed(reviewed: unknown, problems: string[]) {
  if (typeof reviewed !== 'string' || !DATE.test(reviewed) || Number.isNaN(Date.parse(reviewed))) {
    problems.push('reviewed: should be a YYYY-MM-DD date');
  }
}

function count(where: string, list: unknown, min: number, max: number, problems: string[]): list is unknown[] {
  if (!Array.isArray(list)) {
    problems.push(`${where}: should be a list`);
    return false;
  }
  if (list.length < min || list.length > max) problems.push(`${where}: has ${list.length} (allowed ${min}–${max})`);
  return true;
}

export function validateWeek(content: WeekContent, expectedWeek: number): string[] {
  const problems: string[] = [];
  const sources = content.sources ?? {};
  const used = new Set<string>();
  const early = expectedWeek <= 2;

  if (content.week !== expectedWeek) problems.push(`week: is ${content.week}, expected ${expectedWeek}`);
  checkText('title', content.title, 3, 60, problems);
  checkClaim('highlight', content.highlight, sources, used, problems, 220);
  if (count('baby', content.baby, early ? 1 : 2, 4, problems)) content.baby.forEach((c, i) => checkClaim(`baby[${i}]`, c, sources, used, problems));
  if (count('body', content.body, 1, 3, problems)) content.body.forEach((c, i) => checkClaim(`body[${i}]`, c, sources, used, problems));
  if (count('symptoms', content.symptoms, 0, 4, problems)) {
    content.symptoms.forEach((s, i) => {
      checkText(`symptoms[${i}].name`, s?.name, 3, 50, problems);
      checkClaim(`symptoms[${i}].helps`, s?.helps, sources, used, problems);
    });
  }
  if (count('food', content.food, 1, 2, problems)) content.food.forEach((c, i) => checkClaim(`food[${i}]`, c, sources, used, problems));
  for (const region of ['us', 'uk'] as const) {
    const list = content.appointments?.[region];
    if (count(`appointments.${region}`, list, 0, 3, problems)) list.forEach((c, i) => checkClaim(`appointments.${region}[${i}]`, c, sources, used, problems));
  }
  if (count('todo', content.todo, 2, 4, problems)) content.todo.forEach((t, i) => checkText(`todo[${i}]`, t, 8, 100, problems));
  checkText('myth.myth', content.myth?.myth, 10, 120, problems);
  checkClaim('myth.fact', content.myth?.fact, sources, used, problems);
  checkReviewed(content.reviewed, problems);
  checkSources(content.sources, used, problems, false);

  const known = ['week', 'title', 'highlight', 'baby', 'body', 'symptoms', 'food', 'appointments', 'todo', 'myth', 'reviewed', 'sources'];
  const extra = Object.keys(content).filter((k) => !known.includes(k));
  if (extra.length) problems.push(`unexpected keys ${extra.join(', ')}`);
  return problems;
}

export function validateGuide(guide: Guide, expectedId: string): string[] {
  const problems: string[] = [];
  const sources = guide.sources ?? {};
  const used = new Set<string>();

  if (guide.id !== expectedId) problems.push(`id: is "${guide.id}", expected "${expectedId}"`);
  if (!(GUIDE_IDS as readonly string[]).includes(guide.id)) problems.push(`id: "${guide.id}" isn't a guide we show`);
  checkText('title', guide.title, 3, 40, problems);
  checkText('summary', guide.summary, 20, 220, problems);
  checkReviewed(guide.reviewed, problems);

  if (count('sections', guide.sections, 1, 40, problems)) {
    guide.sections.forEach((section, s) => {
      const where = `sections[${s}]`;
      checkText(`${where}.heading`, section.heading, 3, 70, problems);
      if (section.region !== undefined && section.region !== 'us' && section.region !== 'uk') problems.push(`${where}.region: us or uk`);
      if (section.tone !== undefined && !['urgent', 'caution', 'good', 'info'].includes(section.tone)) problems.push(`${where}.tone: urgent, caution, good or info`);
      if (section.intro) checkClaim(`${where}.intro`, section.intro, sources, used, problems, 400);
      if (count(`${where}.items`, section.items, 1, 60, problems)) {
        section.items.forEach((item, i) => {
          const at = `${where}.items[${i}]`;
          if (item.title !== undefined) checkText(`${at}.title`, item.title, 2, 80, problems);
          checkClaim(at, { text: item.text, cite: item.cite }, sources, used, problems, 420);
          if (item.call) checkClaim(`${at}.call`, item.call, sources, used, problems);
          const extra = Object.keys(item).filter((k) => !['title', 'text', 'cite', 'call'].includes(k));
          if (extra.length) problems.push(`${at}: unexpected keys ${extra.join(', ')}`);
        });
      }
    });
    if (REGIONAL_GUIDES.includes(guide.id)) {
      for (const region of ['us', 'uk'] as const) {
        if (!guide.sections.some((s) => s.region === region)) problems.push(`sections: needs ${region.toUpperCase()} guidance (a section with region "${region}")`);
      }
    }
  }
  checkSources(guide.sources, used, problems, guide.id === 'loss-support');

  const known = ['id', 'title', 'summary', 'reviewed', 'sections', 'sources'];
  const extra = Object.keys(guide).filter((k) => !known.includes(k));
  if (extra.length) problems.push(`unexpected keys ${extra.join(', ')}`);
  return problems;
}
