import { NextResponse } from "next/server";

/** Tells the frontend whether live Clothsy try-on is configured. */
export async function GET() {
  return NextResponse.json({ live: Boolean(process.env.CLOTHSY_API_KEY) });
}
