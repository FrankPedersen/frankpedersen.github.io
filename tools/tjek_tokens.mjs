// Tjekker, at kopierne af assets/tokens.css i de andre repoer er byte for byte som kilden (docs/DESIGN.md).
//   node tools/tjek_tokens.mjs          de lokale kopier i mapperne ved siden af
//   node tools/tjek_tokens.mjs --skriv  kopierer kilden ud i de andre repoer
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROD = join(dirname(fileURLToPath(import.meta.url)), '..');
const KILDE = join(ROD, 'assets', 'tokens.css');
const KOPIER = [['konventionstraener', 'assets/tokens.css'], ['fordelingstraeneren', 'src/tokens.css'], ['postmortem', 'src/tokens.css']];
const skriv = process.argv.includes('--skriv');
let fejl = 0;
for (const [repo, sti] of KOPIER) {
  // Mapperne på Franks computer hedder som repoet eller uden æ: begge skrivemåder prøves.
  const navne = [repo, { konventionstraener: 'Konventionstræner', fordelingstraeneren: 'Fordelingstræneren', postmortem: 'Postmortem' }[repo]];
  const mappe = navne.map((n) => join(ROD, '..', n)).find((m) => existsSync(m));
  if (!mappe) { console.log(`---- ${repo}: mappen findes ikke`); fejl++; continue; }
  const fil = join(mappe, sti);
  if (skriv) copyFileSync(KILDE, fil);
  const ens = existsSync(fil) && readFileSync(fil).equals(readFileSync(KILDE));
  console.log(`${ens ? 'ok  ' : 'FEJL'} ${repo}/${sti}`);
  if (!ens) fejl++;
}
process.exit(fejl ? 1 : 0);
