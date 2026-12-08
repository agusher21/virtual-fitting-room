# Virtual Fitting Room — AI Virtual Try-On

One-screen virtual try-on: upload your photo, pick an outfit, tap **Try it on**, and see yourself wearing it
in under 30 seconds — powered by the [Clothsy](https://clothsy.ai) AI try-on API.

Entry for **HackTheFashion Global'26** (Devpost, $10,000), **Try-On Commerce** track.
Deadline 1 Jan 2027 05:00 WIB · Judging 1–8 Jan 2027.

**Live demo:** https://cobabaju.vercel.app
**Video:** _(YouTube demo link goes here after recording)_

## What it does

- **Upload your photo** (or use the demo photo) — one person, face visible, good light.
- **Pick a garment** from the 3-piece catalog, or **upload your own** garment photo.
- **Try it on** — Clothsy renders you wearing it (usually ~30 s), shown with a **before/after slider**.
- **Compare up to 3 outfits** side by side in the compare tray.
- **3D outfit preview** — a turntable mannequin in the selected outfit's colourway (drag to spin, idle
  breathing + slow auto-rotate). The true fit is the Clothsy photo; the mannequin is the presentation layer.
- **Consent gate + AI labels** — try-on needs a ticked consent box (consenting adult, 18+); results are
  labelled "AI try-on · Clothsy". Bystanders in the demo photo are blurred for privacy.
- **No sign-up, no paywall.**

## More than a thin wrapper

A raw API call gives you one image. Virtual Fitting Room adds the product around it: the one-screen flow, the
before/after comparison, the 3-outfit compare tray, the 3D preview, the consent gate, privacy blurring, and
demo mode — built for shoppers deciding before they buy.

## How the Clothsy API is used

Server-side only (`app/api/tryon/route.ts`, key never in browser code):

1. `POST /images` — upload the person photo and the garment photo (JPEG/PNG ≤ 4 MB, free).
2. `POST /tryons/sync` — start a try-on with `consent: true` and a fresh `Idempotency-Key`.
3. `GET /tryons/{id}` — poll every 2.5 s until `success` (or `failed`), then serve the `resultUrl`.

One credit per successful try-on; failed try-ons are refunded. Rate limits: 12 try-on starts / min.

## Demo mode vs live mode

- **Live mode** — `CLOTHSY_API_KEY` is set in the server environment. Your own photo + any garment runs a
  real try-on.
- **Demo mode** — no key set. The three catalog outfits instantly show **real Clothsy results generated on
  8 Dec 2026** on the demo photo (try-on IDs in `lib/catalog.ts`). Custom photos/garments explain that live
  try-on needs the key.

## Setup

```bash
npm install
# Live try-ons need the key (never commit it):
echo "CLOTHSY_API_KEY=your-key-here" > .env.local
npm run dev     # http://localhost:3000
npm run build && npm run start
```

Deploy on Vercel and set `CLOTHSY_API_KEY` in the project environment variables (Production). No other
env is needed.

## Credits

- Clothsy account: **94 credits left** as of 8 Dec 2026 (100 free per team; 1 used in the 6 Dec test, 5 used
  generating the three demo results incl. one re-run and one garment that did not transfer). About **10
  credits are reserved for the judges' own try-ons** — please keep demo use light so the link keeps working
  through judging.
- Demo photo: the builder's own full-body photo, supplied for this entry. Bystanders in the background are
  blurred for privacy.
- Demo try-ons (all real Clothsy outputs, 8 Dec 2026):
  - White Crew-Neck Tee — `d1da9665-a82f-4dd6-b17f-e84e973be9b3`
  - Denim Trucker Jacket — `64469900-515f-451a-a3e7-9ba087316b71`
  - Navy Oxford Shirt — `a7806fd6-99fc-4725-aef1-ce3f3e309f88`
- One garment was dropped during testing: a batik shirt shown on a model returned a "success" whose shirt
  never transferred (the suit stayed on). Flat-lay / ghost-mannequin garment photos transfer reliably;
  model-worn garment photos do not. The catalog uses flat-lay photos only.

## Tech

Next.js 15 (App Router) · React 19 · Three.js (procedural turntable mannequin, no paid APIs) · Vercel.

## License

MIT — see `LICENSE`.
