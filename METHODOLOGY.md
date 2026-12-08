# Methodology — Virtual Fitting Room

HackTheFashion Global'26 · Try-On Commerce track · Solo entry (Toni Suherman, team "Banzai").

## Problem

Online shoppers cannot tell how a garment will look on them. Size charts and model photos do not answer
"how does this look on *me*". Returns and hesitation follow.

## Solution

Virtual Fitting Room is a one-screen virtual try-on. Upload your photo, pick a garment, tap Try it on, and see yourself
wearing it in under 30 seconds — then compare up to three outfits and spin a 3D preview of the look.

## How the Clothsy API is used (core of the entry)

Clothsy is not a garnish here; every try-on in the app is a real Clothsy render:

1. The browser sends the person photo + garment photo to our server route (`/api/tryon`), never directly to
   Clothsy — the API key lives server-side only.
2. The server uploads both images (`POST /images`), then starts a try-on (`POST /tryons/sync`,
   `consent: true`, fresh `Idempotency-Key` per try-on) and polls (`GET /tryons/{id}`) until success.
3. The result image is shown with a before/after slider. One credit per successful try-on; failures are
   refunded and never charged.

Verified live on 6 Dec 2026 (first try-on: black tee → white tee in 33 s, face/background untouched) and
again on 8 Dec 2026 (three catalog outfits on the demo photo — see README for try-on IDs).

## What Virtual Fitting Room adds beyond one API call

- One-screen flow with no sign-up and no paywall.
- Before/after slider + 3-outfit compare tray (the shopping decision, not just an image).
- 3D turntable mannequin in the selected outfit's colourway (procedural Three.js, no paid APIs).
- Consent gate (consenting adult, 18+) and "AI try-on" labelling on every result.
- Privacy: bystanders in the demo photo are blurred before the photo is sent to Clothsy.
- Demo mode: when no API key is configured, the three catalog outfits still show real pre-generated Clothsy
  results, so the link always demonstrates the product.

## Testing

- Real try-ons on the demo photo for all three catalog garments (8 Dec 2026) — visually verified: white tee,
  denim jacket (open, over shirt + tie), navy oxford (buttoned, pocket). One failure found and fixed in
  testing: a model-worn batik garment photo returned "success" without transferring the shirt; the catalog
  now uses flat-lay photos only.
- Person-photo gate found in testing: Clothsy rejects multi-person photos ("no clearly largest person").
  The demo photo is cropped to one person and bystanders are blurred.
- End-to-end browser test: build passes, page renders, no console errors (Playwright screenshots in the
  repo's test evidence — see build note in the goal workspace).
- Credits used in development: 6 of 100 (1 test + 5 demo generation incl. one re-run and one non-transfer).
  94 remain; ~10 reserved for judges.

## Limits (honest)

- Try-on quality depends on the input photos: one person, face visible, good light, full body; flat-lay
  garment photos transfer best.
- The 3D mannequin shows the outfit's colourway, not the exact garment drape — the Clothsy photo is the
  source of truth for fit.
- Live try-on needs `CLOTHSY_API_KEY` in the server environment; without it the app runs in demo mode.
