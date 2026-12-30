import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adgang } from '../src/adgang.js'
import { data, fil, hit, klientIp, side as visSide } from '../src/http.js'
import { LOFT, dag, henviser, oversigt, ryd, side, tael } from '../src/tael.js'
import { HukommelsesLager } from './hukommelse.js'

const ID = '00000000-0000-0000-aaaa-000000000001'
const ENV = { WEBSITE_AUTH_ENABLED: 'True', ADMIN_IDS: `x, ${ID.toUpperCase()}` }
const logget = (id = ID) => new Headers({ 'x-ms-client-principal-id': id, 'x-ms-client-principal-idp': 'aad' })
const req = (headers, url = 'https://t/data?dage=7') => ({ headers, url })
const NU = new Date('2027-01-10T12:00:00Z')
const UA = 'Mozilla/5.0 (iPhone) Mobile'

test('adgang: kun et ID på listen, og kun med login slået til', () => {
  assert.equal(adgang(logget(), ENV).status, 'ja')
  assert.equal(adgang(logget('fremmed'), ENV).status, 'nej')
  assert.equal(adgang(new Headers(), ENV).status, 'login')
  assert.equal(adgang(new Headers({ 'x-ms-client-principal-id': ID }), ENV).status, 'login')
  assert.equal(adgang(logget(), { ADMIN_IDS: ID }).status, 'lukket')
  assert.equal(adgang(logget(), { ...ENV, WEBSITE_AUTH_ENABLED: 'false' }).status, 'lukket')
  for (const ADMIN_IDS of [undefined, '', ' , ']) assert.equal(adgang(logget(), { ...ENV, ADMIN_IDS }).status, 'nej')
})

test('data og side afviser alle andre', async () => {
  const lager = new HukommelsesLager()
  assert.equal((await data(req(new Headers()), lager, ENV)).status, 401)
  assert.equal((await data(req(logget('fremmed')), lager, ENV)).status, 403)
  assert.equal((await data(req(logget()), lager, {})).status, 403)
  assert.equal((await data(req(logget()), lager, ENV)).status, 200)
  assert.equal(visSide(req(new Headers()), ENV).status, 302)
  const nej = visSide(req(logget('<b>x')), ENV)
  assert.equal(nej.status, 403)
  assert.ok(nej.body.includes('&#60;b&#62;x') && !nej.body.includes('id="tal"'))
  const lukket = visSide(req(logget()), {})
  assert.equal(lukket.status, 403)
  assert.ok(!lukket.body.includes(ID))
  assert.ok(visSide(req(logget()), ENV).body.includes('id="tal"'))
})

test('fil: kun listen', () => {
  assert.equal(fil('assets/tokens.css').status, 200)
  assert.equal(fil('oversigt.js').status, 200)
  for (const sti of ['../src/adgang.js', 'assets/../_statistik-api/package.json', 'side/skal.html', 'CLAUDE.md']) assert.equal(fil(sti).status, 404)
})

test('side og henviser tjekkes', () => {
  assert.equal(side({ s: '/' }), '/')
  for (const s of ['/om-mig/', '/postmortem/', '/konventionstraener/viden/2-over-1.html', '/konventionstraener/kort/ms-kald.html', '/fordelingstraeneren/', '/konventionstraener/index.html']) assert.ok(side({ s }), s)
  assert.equal(side({ s: '/konventionstraener/traener.html', k: 'stayman' }), '/konventionstraener/traener.html?k=stayman')
  assert.equal(side({ s: '/fordelingstraeneren/', h: 'spilplan' }), '/fordelingstraeneren/#spilplan')
  assert.equal(side({ s: '/postmortem/', k: 'https://x', h: 'abc' }), '/postmortem/')
  for (const s of ['/hemmelig', '/ordbog/<script>', '/ordbog/../x', 'ordbog/', 5, `/ordbog/${'a'.repeat(200)}`]) assert.equal(side({ s }), null)
  assert.equal(henviser(''), 'direkte')
  assert.equal(henviser('www.google.com'), 'google.com')
  for (const r of ['www.kontraktbridge.dk', 'a b', '<x>.dk', 'localhost', 7]) assert.equal(henviser(r), '')
})

