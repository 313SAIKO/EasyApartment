import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request Content-Security-Policy with a nonce (Next.js "proxy", formerly
 * middleware). Next.js reads the nonce from the request's CSP header and adds
 * it to its own scripts and styles, so no inline script or style runs without
 * it. Pages are therefore rendered per request (see app/layout.tsx).
 */
export function buildCsp(nonce: string, apiUrl = process.env.NEXT_PUBLIC_API_URL, dev = false) {
  let apiOrigin = "";
  try {
    apiOrigin = apiUrl ? new URL(apiUrl).origin : "";
  } catch {
    apiOrigin = "";
  }
  return [
    "default-src 'self'",
    // 'strict-dynamic': scripts loaded by a nonce-bearing script are trusted;
    // host allowlists and 'unsafe-inline' are ignored by modern browsers.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    // Avatars, slips and maintenance photos (Cloudinary); the demo QR image.
    "img-src 'self' blob: data: https://res.cloudinary.com https://api.qrserver.com",
    "font-src 'self'",
    `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, undefined, process.env.NODE_ENV === "development");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: static assets and router prefetches need no policy.
      source: "/((?!_next/static|_next/image|favicon.ico|gemini.png).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
