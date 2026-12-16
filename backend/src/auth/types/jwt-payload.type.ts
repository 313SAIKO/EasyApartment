export interface JwtPayload {
  sub: string;
  version?: number;
  email: string;
  role: string;
  /** Refresh tokens only: the sign-in this token descends from. */
  family?: string;
}