test('tælling: en person pr. dag, ingen IP i lageret, koder slettes', async () => {
  const lager = new HukommelsesLager()
  const i = (nu, ip = '10.1.2.3', ua = UA) => tael(lager, { krop: { s: '/ordbog/', r: 'bridge.dk' }, ip, ua, nu })
  const igaar = new Date('2027-01-09T12:00:00Z')
  await i(igaar); await i(igaar); await i(igaar, '10.9.9.9'); await i(NU)
  assert.equal(await i(NU, '1.1.1.1', 'Googlebot'), false)
  const d = await oversigt(lager, 7, NU)
  assert.equal(d.visninger, 4)
  assert.equal(d.igaar, 2)
  assert.equal(d.idag, 1)
  assert.equal(d.personerPrDag, 2)
  assert.deepEqual(d.sider, [['/ordbog/', 4]])
  assert.deepEqual(d.enhed, { mobil: 4, computer: 0 })
  assert.ok(!JSON.stringify([...lager.koder, ...lager.raekker]).includes('10.1.2.3'))
  assert.notEqual(lager.noegler.get('2027-01-09'), lager.noegler.get('2027-01-10'))
  await ryd(lager, NU)
  assert.deepEqual([...lager.noegler.keys()], ['2027-01-10'])
  assert.ok([...lager.koder.keys()].every((k) => k.startsWith('2027-01-10|')))
  assert.equal((await oversigt(lager, 7, NU)).visninger, 4)
})

test('lofter', async () => {
  const lager = new HukommelsesLager()
  for (let i = 0; i < LOFT.visningerPrKode + 5; i += 1) await tael(lager, { krop: { s: '/' }, ip: '1', ua: UA, nu: NU })
  assert.equal((await oversigt(lager, 7, NU)).visninger, LOFT.visningerPrKode)
})

test('klientens adresse er den sidste i x-forwarded-for', () => {
  assert.equal(klientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1:5000' })), '10.0.0.1')
  assert.equal(klientIp(new Headers({ 'x-forwarded-for': '[2001:db8::1]:443' })), '2001:db8::1')
})

test('dagen følger dansk tid', () => {
  assert.equal(dag(new Date('2027-01-09T23:30:00Z')), '2027-01-10')
  assert.equal(dag(new Date('2027-07-09T21:30:00Z')), '2027-07-09')
})

test('hit: kun fra sitet, højst 1 kB, tælling må gerne fejle', async () => {
  const lager = new HukommelsesLager()
  const kald = (origin, krop, l = lager) => hit({ headers: new Headers({ origin, 'user-agent': UA }), text: async () => krop }, l, { warn() {} }, NU)
  const SITE = 'https://www.kontraktbridge.dk'
  assert.equal((await kald('https://andet.dk', '{"s":"/"}')).status, 403)
  assert.equal((await kald(SITE, 'x')).status, 400)
  assert.equal((await kald(SITE, JSON.stringify({ s: '/', x: 'a'.repeat(2000) }))).status, 413)
  assert.equal((await kald(SITE, 'null')).status, 204)
  assert.equal((await kald(SITE, '{"s":"/"}')).status, 204)
  assert.equal((await oversigt(lager, 7, NU)).visninger, 1)
  assert.equal((await kald(SITE, '{"s":"/"}', {})).status, 204)
})

test('oversigten har Log ud i toppen, kun ét sted', () => {
  const html = readFileSync(new URL('../side/indhold.html', import.meta.url), 'utf8')
  assert.equal(html.split('/.auth/logout').length, 2)
  assert.ok(html.indexOf('/.auth/logout') < html.indexOf('data-dage'))
})
