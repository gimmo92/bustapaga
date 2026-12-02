# Verifica busta paga

Tool da incorporare in un sito WordPress (iframe) che permette di caricare una busta paga italiana (PDF o foto), verificarne la correttezza e ricevere una spiegazione semplice di ogni voce. L'analisi la fa Claude (Anthropic) tramite una funzione serverless su Vercel.

## Come funziona

```
WordPress (iframe) ──► public/index.html ──POST──► api/analyze.ts ──► Claude API
                                                    (chiave API qui, mai nel browser)
```

- **`public/index.html`**: interfaccia (upload, opzioni facoltative, risultati). Ridimensiona le foto nel browser per stare nei limiti. Comunica l'altezza alla pagina WordPress, così l'iframe si adatta da solo.
- **`api/analyze.ts`**: riceve il file, lo manda a `claude-opus-5-5` con output strutturato (schema Zod) e restituisce: dati del cedolino, totali dal lordo al netto, voci spiegate, controlli (ok / attenzione / errore / non verificabile), giudizio complessivo e domande da fare all'ufficio paghe.
- **`wordpress-embed.html`**: lo snippet da incollare in WordPress.

Nessun file viene salvato: il documento passa in memoria e viene scartato a fine richiesta.

## Deploy su Vercel

1. Importa il repository su [vercel.com/new](https://vercel.com/new) (Framework preset: **Other**, nessun build command).
2. In **Settings → Environment Variables** aggiungi `ANTHROPIC_API_KEY` con la tua chiave da [platform.claude.com](https://platform.claude.com).
3. Fai il deploy. Il tool sarà su `https://<progetto>.vercel.app`.

Test in locale: `npm i -g vercel`, poi `vercel dev` (con `ANTHROPIC_API_KEY` in un file `.env`).

## Email a ogni analisi (facoltativa)

A ogni busta paga analizzata ricevi un'email con esito, periodo, CCNL, livello, lordo e netto (mai dati identificativi), inviata con [SendGrid](https://sendgrid.com). Variabili d'ambiente su Vercel:

- `SENDGRID_API_KEY`: chiave API SendGrid con permesso "Mail Send".
- `NOTIFY_FROM`: mittente **verificato** su SendGrid (Settings → Sender Authentication → Single Sender Verification, oppure dominio autenticato).
- `NOTIFY_EMAIL`: l'indirizzo che riceve gli avvisi (più indirizzi separati da virgola).

Se una delle tre manca, il tool funziona normalmente senza inviare email. Eventuali errori di invio compaiono nei log della funzione su Vercel.

## Incorporare in WordPress

1. Apri `wordpress-embed.html`, sostituisci `https://TUO-PROGETTO.vercel.app` con il tuo URL.
2. In WordPress aggiungi un blocco **HTML personalizzato** e incolla il codice.
3. Colore: cambia `?accent=1f6feb` con il colore del tuo sito (esadecimale senza `#`).

> Se lo snippet viene ripulito dall'editor (alcuni piani WordPress.com tolgono gli `<script>`), l'iframe funziona lo stesso ma con altezza fissa: alza `min-height` (es. `1800px`).

## Da fare prima di andare online

- **Limita chi può incorporare il tool**: in `vercel.json` cambia `frame-ancestors *` in `frame-ancestors https://www.tuosito.it`.
- **Protezione dai costi** (vedi sotto).

## Protezioni anti-abuso

| Livello | Cosa fa | Come attivarlo |
|---|---|---|
| Limite di spesa Anthropic | Tetto mensile sicuro: oltre, l'API si ferma | Console Anthropic → Billing / Limits |
| Rate limit (Upstash Redis) | Max 3 analisi/ora e 6/giorno per IP, max 150/giorno in totale | Vercel → Storage / Marketplace → **Upstash Redis** → collega al progetto (imposta da solo le variabili) |
| Captcha (Cloudflare Turnstile) | Blocca bot e script | Cloudflare → Turnstile → aggiungi sito `bustapaga.vercel.app` → `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` su Vercel |
| Controllo origine | Rifiuta chiamate all'API non partite dalla pagina del tool | Sempre attivo |
| Conteggio token | Rifiuta documenti troppo lunghi prima di pagare l'analisi | Sempre attivo (`MAX_INPUT_TOKENS`, default 30.000) |
| Validazione file | Solo PDF/JPG/PNG/WEBP, max ~3 MB | Sempre attivo |

Limiti modificabili con le variabili `LIMIT_PER_IP_HOUR`, `LIMIT_PER_IP_DAY`, `LIMIT_GLOBAL_DAY`. Se Upstash o Turnstile non sono configurati, quella protezione è disattivata (avviso nei log); se Upstash è configurato ma non risponde, le analisi vengono bloccate.
- **Privacy (GDPR)**: le buste paga contengono dati personali. Aggiorna la privacy policy del sito indicando Anthropic come fornitore che elabora i documenti, e verifica il testo del consenso in `public/index.html`.
- **Disclaimer**: l'analisi è informativa e può contenere errori; il testo in fondo alla pagina dei risultati lo dice già, adattalo se serve.

## Personalizzazioni utili

- **Modello e accuratezza**: `MODEL` e `effort` in `api/analyze.ts` (`effort: "high"` è un buon equilibrio; `"medium"` è più veloce ed economico).
- **Regole di verifica**: il prompt `SYSTEM_PROMPT` in `api/analyze.ts`.
- **Fallback**: la richiesta usa i fallback lato server di Anthropic (`fallbacks: "default"`): se il modello rifiuta una richiesta, l'API la ripete su un modello alternativo. Per disattivarli rimuovi `betas` e `fallbacks`.
