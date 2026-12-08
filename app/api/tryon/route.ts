import { NextRequest, NextResponse } from "next/server";
import { GARMENTS } from "@/lib/catalog";

const BASE =
  process.env.CLOTHSY_API_BASE_URL ||
  "https://api.clothsyai.fabricvton.com/api/v1";

function key(): string | null {
  return process.env.CLOTHSY_API_KEY || null;
}

async function clothsy(
  path: string,
  init: RequestInit
): Promise<{ status: number; json: unknown }> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${key()}`,
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
    },
    // Clothsy must never see a redirect we did not ask for.
    redirect: "manual",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 500) };
  }
  return { status: res.status, json };
}

async function uploadImage(file: File): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > 4 * 1024 * 1024) {
    throw new Error("Image is larger than 4 MB.");
  }
  const form = new FormData();
  form.append("file", new Blob([buf], { type: file.type || "image/jpeg" }), "photo.jpg");
  const { status, json } = await clothsy("/images", { method: "POST", body: form });
  if (status !== 200 && status !== 201) {
    throw new Error(`Clothsy upload failed (HTTP ${status}): ${JSON.stringify(json)}`);
  }
  const id = (json as { id?: string }).id;
  if (!id) throw new Error("Clothsy upload returned no image id.");
  return String(id);
}

/**
 * POST /api/tryon
 * Form fields: person (File, required) OR personDemo ("1" to use the demo photo),
 * garment (File) OR garmentId (one of the catalog ids).
 *
 * Live mode (CLOTHSY_API_KEY set): uploads both images to Clothsy, starts a
 * try-on and returns { tryonId, status }. The client then polls GET ?id=.
 * Demo mode (no key): returns the pre-generated Clothsy result for the demo
 * photo + catalog garment instantly, labelled demo: true. Custom photos in
 * demo mode get a clear 503 explaining live try-on needs the key.
 */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const garmentId = String(form.get("garmentId") || "");
    const garmentFile = form.get("garment") as File | null;
    const personFile = form.get("person") as File | null;
    const personDemo = form.get("personDemo") === "1";

    const garment = GARMENTS.find((g) => g.id === garmentId);
    if (!garment && !garmentFile) {
      return NextResponse.json(
        { error: "Pick a garment from the catalog or upload your own." },
        { status: 400 }
      );
    }
    if (!personFile && !personDemo) {
      return NextResponse.json(
        { error: "Upload your photo or use the demo photo." },
        { status: 400 }
      );
    }

    const apiKey = key();

    // ---- Demo mode: no key configured -----------------------------------
    if (!apiKey) {
      if (garment && personDemo) {
        return NextResponse.json({
          demo: true,
          tryonId: garment.tryonId,
          status: "success",
          resultUrl: garment.demoResult,
          message:
            "Demo result — a real Clothsy try-on generated earlier on the demo photo. Live try-on unlocks once CLOTHSY_API_KEY is set on the server.",
        });
      }
      return NextResponse.json(
        {
          error:
            "Live try-on is not configured on this deployment yet (no Clothsy API key). Try one of the three demo outfits on the demo photo, or set CLOTHSY_API_KEY in the server environment.",
          code: "LIVE_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    // ---- Live mode --------------------------------------------------------
    let personImageId: string;
    if (personDemo) {
      const res = await fetch(`${req.nextUrl.origin}/demo/person.jpg`);
      if (!res.ok) throw new Error("Could not load the demo photo.");
      const buf = Buffer.from(await res.arrayBuffer());
      const form2 = new FormData();
      form2.append("file", new Blob([buf], { type: "image/jpeg" }), "photo.jpg");
      const up = await clothsy("/images", { method: "POST", body: form2 });
      if (up.status !== 200 && up.status !== 201) {
        throw new Error(`Clothsy upload failed (HTTP ${up.status}).`);
      }
      personImageId = String((up.json as { id?: string }).id);
    } else if (personFile) {
      personImageId = await uploadImage(personFile);
    } else {
      return NextResponse.json({ error: "Missing person photo." }, { status: 400 });
    }

    let garmentImageId: string;
    if (garmentFile) {
      garmentImageId = await uploadImage(garmentFile);
    } else if (garment) {
      const res = await fetch(`${req.nextUrl.origin}${garment.image}`);
      if (!res.ok) throw new Error("Could not load the catalog garment image.");
      const buf = Buffer.from(await res.arrayBuffer());
      const form2 = new FormData();
      form2.append("file", new Blob([buf], { type: "image/jpeg" }), "garment.jpg");
      const up = await clothsy("/images", { method: "POST", body: form2 });
      if (up.status !== 200 && up.status !== 201) {
        throw new Error(`Clothsy upload failed (HTTP ${up.status}).`);
      }
      garmentImageId = String((up.json as { id?: string }).id);
    } else {
      return NextResponse.json({ error: "Missing garment." }, { status: 400 });
    }

    const idempotencyKey = crypto.randomUUID().replace(/-/g, "");
    const { status, json } = await clothsy("/tryons/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        personImageId,
        garmentImageId,
        consent: true,
        title: garment ? garment.name : "Custom garment",
      }),
    });
    if (status !== 200 && status !== 201) {
      const code = (json as { code?: string }).code;
      if (status === 402 || code === "INSUFFICIENT_CREDITS") {
        return NextResponse.json(
          { error: "The Clothsy account is out of try-on credits.", code },
          { status: 402 }
        );
      }
      if (status === 422) {
        return NextResponse.json(
          {
            error:
              "Clothsy could not use one of the photos — use a well-lit photo of one person, face clearly visible, and a clear garment photo.",
            code,
            detail: json,
          },
          { status: 422 }
        );
      }
      return NextResponse.json(
        { error: `Clothsy try-on failed (HTTP ${status}).`, detail: json },
        { status: 502 }
      );
    }
    const data = json as { id?: string; status?: string };
    return NextResponse.json({ tryonId: data.id, status: data.status || "pending" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * GET /api/tryon?id=<tryonId> — poll one try-on.
 * Returns { status, resultUrl? }. Demo try-ons are already "success" and
 * never reach this endpoint.
 */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing try-on id." }, { status: 400 });
  }
  const apiKey = key();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Live try-on is not configured on this deployment.", code: "LIVE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }
  try {
    const { status, json } = await clothsy(`/tryons/${encodeURIComponent(id)}`, {
      method: "GET",
    });
    if (status !== 200) {
      return NextResponse.json(
        { error: `Clothsy status check failed (HTTP ${status}).`, detail: json },
        { status: 502 }
      );
    }
    const data = json as { status?: string; resultUrl?: string; message?: string };
    return NextResponse.json({
      status: data.status,
      resultUrl: data.resultUrl || null,
      message: data.message || null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
