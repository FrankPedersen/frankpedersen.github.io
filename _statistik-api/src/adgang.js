// Hvem må se tallene (SPEC-besoegstal.md, Positivliste). Lukket som udgangspunkt: tal udleveres kun, når Azure App
// Service Authentication er slået til, brugeren er logget ind med Microsoft, og ID'et står i ADMIN_IDS.
// Headerne x-ms-client-principal-* sættes af platformen og kan ikke sættes udefra, så længe login er slået til;
// derfor kræves WEBSITE_AUTH_ENABLED også.
export function adgang(headers, env = process.env) {
  if (String(env.WEBSITE_AUTH_ENABLED).toLowerCase() !== 'true') return { status: 'lukket' }
  const id = (headers.get('x-ms-client-principal-id') || '').trim()
  const udbyder = (headers.get('x-ms-client-principal-idp') || '').toLowerCase()
  if (!id || udbyder !== 'aad') return { status: 'login' }
  const liste = String(env.ADMIN_IDS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return liste.includes(id.toLowerCase()) ? { status: 'ja', id } : { status: 'nej', id }
}
