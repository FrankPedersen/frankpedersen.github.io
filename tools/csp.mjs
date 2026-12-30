// Content-Security-Policy og referrer som meta-tags (SPEC-sikkerhed-csp.md). GitHub Pages kan ikke sætte headers,
// så politikken står i hver side. Meta-CSP kan ikke frame-ancestors, report-uri og sandbox.
//   node tools/csp.mjs          tjekker, at hver side har den forventede politik (CI)
//   node tools/csp.mjs dist --skriv  skriver politikken i den byggede mappe (Vite-repoer: sidernes kilde har ingen politik, fordi dev-serveren indsætter egne scripts)
//   node tools/csp.mjs --stdin <sti>  html på stdin, siden med politik på stdout (til generatorerne)
//   node tools/csp.mjs --skriv  skriver politikken ind i siderne (kør efter hver bygning af genererede sider)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARG = process.argv.includes('--stdin') ? undefined : process.argv.slice(2).find((a) => !a.startsWith('--'));
// Uden mappe er roden repoet; i et Vite-repo gives den byggede mappe (dist), som får politikken efter bygningen.
const ROD = ARG ? resolve(ARG) : join(fileURLToPath(import.meta.url), '..', '..');
const SPRING_OVER = new Set(['.git', 'node_modules', 'docs', '_design', 'design', 'tools', '_kontakt-api', 'tests', 'dist', 'pools', 'data']);
/** Eksterne adresser, en bestemt side må hente fra (connect-src), efter stien fra roden. */
const CONNECT = { 'om-mig/index.html': ['https://kontraktbridge-kontakt.azurewebsites.net'] };
/** Besøgstælleren (SPEC-besoegstal.md); alle sider sender til den. */
const TAELLER = 'https://kontraktbridge-tal.azurewebsites.net';
const REFERRER = '<meta name="referrer" content="strict-origin-when-cross-origin">';
const CSP_RE = /[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n?/gi;
const REF_RE = /[ \t]*<meta name="referrer"[^>]*>\r?\n?/gi;

export function hashes(html) {
  const ud = [];
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attr = m[1];
    if (/\bsrc\s*=/i.test(attr)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attr)?.[1]?.toLowerCase();
    if (type && type !== 'module' && type !== 'text/javascript') continue; // JSON-LD og andre data
    const tekst = m[2].replace(/\r\n?/g, '\n'); // HTML-tolkeren gør linjeskift til \n, før browseren hasher
    ud.push("'sha256-" + createHash('sha256').update(tekst, 'utf8').digest('base64') + "'");
  }
  return [...new Set(ud)];
}

export function politik(html, sti) {
  const connect = ["'self'", TAELLER, ...(CONNECT[sti] ?? [])].join(' ');
  return [
    "default-src 'self'",
    ["script-src 'self'", ...hashes(html)].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connect}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function filer(mappe) {
  return readdirSync(mappe).flatMap((n) => {
    const sti = join(mappe, n);
    if (statSync(sti).isDirectory()) return SPRING_OVER.has(n) ? [] : filer(sti);
    return n.endsWith('.html') ? [sti] : [];
  });
}

export function medPolitik(html, sti) {
  const ren = html.replace(CSP_RE, '').replace(REF_RE, '');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${politik(ren, sti)}">\n${REFERRER}\n`;
  const charset = /<meta\s+charset=[^>]*>[ \t]*\r?\n?/i.exec(ren);
  if (charset) return ren.slice(0, charset.index + charset[0].length) + meta + ren.slice(charset.index + charset[0].length);
  return ren.replace(/<head[^>]*>\s*/i, (h) => h + meta);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--stdin')) {
  // Bruges af generatorerne: html på stdin, siden med politik på stdout. Næste argument er sidens sti fra roden.
  const sti = process.argv[process.argv.indexOf('--stdin') + 1];
  process.stdout.write(medPolitik(readFileSync(0, 'utf8'), sti));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const skriv = process.argv.includes('--skriv');
  const fejl = [];
  let antal = 0;
  for (const f of filer(ROD)) {
    const sti = relative(ROD, f).split(sep).join('/');
    const html = readFileSync(f, 'utf8');
    if (!/<head[\s>]/i.test(html)) continue; // brudstykker og skabeloner uden head
    const ny = medPolitik(html, sti);
    antal++;
    if (ny !== html) {
      if (skriv) writeFileSync(f, ny); else fejl.push(sti);
    }
  }
  if (fejl.length) {
    console.error(`CSP mangler eller er forældet i ${fejl.length} sider (kør: node tools/csp.mjs --skriv):\n` + fejl.slice(0, 15).map((x) => ' - ' + x).join('\n'));
    process.exit(1);
  }
  console.log(skriv ? `CSP skrevet i ${antal} sider.` : `CSP ok i ${antal} sider.`);
}
