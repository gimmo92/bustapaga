// Configurazione pubblica per il frontend (nessun segreto qui).
export function GET(): Response {
  return new Response(
    JSON.stringify({ turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null }),
    { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } },
  );
}
