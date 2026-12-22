import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/server";

// The confirmation email link lands here.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const { error } = code ? await (await db()).auth.exchangeCodeForSession(code) : { error: true };
  return NextResponse.redirect(new URL(error ? "/login?confirm=failed" : "/dashboard", request.url));
}
