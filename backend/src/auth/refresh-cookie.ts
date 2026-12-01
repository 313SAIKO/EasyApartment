import { ForbiddenException } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';

/**
 * The refresh token lives only in an httpOnly cookie, so page scripts (and an
 * XSS payload) cannot read it. It is sent only to the auth routes.
 */
export const REFRESH_COOKIE = 'ea_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
/** Header the web app sends with /auth/refresh. A cross-site form cannot set
 * it, and a cross-site script must pass the CORS allowlist to send it. */
export const REFRESH_HEADER = 'x-requested-with';
export const REFRESH_HEADER_VALUE = 'XMLHttpRequest';

type CookieEnvironment = {
  NODE_ENV?: string;
  REFRESH_COOKIE_SAME_SITE?: string;
  JWT_REFRESH_EXPIRATION?: string;
};

export function refreshCookieOptions(
  environment: CookieEnvironment = process.env as CookieEnvironment,
): CookieOptions {
  const sameSite = (environment.REFRESH_COOKIE_SAME_SITE ?? 'lax')
    .trim()
    .toLowerCase();
  if (sameSite !== 'lax' && sameSite !== 'strict' && sameSite !== 'none') {
    throw new Error('REFRESH_COOKIE_SAME_SITE must be lax, strict or none');
  }
  const seconds = Number(environment.JWT_REFRESH_EXPIRATION ?? '604800');
  if (!Number.isInteger(seconds) || seconds <= 0) {
    throw new Error('JWT_REFRESH_EXPIRATION must be a positive integer');
  }
  return {
    httpOnly: true,
    // Browsers reject SameSite=None cookies that are not Secure.
    secure: sameSite === 'none' || environment.NODE_ENV === 'production',
    sameSite,
    path: REFRESH_COOKIE_PATH,
    maxAge: seconds * 1000,
  };
}

export function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

export function clearRefreshCookie(res: Response) {
  const options = refreshCookieOptions();
  delete options.maxAge;
  res.clearCookie(REFRESH_COOKIE, options);
}

/** Read the refresh cookie from the raw header, so no cookie middleware is
 * needed and every other cookie is ignored. */
export function readRefreshCookie(req: Request): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== REFRESH_COOKIE)
      continue;
    const value = part.slice(separator + 1).trim();
    return value || null;
  }
  return null;
}

export function assertRefreshHeader(req: Request) {
  if (req.get(REFRESH_HEADER) !== REFRESH_HEADER_VALUE)
    throw new ForbiddenException('Access denied');
}
