// TabelLager mod Azurite (hentes med npx første gang).
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { TabelLager } from '../src/lager.js'
import { oversigt, ryd, tael } from '../src/tael.js'

const PORT = 10123
const FORBINDELSE = `DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;TableEndpoint=http://127.0.0.1:${PORT}/devstoreaccount1;`
let azurite, lager

before(async () => {
  azurite = spawn('npx', ['--yes', '--package=azurite@3.37.0', 'azurite-table', '--inMemoryPersistence', '--silent', '--disableTelemetry', '--skipApiVersionCheck', '--tablePort', String(PORT)], { stdio: 'ignore', shell: process.platform === 'win32', detached: process.platform !== 'win32' })
  lager = TabelLager.fraForbindelse(FORBINDELSE, { allowInsecureConnection: true, retryOptions: { maxRetries: 0 } })
  for (let i = 0; ; i += 1) {
    try { await lager.opret(); break } catch (e) {
      if (i > 240) throw e
      await new Promise((r) => setTimeout(r, 500))
    }
  }
})
// På Windows er azurite et barnebarn af skallen, så hele procestræet skal lukkes.
after(() => { process.platform === 'win32' ? spawnSync('taskkill', ['/T', '/F', '/PID', String(azurite.pid)]) : process.kill(-azurite.pid) })

test('tæller, holder loft og sletter', async () => {
  const igaar = new Date('2027-01-09T12:00:00Z'), nu = new Date('2027-01-10T12:00:00Z')
  const i = (t, ip) => tael(lager, { krop: { s: '/konventionstraener/traener.html', k: 'stayman' }, ip, ua: 'Mozilla', nu: t })
  await i(igaar, '1'); await i(igaar, '1'); await Promise.all([i(igaar, '2'), i(igaar, '3'), i(igaar, '4')])
  await lager.tael('2027-01-09', 'fra', 'a.dk', 3); await lager.tael('2027-01-09', 'fra', 'b.dk', 3)
  await lager.tael('2027-01-09', 'fra', 'c.dk', 3); await lager.tael('2027-01-09', 'fra', 'a.dk', 3)
  let d = await oversigt(lager, 7, nu)
  assert.equal(d.visninger, 5)
  assert.equal(d.igaar, 4)
  assert.deepEqual(d.sider, [['/konventionstraener/traener.html?k=stayman', 5]])
  assert.deepEqual(d.fra.filter(([n]) => n !== 'direkte'), [['a.dk', 2], ['b.dk', 1]])
  await ryd(lager, nu)
  assert.equal(await lager.taelKode('2027-01-09', 'ny', 5), 1) // tabellen var tømt for dagen
  d = await oversigt(lager, 7, nu)
  assert.equal(d.visninger, 5)
})
