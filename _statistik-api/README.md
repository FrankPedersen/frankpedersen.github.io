# Besøgstal til Kontraktbridge

Azure Function App'en `kontraktbridge-tal` (SPEC-besoegstal.md): tæller besøg uden cookies og viser tallene på
`/oversigt` for dem, der står på positivlisten. Mappen begynder med `_`, så GitHub Pages ikke udgiver den.

| Adresse | Hvem | Hvad |
| --- | --- | --- |
| `POST /hit` | alle (kun med sitets `Origin`) | ét besøg: `{"s":"/ordbog/","r":"google.com"}` |
| `GET /oversigt`, `GET /data?dage=7\|30\|365` | kun ID'er i `ADMIN_IDS` | siden og tallene |
| `GET /fil/…` | alle | sidens stilark, scripts og skrifter |

Timeren `ryd` sletter hver time dagskoder og dagsnøgler fra tidligere døgn og tal ældre end 25 måneder.
Tabellerne `tal` og `dagkoder` oprettes af funktionen selv.

## Lokalt

```bash
npm ci
npm test            # testen af lageret starter Azurite med npx
npm run vis         # admin-siden med opdigtede tal på http://127.0.0.1:8123/oversigt
```

## App-indstillinger

Sættes i Azure, aldrig i filer i repoet:

- `ADMIN_IDS`: positivlisten, kommaseparerede ID'er. Et nyt ID ses på 403-siden, når personen er logget ind.
- `MICROSOFT_PROVIDER_AUTHENTICATION_SECRET`: app-registreringens hemmelighed. Den udløber og skal fornyes.
- `FUNCTIONS_REQUEST_BODY_SIZE_LIMIT`: `4096`.

## Oprettelse (én gang)

1. Lagerkonto og Function App i gruppen `Kontraktbridge`: Node, Flex Consumption, uden Application Insights
   (`az functionapp create --flexconsumption-location … --disable-app-insights true`), og `--https-only true`.
2. App-registrering i Microsoft Entra med redirect
   `https://kontraktbridge-tal.azurewebsites.net/.auth/login/aad/callback`, ID-tokens slået til og en kontotype, der
   passer til Franks konto.
3. Authentication på Function App'en: Microsoft-udbyderen, **Allow unauthenticated access** (tællingen er anonym;
   `/oversigt` og `/data` tjekker selv), token store slået til.

Er adressen en anden end `kontraktbridge-tal.azurewebsites.net`, skal den rettes i `assets/topbjaelke.js`,
`admin/index.html`, csp-scriptet i alle fire repoer og `src/tael.ts` i de to apps.

## Udrulning

```bash
python pak.py
az functionapp deployment source config-zip -g Kontraktbridge -n kontraktbridge-tal --src tal.zip --build-remote true
```

Bagefter: `/data` uden login svarer 401, `/oversigt` sender til login, en konto uden for listen får 403, og to kald til
`/hit` fra samme maskine med hver sin `X-Forwarded-For` tæller som én person.
