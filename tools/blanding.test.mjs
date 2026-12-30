// Dagens blanding: sammensætningen i assets/blanding.js. Køres med: node --test tools/blanding.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { Blanding } = createRequire(import.meta.url)('../assets/blanding.js');
const nu = new Date(2027, 0, 5, 12).getTime();
const lager = (data = {}) => {
  const m = new Map(Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const post = (ok, due = '2027-01-05') => ({ box: 1, due, log: [{ t: 1, ok, ms: 1 }] });
const spor = (items, lastDay = '2027-01-01') => ({ items, sessions: [], streak: { lastDay, current: 1 } });
const kort = (plan) => plan.stop.map((s) => `${s.id}:${s.n}:${s.fejl}`);

test('en ny bruger får håndevaluering, pointregnskab og modspil', () => {
  assert.deepEqual(kort(Blanding.laeg(lager(), nu)), ['haand:4:0', 'point:4:0', 'modspil:2:0']);
});

test('fejlede kommer først, flest først, og der fyldes op til 10', () => {
  const l = lager({
    'fejl:v1': { v: 1, items: { a: { k: 'x', due: '2027-01-05' }, b: { k: 'x', due: '2027-01-04' }, c: { k: 'x', due: '2027-01-09' } } },
    'modspil:v1': spor({ aflaes: post(false), mark: post(false), andet: post(false), udspil: post(true) }),
    'pointregnskab:v1': spor({ 'blok:EK': post(false) }),
  });
  assert.deepEqual(kort(Blanding.laeg(l, nu)), ['modspil:4:3', 'konv:2:2', 'point:4:1']);
});

test('rigtige og ikke forfaldne tæller ikke som fejl, og gamle filer kan ikke vælte noget', () => {
  const l = lager({ 'fejl:v1': 'ikke json', 'modspil:v1': spor({ a: post(true), b: post(false, '2027-02-01') }), 'spilplan:v1': '[]' });
  assert.equal(Blanding.laeg(l, nu).stop.reduce((a, s) => a + s.fejl, 0), 0);
});

test('spilplan: forfaldne poster, højst 2', () => {
  const l = lager({ 'spilplan:v1': spor({ '1:3NT:4': post(true), '2:3NT:5': post(false), '3:4M:1': post(false) }) });
  assert.equal(Blanding.laeg(l, nu).stop[0].id, 'spilplan');
  assert.equal(Blanding.laeg(l, nu).stop[0].n, 2);
});

test('profilen filtrerer fejl i konventionstræneren', () => {
  const l = lager({ 'fejl:v1': { v: 1, items: { a: { due: '2027-01-05', p: ['turnering'] } } } });
  assert.ok(!Blanding.laeg(l, nu).stop.some((s) => s.id === 'konv'));
  l.setItem('profil', 'turnering');
  assert.equal(Blanding.laeg(l, nu).stop[0].id, 'konv');
});

test('håndevaluering tæller kun den valgte models kort', () => {
  const items = { 'normal:regel': post(false), stik: post(false) };
  assert.equal(Blanding.laeg(lager({ 'haandevaluering:v1': spor(items) }), nu).stop[0].fejl, 1);
});

test('uden gemt plan vises forslaget, og en ufærdig plan fortsætter', () => {
  const l = lager();
  const v = Blanding.visning(l, nu, false);
  assert.equal(v.knap, 'Dagens blanding\u00a0→');
  assert.equal(v.href, '/fordelingstraeneren/#blanding');
  assert.equal(v.linje, '10 opgaver: Håndevaluering 4 · Pointregnskab 4 · Modspil 2');
  const plan = v.plan;
  plan.stop[0].ok = 3; plan.stop[0].total = 4;
  l.setItem('blanding:v1', JSON.stringify(plan));
  const w = Blanding.visning(l, nu, false);
  assert.equal(w.knap, 'Fortsæt dagens blanding\u00a0→');
  assert.equal(w.linje, 'Næste stop er Pointregnskab med 4 opgaver.');
});

test('en klaret plan viser resultatet, og i morgen lægges en ny', () => {
  const plan = { v: 1, dag: Blanding.dag(nu), stop: [{ id: 'haand', n: 4, fejl: 0, ok: 3, total: 4 }, { id: 'point', n: 4, fejl: 0, ok: 3, total: 4 }] };
  const l = lager({ 'blanding:v1': plan });
  const v = Blanding.visning(l, nu, false);
  assert.equal(v.knap, 'Blandingen er klaret ✓');
  assert.equal(v.linje, '6 af 8 rigtige i dag. De 2 forkerte kommer igen i morgen.');
  assert.equal(Blanding.visning(l, nu + 864e5, false).faerdig, false);
});

test('konventionsstoppet går til Konventionstræneren', () => {
  const l = lager({ 'fejl:v1': { v: 1, items: { a: { due: '2027-01-05' } } } });
  assert.match(Blanding.visning(l, nu, false).href, /^\/konventionstraener\/traener\.html\?k=fejl&blanding=1$/);
});
