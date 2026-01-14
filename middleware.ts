// middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  // /record 이하 보호
  if (req.nextUrl.pathname.startsWith("/record")) {
    const auth = req.cookies.get("auth")?.value;
    if (auth !== "1") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }
  return NextResponse.next();
}

// 이 경로들만 검사
export const config = {
  matcher: ["/record/:path*"],
};
