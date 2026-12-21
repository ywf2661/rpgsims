// 기억과 소문: 일어난 일을 겪은 사람과 본 사람이 기억하고, 말을 섞을 때 모르는 사람에게 전한다
// 함께 겪은 일은 그 사람에게 다시 꺼낸다(고마웠다, 서운했다). 나에 대한 소문을 들으면 나를 보는 눈이 바뀐다
import { FOES, type FoeKind } from '../data/foes';
import { VOICE, type Npc, type Voice } from '../data/folk';
import { J, bond, has, log, nameOf, type Id, type Person, type World } from './world';

export type NewsK = 'snap' | 'treat' | 'hunt' | 'fell' | 'hold' | 'cover' | 'soup' | 'gift' | 'keep' | 'even' | 'quit' | 'join' | 'side' | 'boss' | 'close' | 'cold' | 'bought' | 'slew' | 'lost' | 'mend' | 'help' | 'brawl' | 'sorry' | 'shun' | 'calm' | 'thief' | 'moved' | 'came' | 'gone' | 'back';
// a가 한 일(b에게). c: 편을 들 때 진 쪽, f: 잡은 괴물, to: 고마워하거나 서운해할 사람(받은 쪽)
// knows: 아는 사람, said: 이미 다시 꺼낸 사람, loud: 소문이 돈다고 적었다
export type News = { day: number; k: NewsK; a: Id; b?: Id; c?: Id; f?: FoeKind; to: Id[]; knows: Id[]; said: Id[]; loud?: true };
export const KINDS: NewsK[] = ['snap', 'treat', 'hunt', 'fell', 'hold', 'cover', 'soup', 'gift', 'keep', 'even', 'quit', 'join', 'side', 'boss', 'close', 'cold', 'bought', 'slew', 'lost', 'mend', 'help', 'brawl', 'sorry', 'shun', 'calm', 'thief', 'moved', 'came', 'gone', 'back'];
const MAX = 14; // 말풍선
export const NEWS_MAX = 40; // 기억하는 일
const SEE = 8; // 이만큼 가까이 있으면 본다
const FRESH = 4; // 이만큼 지난 일(날)은 남에게 전하지 않는다
const LOUD = 3; // 나에 대한 일을 이만큼 들으면 소문이 돈다고 적는다
// 나에 대한 일을 들으면 나를 보는 눈이 이만큼 바뀐다
const REP: Partial<Record<NewsK, number>> = { hold: -3, keep: -2, cover: 2, soup: 2, even: 2, gift: 1, boss: 2, help: 2, calm: 2, quit: -1 };
// 다시 꺼내는 일: 받은 사람(to)이 한 사람(a)에게 고마워하거나 서운해한다
const OWE: Partial<Record<NewsK, 1 | -1>> = { calm: 1, help: 1, soup: 1, gift: 1, cover: 1, even: 1, treat: 1, hold: -1, keep: -1, side: -1, snap: -1 };

// 큰일일수록 먼저 전한다
const BIG: Record<NewsK, number> = { hold: 5, boss: 5, cover: 4, quit: 4, keep: 4, side: 3, soup: 3, join: 3, fell: 3, even: 3, gift: 2, hunt: 2, close: 3, cold: 3, bought: 3, slew: 4, lost: 3, mend: 3, help: 3, brawl: 4, sorry: 3, shun: 3, calm: 3, treat: 1, snap: 1, thief: 4, moved: 3, came: 3, gone: 4, back: 3 };
export type { Voice };
// "…했대"를 말투에 맞춘다
const end = (s: string, v: Voice) => (v === 'ban' ? s : v === 'yo' ? `${s}요` : `${s.slice(0, -1)}다네`);

