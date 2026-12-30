import {createHash, randomInt} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {normalize} from './voice-bank.mjs';
import {familyTextAllowed} from './audience.mjs';

const hash = text => createHash('sha256').update(text).digest('hex');
// Do not replace factual descriptions, card readouts, secret rooms, the
// catastrophe-specific final task, or actual elimination results with jokes.
export const DUTY_EVENT_KEYS = new Set([
  'bunker.intro.briefing','bunker.reveal.turn','bunker.discussion.open',
  'bunker.discussion.ready','bunker.vote.open','bunker.vote.tie'
]);
const MODES = ['family','adult'];
const MAX_INDEX = 4*1024*1024;
const MAX_ENTRIES = 100;

export function createDutySelector(index, bank, {random = n => randomInt(n)} = {}) {
  const pools = new Map(), recent = new Map();
  if (index?.version !== 1 || !index.pools || typeof index.pools !== 'object' || Array.isArray(index.pools) || !bank?.split)
    return () => undefined;
  for (const [key, modes] of Object.entries(index.pools)) {
    if (!DUTY_EVENT_KEYS.has(key) || !modes || typeof modes !== 'object') continue;
    for (const mode of MODES) {
      const entries = modes[mode];
      if (!Array.isArray(entries) || !entries.length || entries.length > MAX_ENTRIES) continue;
      const seen = new Set(), valid = [];
      for (const e of entries) {
        if (!e || typeof e.text !== 'string' || typeof e.renderText !== 'string' ||
            e.text.length < 1 || e.text.length > 420 || e.renderText.length > 600 ||
            normalize(e.text) !== e.text || hash(e.text) !== e.id ||
            hash(e.renderText) !== e.audioId || seen.has(e.id) ||
            (mode === 'family' && (!familyTextAllowed(e.text) || !familyTextAllowed(e.renderText)))) continue;
        const parts = bank.split(e.text);
        if (parts?.length !== 1 || parts[0].audioId !== e.audioId) continue;
        seen.add(e.id); valid.push({id:e.id,text:e.text});
      }
      if (valid.length) pools.set(key+'|'+mode, valid);
    }
  }
  return (key, v={}) => {
    // All-ready is a stateful public cue; avoid saying it on an old event.
    if (key === 'bunker.discussion.ready' && !(v.eligible > 0 && v.submitted === v.eligible)) return undefined;
    // No implicit switch to adult if the requested mode is missing.
    const mode = v.config?.audience === 'adult' ? 'adult' : 'family';
    const poolKey = key+'|'+mode, pool = pools.get(poolKey);
    if (!pool) return undefined;
    const history = recent.get(poolKey) || [];
    let choices = pool.filter(x => !history.includes(x.id));
    if (!choices.length) choices = pool.filter(x => x.id !== history.at(-1));
    if (!choices.length) choices = pool;
    const picked = choices[random(choices.length)];
    // Retain a whole cycle of IDs, but never let unbounded game history grow.
    const next = history.filter(id => id !== picked.id).concat(picked.id);
    recent.set(poolKey, next.slice(-Math.max(1,pool.length-1)));
    return picked.text;
  };
}

export function loadDutySelector(dir, bank, options) {
  if (!dir || !bank) return () => undefined;
  try {
    const file = join(dir,'events','index.json');
    if (statSync(file).size > MAX_INDEX) throw Error('Слишком большой каталог реплик');
    return createDutySelector(JSON.parse(readFileSync(file,'utf8')),bank,options);
  } catch { return () => undefined; }
}
