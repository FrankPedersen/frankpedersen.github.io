// Viser admin-siden lokalt med opdigtede tal og login slået til: node vis.js (port 8123).
import { createServer } from 'node:http'
import { data, fil, side } from './src/http.js'
import { tael } from './src/tael.js'
import { HukommelsesLager } from './test/hukommelse.js'

const env = { WEBSITE_AUTH_ENABLED: 'True', ADMIN_IDS: 'lokal' }
const lager = new HukommelsesLager()
const sider = [['/', 9], ['/konventionstraener/', 6], ['/postmortem/', 5], ['/fordelingstraeneren/', 4, { h: 'fordeling' }],
  ['/konventionstraener/traener.html', 3, { k: 'multiforsvar' }], ['/ordbog/', 2], ['/konventionstraener/viden/planen-der-vinder.html', 1]]
for (let d = 89; d >= 0; d -= 1) {
  const nu = new Date(Date.now() - d * 86400000)
  for (let p = 0; p < 8 + ((d * 7) % 13); p += 1) {
    const [s, , e] = sider[(p * p + d) % sider.length]
    await tael(lager, { nu, ip: `10.0.${d}.${p}`, ua: p % 5 < 3 ? 'iPhone' : 'Windows', krop: { s, ...e, r: ['', 'google.com', 'bridge.dk', 'facebook.com'][p % 4] } })
  }
}
createServer(async (q, s) => {
  const url = new URL(q.url, 'http://localhost')
  const req = { url: url.href, headers: new Headers({ 'x-ms-client-principal-id': url.searchParams.get('som') || 'lokal', 'x-ms-client-principal-idp': 'aad' }) }
  const svar = url.pathname === '/oversigt' ? side(req, env) : url.pathname === '/data' ? await data(req, lager, env)
    : url.pathname.startsWith('/fil/') ? fil(url.pathname.slice(5)) : { status: 404, headers: {}, body: '' }
  s.writeHead(svar.status, svar.headers).end(svar.body)
}).listen(8123, '127.0.0.1')