// 소문: 앞에서부터 14자에 드는 것을 쓴다. A, B: 이름, M: 나(모험가)의 이름, F: 괴물
type Who = { A: string; B: string; C?: string; F: string; h: number }; // h: 일마다 다른 수(같은 일은 같은 말로 전한다)
const I = (s: string) => J(s, '이', '가');
const GOSSIP: Record<NewsK, (n: Who) => string[]> = {
  snap: ({ A, B, h }) => [[`${I(A)} ${B}한테 화냈대`, `${I(A)} ${B}한테 쏘아붙였대`, `${J(A, '이랑', '랑')} ${I(B)} 말다툼했대`][h % 3], `${I(A)} ${B}한테 화냈대`, `${I(A)} 화를 냈대`],
  treat: ({ A, B }) => [`${I(A)} ${B} 밥값을 냈대`, `${I(A)} 밥값을 내 줬대`],
  hunt: ({ A, F }) => [`${A}네가 ${F} 잡았대`, `${A}네가 괴물을 잡았대`],
  fell: ({ A }) => [`${I(A)} 싸우다 쓰러졌대`, `${I(A)} 쓰러졌대`],
  hold: ({ A, B }) => [`${A} 탓에 ${I(B)} 다쳤대`, `${I(B)} 버티다 쓰러졌대`, `${I(B)} 크게 다쳤대`],
  cover: ({ A, B }) => [`${I(A)} ${J(B, '을', '를')} 감싸 줬대`, `${I(A)} 대신 막아 줬대`],
  soup: ({ A, B }) => [`${I(A)} ${B} 병문안 갔대`, `${I(A)} 스프를 갖다줬대`],
  gift: ({ A, B }) => [`${I(A)} ${B}한테 선물했대`, `${I(A)} 선물을 줬대`],
  keep: ({ A }) => [`${I(A)} 은화를 다 가졌대`, `${I(A)} 돈을 다 가졌대`],
  even: ({ A }) => [`${I(A)} 번 돈을 나눠 줬대`, `${I(A)} 돈을 나눴대`],
  quit: ({ A, B }) => [`${I(A)} ${B} 파티를 떠났대`, `${I(A)} 파티를 떠났대`],
  join: ({ A, B }) => [`${I(A)} ${B} 파티에 들었대`, `${I(A)} 파티에 들었대`],
  side: ({ A, B }) => [`${I(A)} ${B} 편을 들었대`, `${I(A)} ${B} 편들었대`],
  close: ({ A, B }) => [`${J(A, '이랑', '랑')} ${I(B)} 친해졌대`, `${J(A, '과', '와')} ${I(B)} 친해졌대`],
  cold: ({ A, B }) => [`${J(A, '이랑', '랑')} ${I(B)} 틀어졌대`, `${J(A, '과', '와')} ${I(B)} 틀어졌대`],
  bought: ({ A }) => [`${I(A)} 새 무기를 샀대`, `${I(A)} 무기를 샀대`],
  slew: ({ A }) => [`${I(A)} 대왕슬라임 잡았대`, `${I(A)} 큰 놈을 잡았대`],
  lost: ({ A }) => [`${I(A)} 대왕슬라임한테 졌대`, `${I(A)} 큰 놈한테 졌대`],
  mend: ({ A, B }) => [`${J(A, '이랑', '랑')} ${I(B)} 화해했대`, `${J(A, '과', '와')} ${I(B)} 화해했대`],
  help: ({ A, B }) => [`${I(A)} ${J(B, '을', '를')} 도왔대`],
  brawl: ({ A, B }) => [`${J(A, '이랑', '랑')} ${I(B)} 대판 싸웠대`, `${J(A, '과', '와')} ${I(B)} 대판 싸웠대`, `${J(A, '과', '와')} ${I(B)} 싸웠대`],
  sorry: ({ A, B }) => [`${I(A)} ${B}한테 사과했대`, `${I(A)} 먼저 사과했대`],
  shun: ({ A, B }) => [`${J(A, '이랑', '랑')} ${I(B)} 서로 피한대`, `${J(A, '과', '와')} ${I(B)} 서로 피한대`, `${J(A, '과', '와')} ${I(B)} 안 본대`],
  calm: ({ A, B, C }) => [...(C ? [`${I(A)} ${J(B, '과', '와')} ${J(C, '을', '를')} 화해시켰대`] : []), `${I(A)} 둘을 화해시켰대`],
  thief: ({ A }) => [`${I(A)} 곳간을 털었대`, `${I(A)} 도둑이었대`],
  moved: ({ A }) => [`${I(A)} 새 집으로 이사했대`, `${I(A)} 새 집에 산대`],
  came: ({ A }) => [`${I(A)} 마을에 새로 왔대`, `${I(A)} 새로 왔대`],
  gone: ({ A }) => [`${I(A)} 마을을 떠났대`, `${I(A)} 떠났대`],
  back: ({ A }) => [`${I(A)} 마을에 돌아왔대`, `${I(A)} 돌아왔대`],
  boss: ({ A, F }) => [`${A}네가 ${J(F, '을', '를')} 잡았대`, `${A}네가 큰 놈을 잡았대`],
};
// 마을에 도는 소문(일지). 내가 한 일만
const RUMOR: Partial<Record<NewsK, (n: Who) => string>> = {
  hold: ({ B }) => `내가 버티라고 해서 ${I(B)} 쓰러졌다는`,
  keep: () => '내가 번 은화를 다 가졌다는',
  cover: ({ B }) => `내가 ${J(B, '을', '를')} 감싸 줬다는`,
  soup: ({ B }) => `내가 ${B}에게 스프를 가져다줬다는`,
  even: () => '내가 번 은화를 똑같이 나눴다는',
  gift: ({ B }) => `내가 ${B}에게 선물했다는`,
  boss: ({ F }) => `내가 ${J(F, '을', '를')} 잡았다는`,
  help: ({ B }) => `내가 ${J(B, '을', '를')} 도왔다는`,
  calm: ({ B, C }) => (C ? `내가 ${J(B, '과', '와')} ${J(C, '을', '를')} 화해시켰다는` : '내가 둘을 화해시켰다는'),
};
// 다시 꺼내는 말과 그 대답
const THANKS: Partial<Record<NewsK, string>> = { calm: '달래 줘서 고마웠어', help: '도와줘서 고마웠어', soup: '그때 스프 고마웠어', gift: '선물 잘 쓰고 있어', cover: '막아 줘서 고마웠어', even: '나눠 줘서 고마웠어', treat: '밥 사 줘서 고마웠어' };
const GRUDGE: Partial<Record<NewsK, string>> = { hold: '버티라던 거 서운했어', keep: '은화 일은 좀 서운해', side: '편 안 들어 줘서 서운해', snap: '그때 그 말 서운했어' };
// "…어"를 말투에 맞춘다(서운해 → 서운해요, 서운하네)
const speakAs = (s: string, v: Voice) => (v === 'ban' ? s : v === 'yo' ? `${s}요` : s.endsWith('해') ? `${s.slice(0, -1)}하네` : `${s.slice(0, -1)}네`);
const WELCOME: Record<Voice | 'me', string> = { ban: '뭘, 그 정도로', yo: '별말씀을요', old: '허허, 별것 아니네', me: '뭘, 별거 아냐' };
const SORRY: Record<Voice | 'me', string> = { ban: '미안하다', yo: '미안해요', old: '미안하네', me: '미안해' };
// 궂은 소문을 들었을 때(좋은 소문에는 저마다의 맞장구를 쓴다)
const SAD: Record<Voice | 'me', string> = { ban: '저런', yo: '저런, 어떡해요', old: '쯧쯧, 저런', me: '저런' };
const BAD: NewsK[] = ['snap', 'fell', 'hold', 'keep', 'quit', 'cold', 'lost', 'brawl', 'shun', 'gone'];
// 자랑: 내가 이룬 일을 모르는 사람에게. 욕심 많거나 욱하는 사람은 샘을 내고, 나머지는 추어 준다
const BOAST: Partial<Record<NewsK, Record<Voice, string>>> = {
  bought: { ban: '나 새 무기 샀어', yo: '저 새 무기 샀어요', old: '새 무기를 장만했다네' },
  slew: { ban: '대왕슬라임 잡았어!', yo: '대왕슬라임 잡았어요', old: '대왕슬라임을 잡았다네' },
};
const ENVY: Record<Voice | 'me', string> = { ban: '쳇, 부럽네', yo: '부러워요', old: '허허, 부럽구먼', me: '부럽다' };
const PRAISE: Record<Voice | 'me', string> = { ban: '오, 대단한데', yo: '와, 대단해요', old: '허허, 대단하구먼', me: '대단하다' };
export const voiceOf = (id: Id) => (id === 'me' ? 'me' : VOICE[id]);

