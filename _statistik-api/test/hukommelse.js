// Lager i hukommelsen til test og lokal visning; samme adfærd som TabelLager.
export class HukommelsesLager {
  noegler = new Map()
  koder = new Map()
  raekker = new Map()
  forskellige = new Map()
  async dagsnoegle(dag, ny) {
    if (!this.noegler.has(dag)) this.noegler.set(dag, ny())
    return this.noegler.get(dag)
  }
  async taelKode(dag, kode, loft) {
    const n = (this.koder.get(`${dag}|${kode}`) ?? 0) + 1
    if (n > loft) return null
    this.koder.set(`${dag}|${kode}`, n)
    return n
  }
  async tael(dag, slags, navn, loft = Infinity) {
    const k = JSON.stringify([dag, slags, navn])
    if (!this.raekker.has(k)) {
      const antal = (this.forskellige.get(`${dag}|${slags}`) ?? 0) + 1
      if (antal > loft) return
      this.forskellige.set(`${dag}|${slags}`, antal)
    }
    this.raekker.set(k, (this.raekker.get(k) ?? 0) + 1)
  }
  async tal(fra) {
    return [...this.raekker].map(([k, antal]) => { const [dag, slags, navn] = JSON.parse(k); return { dag, slags, navn, antal } }).filter((r) => r.dag >= fra)
  }
  async sletKoderFoer(d) {
    for (const k of [...this.noegler.keys()]) if (k < d) this.noegler.delete(k)
    for (const k of [...this.koder.keys()]) if (k.split('|')[0] < d) this.koder.delete(k)
  }
  async sletTalFoer(d) {
    for (const k of [...this.raekker.keys()]) if (JSON.parse(k)[0] < d) this.raekker.delete(k)
  }
}
