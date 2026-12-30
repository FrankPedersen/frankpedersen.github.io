// Lageret i Table Storage (funktionens eget lager). Tabellen `tal` har kun samlede tal: PartitionKey er dagen, RowKey
// er slags og navn. Tabellen `dagkoder` har dagens nøgle og koder og tømmes, når døgnet er slut.
import { TableClient, odata } from '@azure/data-tables'
import { getLogLevel, setLogLevel } from '@azure/logger'

// SDK'en skriver adresser med koder i loggen på info og verbose.
if (['info', 'verbose'].includes(getLogLevel())) setLogLevel('warning')

const FORSOEG = 8
const VALG = { abortSignal: undefined, requestOptions: { timeout: 5000 } }
const raekke = (slags, navn) => `${slags}|${Buffer.from(navn, 'utf8').toString('base64url')}`

export class TabelLager {
  constructor(tal, koder) {
    this.talTabel = tal
    this.koder = koder
  }

  static fraForbindelse(forbindelse, valg = {}) {
    return new TabelLager(
      TableClient.fromConnectionString(forbindelse, 'tal', valg),
      TableClient.fromConnectionString(forbindelse, 'dagkoder', valg),
    )
  }

  async opret() {
    await this.talTabel.createTable()
    await this.koder.createTable()
  }

  async #hent(tabel, partitionKey, rowKey) {
    try {
      return await tabel.getEntity(partitionKey, rowKey, VALG)
    } catch (e) {
      if (e?.statusCode === 404) return null
      throw e
    }
  }

  /** Lægger 1 til rækkens antal. `nyOk` afgør, om en ny række må oprettes. Svarer [antal, ny] eller null. */
  async #plus(tabel, partitionKey, rowKey, { loft = Infinity, nyOk = async () => true } = {}) {
    for (let i = 0; i < FORSOEG; i += 1) {
      const r = await this.#hent(tabel, partitionKey, rowKey)
      try {
        if (!r) {
          if (!(await nyOk())) return null
          await tabel.createEntity({ partitionKey, rowKey, antal: 1 }, VALG)
          return [1, true]
        }
        const antal = Number(r.antal) + 1
        if (antal > loft) return null
        await tabel.updateEntity({ partitionKey, rowKey, antal }, 'Merge', { etag: r.etag, ...VALG })
        return [antal, false]
      } catch (e) {
        if (e?.statusCode !== 409 && e?.statusCode !== 412) throw e
      }
    }
    return null // Mange samtidige besøg: dette ene tælles ikke.
  }

  async dagsnoegle(dag, ny) {
    const r = await this.#hent(this.koder, dag, 'noegle')
    if (r) return r.vaerdi
    try {
      await this.koder.createEntity({ partitionKey: dag, rowKey: 'noegle', vaerdi: ny() }, VALG)
    } catch (e) {
      if (e?.statusCode !== 409) throw e
    }
    return (await this.#hent(this.koder, dag, 'noegle')).vaerdi
  }

  async taelKode(dag, kode, loft) {
    return (await this.#plus(this.koder, dag, kode, { loft }))?.[0] ?? null
  }

  async tael(dag, slags, navn, loft = Infinity) {
    // Loftet gælder antal forskellige navne pr. dag; det tælles i en egen række. To samtidige første besøg på samme
    // navn kan tælle det to gange, så loftet nås lidt før; det er godt nok til en bremse.
    const nyOk = loft === Infinity ? undefined : async () => (await this.#plus(this.talTabel, dag, `antal|${slags}`, { loft })) !== null
    await this.#plus(this.talTabel, dag, raekke(slags, navn), { nyOk })
  }

  async tal(fra) {
    const ud = []
    for await (const r of this.talTabel.listEntities({ queryOptions: { filter: odata`PartitionKey ge ${fra}` } })) {
      const [slags, kodet] = r.rowKey.split('|')
      if (slags !== 'antal') ud.push({ dag: r.partitionKey, slags, navn: Buffer.from(kodet, 'base64url').toString('utf8'), antal: Number(r.antal) })
    }
    return ud
  }

  async #slet(tabel, foer) {
    for await (const r of tabel.listEntities({ queryOptions: { filter: odata`PartitionKey lt ${foer}` } })) {
      await tabel.deleteEntity(r.partitionKey, r.rowKey)
    }
  }

  sletKoderFoer(dag) {
    return this.#slet(this.koder, dag)
  }

  sletTalFoer(dag) {
    return this.#slet(this.talTabel, dag)
  }
}

let faelles
/** Lageret med begge tabeller oprettet (createTable gør intet, når tabellen findes). */
export function lagerFraMiljoe(env = process.env) {
  faelles ??= (async () => {
    const lager = TabelLager.fraForbindelse(env.AzureWebJobsStorage)
    await lager.opret()
    return lager
  })().catch((e) => {
    faelles = undefined // næste kald prøver igen
    throw e
  })
  return faelles
}