const who = (w: World, id: Id) => (id === 'me' ? w.hero?.name ?? '나' : nameOf(id));
const foe = (f?: FoeKind) => (f ? FOES[f].name : '괴물');
const fit = (ss: string[]) => ss.find((s) => s.length <= MAX) ?? null;
// 소문 한 마디. 14자에 드는 것이 없으면 null
export const tell = (k: NewsK, n: Who, v: Voice) => fit(GOSSIP[k](n).map((s) => end(s, v)));
export const LINES = { THANKS, GRUDGE, WELCOME, SORRY, SAD, BOAST, ENVY, PRAISE, speakAs };

// 일어난 일을 적는다. a, b, c, to, 그리고 a 곁에서 본 사람이 안다. 같은 날 같은 일은 한 번만
export function note(w: World, k: NewsK, a: Id, o: { b?: Id; c?: Id; f?: FoeKind; to?: Id[] } = {}): void {
  const { b, c, f } = o;
  if (w.news.some((n) => n.day === w.day && n.k === k && n.a === a && n.b === b)) return;
  const to = o.to ?? (b ? [b] : []);
  const at = w.people.find((p) => p.id === a);
  const saw = at ? w.people.filter((p) => !p.hidden && p.place === at.place && Math.hypot(p.x - at.x, p.z - at.z) < SEE).map((p) => p.id) : [];
  const knows = [...new Set([a, ...[b, c].filter((x): x is Id => !!x), ...to, ...saw])];
  w.news.push({ day: w.day, k, a, ...(b ? { b } : {}), ...(c ? { c } : {}), ...(f ? { f } : {}), to, knows, said: [] });
  if (w.news.length > NEWS_MAX) w.news.shift();
}

