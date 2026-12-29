import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_COOKIE } from "@/lib/auth-helpers";

const ALLOWED_DEMO_EMAILS = new Set([
  "admin@taskflow.io",
  "raynar@taskflow.io",
  "budi@taskflow.io",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!ALLOWED_DEMO_EMAILS.has(email)) {
      return NextResponse.json({ error: "Invalid demo account" }, { status: 400 });
    }

    const res = NextResponse.json({ email });
    res.cookies.set(DEMO_USER_COOKIE, email, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
