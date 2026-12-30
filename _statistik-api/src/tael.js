// Optællingen (SPEC-besoegstal.md, Hvad der tælles). Alt fra /hit er fremmede data og tjekkes her.
// IP-adresse og browsertype gemmes aldrig: kun en HMAC med en tilfældig nøgle pr. dag, som slettes efter døgnet.
import { createHmac, randomBytes } from 'node:crypto'

export const SITE = 'https://www.kontraktbridge.dk'
export const LOFT = { visningerPrKode: 200, stier: 600, henvisere: 100 }
const MAANEDER = 25
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview/i
const STI = /^\/(|(om-mig|ordbog|scoring|bridgelove|konventionstraener|fordelingstraeneren|postmortem)(\/[a-z0-9æøå_-]{1,60}){0,3}(\/|\/[a-z0-9æøå_-]{1,60}\.html))$/i
const K = /^[a-z0-9æøå_,-]{1,80}$/i
const HASH = /^[a-zæøå0-9-]{1,30}$/i
const VAERT = /^(?=.{4,80}$)([a-z0-9-]+\.)+[a-z]{2,}$/

/** Dagen i dansk tid som ÅÅÅÅ-MM-DD. */
export function dag(nu = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen' }).format(nu)
}

/** Sidens nøgle: stien, plus k (hvilken træner) og for Fordelingstræneren første del af #. Ugyldigt giver null. */
export function side(krop) {
  const { s, k, h } = krop ?? {}
  if (typeof s !== 'string' || !STI.test(s) || s.includes('..')) return null
  let ud = s.replace(/index\.html$/, '')
  if (typeof k === 'string' && ud.startsWith('/konventionstraener/') && K.test(k)) ud += `?k=${k}`
  if (typeof h === 'string' && ud === '/fordelingstraeneren/' && HASH.test(h)) ud += `#${h}`
  return ud
}

/** Henviserens værtsnavn; '' for sitet selv og ugyldige værdier, 'direkte' uden henviser. */
export function henviser(r) {
  if (r === undefined || r === '') return 'direkte'
  if (typeof r !== 'string') return ''
  const vaert = r.toLowerCase().replace(/^www\./, '')
  if (vaert === 'kontraktbridge.dk' || !VAERT.test(vaert)) return ''
  return vaert
}

export const enhed = (ua) => (/Mobi|Android|iPhone|iPad/i.test(ua) ? 'mobil' : 'computer')

/** Tæller ét besøg. Svarer true, hvis det blev talt. */
export async function tael(lager, { krop, ip, ua, nu = new Date() }) {
  const sti = side(krop)
  if (!sti || !ua || ROBOT.test(ua)) return false
  const d = dag(nu)
  const noegle = await lager.dagsnoegle(d, () => randomBytes(32).toString('hex'))
  const kode = createHmac('sha256', noegle).update(`${ip}\n${ua}`, 'utf8').digest('hex')
  const antal = await lager.taelKode(d, kode, LOFT.visningerPrKode)
  if (antal === null) return false
  if (antal === 1) await lager.tael(d, 'personer', 'alle')
  await lager.tael(d, 'visninger', 'alle')
  await lager.tael(d, 'side', sti, LOFT.stier)
  await lager.tael(d, 'enhed', enhed(ua))
  const fra = henviser(krop.r)
  if (fra) await lager.tael(d, 'fra', fra, LOFT.henvisere)
  return true
}

function dageFoer(d, antal) {
  const t = new Date(`${d}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() - antal)
  return t.toISOString().slice(0, 10)
}

/** Sletter dagskoder og dagsnøgler fra tidligere døgn og tal ældre end 25 måneder. */
export async function ryd(lager, nu = new Date()) {
  const idag = dag(nu)
  await lager.sletKoderFoer(idag)
  await lager.sletTalFoer(dageFoer(idag, Math.round(MAANEDER * 30.44)))
}

const top = (m, n = 20) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n)

/** Tallene for de seneste `dage` døgn (i dag medregnet). */
export async function oversigt(lager, dage, nu = new Date()) {
  const idag = dag(nu)
  const fra = dageFoer(idag, dage - 1)
  const pr = new Map(Array.from({ length: dage }, (_, i) => [dageFoer(idag, dage - 1 - i), 0]))
  const sum = { side: new Map(), fra: new Map(), enhed: new Map() }
  let visninger = 0
  let foerste = null
  for (const r of await lager.tal(fra)) {
    if (!pr.has(r.dag)) continue
    if (!foerste || r.dag < foerste) foerste = r.dag
    if (r.slags === 'personer') pr.set(r.dag, r.antal)
    else if (r.slags === 'visninger') visninger += r.antal
    else sum[r.slags]?.set(r.navn, (sum[r.slags].get(r.navn) ?? 0) + r.antal)
  }
  // Gennemsnittet regnes over hele døgn siden den første dag med tal; i dag er ikke slut og tælles ikke med.
  const hele = [...pr].filter(([d]) => foerste && d >= foerste && d < idag).map(([, n]) => n)
  return {
    dage,
    visninger,
    personerPrDag: hele.length ? Math.round(hele.reduce((a, b) => a + b, 0) / hele.length) : null,
    igaar: pr.get(dageFoer(idag, 1)) ?? 0,
    idag: pr.get(idag),
    prDag: [...pr],
    sider: top(sum.side),
    fra: top(sum.fra, 10),
    enhed: { mobil: sum.enhed.get('mobil') ?? 0, computer: sum.enhed.get('computer') ?? 0 },
  }
}