const words = (w: World, n: News): Who => { const [A, B] = [who(w, n.a), n.b ? who(w, n.b) : '']; return { A, B, ...(n.c ? { C: who(w, n.c) } : {}), F: foe(n.f), h: n.day + A.length + B.length * 3 }; };
// 내가 들은 요즘 소문(최근 것부터). 내가 겪은 일은 뺀다
export const rumors = (w: World, n = 5): string[] =>
  w.news.filter((x) => x.knows.includes('me') && ![x.a, x.b, x.c].includes('me')).reverse().map((x) => tell(x.k, words(w, x), 'ban')).filter((s): s is string => !!s).slice(0, n);

export type Topic = { text: string; tone: 1 | -1; reply: string; heard?: () => void };
// p가 q에게 할 말: 함께 겪은 일을 꺼내거나, q가 모르는 일을 전한다. 할 말이 없으면 null
export function topic(w: World, p: Person, q: Person, bad: boolean): Topic | null {
  if (p.id === 'me') return null;
  const v = VOICE[p.id as Npc];
  // 함께 겪은 일: q가 p에게 해 준 일(받은 쪽이 p)
  const mine = w.news.filter((n) => n.a === q.id && n.to.includes(p.id) && !n.said.includes(p.id) && OWE[n.k] && (bad ? OWE[n.k]! < 0 : true) && w.day - n.day <= 7).at(-1);
  if (mine) {
    const good = OWE[mine.k]! > 0;
    const text = speakAs((good ? THANKS : GRUDGE)[mine.k]!, v);
    return { text, tone: good ? 1 : -1, reply: (good ? WELCOME : SORRY)[voiceOf(q.id)], heard: () => mine.said.push(p.id) };
  }
  if (bad) return null;
  // 내가 이룬 일: 이틀 안의 것을 모르는 사람에게 자랑한다
  const brag = w.news.filter((n) => n.a === p.id && BOAST[n.k] && !n.knows.includes(q.id) && w.day - n.day <= 2).at(-1);
  if (brag) {
    const envy = has(w, q, 'greedy') || has(w, q, 'hot');
    return { text: BOAST[brag.k]![v], tone: 1, reply: (envy ? ENVY : PRAISE)[voiceOf(q.id)], heard: () => { learn(w, brag, q.id); bond(w, p.id, q.id, envy ? -2 : 1); } };
  }
  // 남의 일: p는 알고 q는 모르는 요즘 일. q가 겪은 일은 이미 안다
  const told = w.news.filter((n) => n.knows.includes(p.id) && !n.knows.includes(q.id) && n.a !== p.id && n.b !== p.id && w.day - n.day <= FRESH).sort((x, y) => BIG[y.k] - BIG[x.k] || y.day - x.day)[0];
  if (!told) return null;
  const text = tell(told.k, words(w, told), v);
  if (!text) return null;
  return { text, tone: 1, reply: BAD.includes(told.k) ? SAD[voiceOf(q.id)] : '', heard: () => learn(w, told, q.id) };
}
// q가 소문을 듣는다. 나에 대한 일이면 나를 보는 눈이 바뀌고, 여럿이 들으면 소문이 돈다고 적는다
function learn(w: World, n: News, q: Id): void {
  if (n.knows.includes(q)) return;
  n.knows.push(q);
  if (q === 'me' || !(n.a === 'me' || (n.k === 'quit' && n.b === 'me'))) return; // 나에 대한 일만
  const d = REP[n.k];
  if (d) bond(w, q, 'me', d);
  const heard = n.knows.filter((id) => id !== n.a && id !== n.b && id !== n.c && id !== 'me').length;
  const say = n.a === 'me' ? RUMOR[n.k] : undefined;
  if (say && !n.loud && heard >= LOUD) {
    n.loud = true;
    log(w, `마을에 ${say({ A: nameOf(n.a), B: n.b ? nameOf(n.b) : '', ...(n.c ? { C: nameOf(n.c) } : {}), F: foe(n.f), h: 0 })} 소문이 돈다.`, ['me'], (d ?? 0) > 0 ? 1 : (d ?? 0) < 0 ? -1 : 0);
  }
}
