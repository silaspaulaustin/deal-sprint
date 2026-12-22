import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const open = ["/", "/login", "/signup", "/suspended", "/auth/callback", "/auth/reset", "/forgot-password", "/terms", "/privacy"];

// Runs before every page: keeps the sign-in fresh and sends signed-out visitors to the sign-in page.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && !open.includes(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return response;
}

export const config = { matcher: ["/((?!_next/|favicon|icon|.*\\.(?:svg|png|ico|woff2?)$).*)"] };
