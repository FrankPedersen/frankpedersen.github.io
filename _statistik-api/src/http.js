// Svarene (uafhængige af Azure, så de kan testes og vises lokalt). `req` er { method, url, headers: Headers, text() }.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { adgang } from './adgang.js'
import { SITE, oversigt, tael } from './tael.js'

const ROD = resolve(fileURLToPath(import.meta.url), '..', '..')
// Udrulningen (pak.py) kopierer sitets fælles filer til faelles/; lokalt læses de direkte fra repoet.
const FAELLES = [join(ROD, 'faelles'), resolve(ROD, '..')]
const TYPER = { css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2' }

export const FILER = [
  'assets/tokens.css', 'assets/topbjaelke.css', 'assets/topbjaelke.js', 'assets/footer.js',
  'fonts/tekst.css', 'fonts/symboler.css', 'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2',
  'fonts/manrope-latin.woff2', 'fonts/manrope-latin-ext.woff2', 'fonts/noto-sans-symbols-2.woff2',
]
const EGNE = ['oversigt.css', 'oversigt.js']

const SIKKERHED = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Strict-Transport-Security': 'max-age=31536000',
}

const svar = (status, type, body, ekstra = {}) => ({ status, headers: { ...SIKKERHED, 'Content-Type': type, ...ekstra }, body })
const html = (status, body) => svar(status, 'text/html; charset=utf-8', body)
const json = (status, data) => svar(status, 'application/json; charset=utf-8', JSON.stringify(data))

function laes(sti) {
  for (const rod of FAELLES) {
    try {
      return readFileSync(join(rod, sti))
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
  }
  return null
}

/** GET /fil/{sti}: kun filerne på listerne. Alle er offentlige i forvejen. */
export function fil(sti) {
  const type = TYPER[sti.split('.').pop()]
  const indhold = EGNE.includes(sti) ? readFileSync(join(ROD, 'side', sti)) : FILER.includes(sti) ? laes(sti) : null
  if (!indhold) return svar(404, 'text/plain; charset=utf-8', 'Findes ikke')
  return svar(200, type, indhold, { 'Cache-Control': 'public, max-age=3600' })
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const skal = (indhold) => readFileSync(join(ROD, 'side', 'skal.html'), 'utf8').replace('<!--indhold-->', () => indhold)

/** GET /oversigt */
export function side(req, env = process.env) {
  const a = adgang(req.headers, env)
  if (a.status === 'login') return svar(302, 'text/plain; charset=utf-8', '', { Location: '/.auth/login/aad?post_login_redirect_uri=%2Foversigt' })
  if (a.status === 'ja') return html(200, skal(laes0('indhold.html')))
  const tekst = a.status === 'nej'
    ? `<p class="note">Kontoen er ikke på listen. Kontoens ID er:</p><p class="id">${esc(a.id)}</p><p><a class="knap" href="/.auth/logout?post_logout_redirect_uri=%2Foversigt">Log ud</a></p>`
    : '<p class="note">Login er ikke slået til, så siden er lukket.</p>'
  return html(403, skal(`<div><h1>Ingen adgang</h1>${tekst}</div>`))
}

const laes0 = (navn) => readFileSync(join(ROD, 'side', navn), 'utf8')

/** GET /data?dage=7|30|365 */
export async function data(req, lager, env = process.env, nu = new Date()) {
  const a = adgang(req.headers, env)
  if (a.status !== 'ja') return json(a.status === 'login' ? 401 : 403, { fejl: 'ingen adgang' })
  const dage = Number(new URL(req.url).searchParams.get('dage'))
  return json(200, await oversigt(lager, [7, 30, 365].includes(dage) ? dage : 30, nu))
}

/** Den sidste adresse i x-forwarded-for er den, platformen selv har sat på; resten kan afsenderen have skrevet. */
export function klientIp(headers) {
  const v = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || headers.get('x-client-ip')?.trim() || ''
  const klammer = /^\[([^\]]+)\](?::\d+)?$/.exec(v)
  if (klammer) return klammer[1]
  return /^[\d.]+:\d+$/.test(v) ? v.slice(0, v.lastIndexOf(':')) : v
}

/** POST /hit: anonym. Svarer altid 204 til sitet selv, også når besøget ikke tælles. */
export async function hit(req, lager, log = console, nu = new Date()) {
  const tom = (status) => ({ status, headers: { 'Cache-Control': 'no-store' } })
  if (req.headers.get('origin') !== SITE) return tom(403)
  if (Number(req.headers.get('content-length') || 0) > 1024) return tom(413)
  let krop
  try {
    const raa = await req.text()
    if (Buffer.byteLength(raa) > 1024) return tom(413)
    krop = JSON.parse(raa)
  } catch {
    return tom(400)
  }
  try {
    await tael(lager, { krop, ip: klientIp(req.headers), ua: req.headers.get('user-agent') || '', nu })
  } catch (e) {
    log.warn(`tal: lageret fejlede (${e?.name || 'Error'})`)
  }
  return tom(204)
}
