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
export const CARD_CATEGORIES = ['occupation','bio','health','hobby','baggage','facts'];
for (const category of CARD_CATEGORIES) DUTY_EVENT_KEYS.add('bunker.reveal.prefix.'+category);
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
    const baseKey = key+'|'+mode, source = pools.get(baseKey);
    if (!source) return undefined;
    const open=v.config?.anonymousVote===false&&['bunker.vote.open','bunker.vote.tie'].includes(key);
    const poolKey=open?baseKey+'|open':baseKey;
    const pool=open?source.filter(x=>!/тайн|скрыт|аноним|секрет|не узна/iu.test(x.text)):source;
    if(!pool.length)return undefined;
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

// The category introducer is optional; the revealed information is not.
// Only server-authored, already-public readout fields enter this composer.
// It cannot substitute a joke for the card or choose a prefix for another type.
export function composeCardReadout({key, v, card, bank, choose, naturalText, rawFallback}) {
  if (!['bunker.reveal.card-open','bunker.reveal.card'].includes(key) ||
      !CARD_CATEGORIES.includes(card?.category) || !bank?.split ||
      typeof card.value !== 'string' || !card.value.trim()) return undefined;
  const intro=choose('bunker.reveal.prefix.'+card.category,v);
  if (!intro) return undefined;
  const value=normalize(card.value), detail=normalize(card.detail||'');
  const required=[value,detail].filter(Boolean).join(' ');
  // Preserve existing contextual ending if its exact recording is available.
  // Don't pronounce a generic label, an arbitrary nickname, or private content.
  const categoryLabel={occupation:'Профессия',bio:'Биология',health:'Здоровье',hobby:'Увлечение',baggage:'Багаж',facts:'Личный факт'}[card.category];
  const oldPrefix='Характеристика: '+categoryLabel+'. ';
  const naturalPrefix=categoryLabel+' — ';
  const endings=[];
  for(const [text,prefix] of [[naturalText,naturalPrefix],[rawFallback,oldPrefix]]){
    const normalized=normalize(text||'');
    if(normalized.startsWith(prefix)){
      const tail=normalized.slice(prefix.length);
      if(tail===required||tail.startsWith(required+' ')) endings.push(tail);
    }
  }
  endings.push(required);
  // A partial bank must not read the value while silently dropping its detail.
  // No complete recording means captions, not an incomplete factual readout.
  for(const tail of [...new Set(endings)]){
    const text=normalize(intro+' '+tail);
    if(bank.split(text))return text;
  }
  return undefined;
}
