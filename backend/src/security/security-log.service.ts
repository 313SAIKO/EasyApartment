import { Injectable } from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { requestContext } from './request-context';

/** Every event the API records. See docs/security/security-events.md. */
export type SecurityEventName =
  | 'auth.login.success'
  | 'auth.login.failure'
  | 'auth.refresh.success'
  | 'auth.refresh.failure'
  | 'auth.logout'
  | 'auth.password.changed'
  | 'auth.password.change_failed'
  | 'admin.user.created'
  | 'admin.password.reset'
  | 'access.denied'
  | 'rate_limit.exceeded'
  | 'upload.rejected';

type Outcome = 'success' | 'failure';
type Severity = 'info' | 'low' | 'medium' | 'high';

export type SecurityEvent = {
  timestamp: string;
  log_type: 'security';
  event: SecurityEventName;
  outcome: Outcome;
  severity: Severity;
  request_id?: string;
  source_ip?: string;
  method?: string;
  path?: string;
  user_id?: string;
  role?: string;
  reason?: string;
  target_user_id?: string;
  email_hash?: string;
  status?: number;
};

type Details = Pick<
  SecurityEvent,
  'reason' | 'target_user_id' | 'email_hash' | 'status' | 'user_id' | 'role'
>;

const SEVERITY: Record<SecurityEventName, Severity> = {
  'auth.login.success': 'info',
  'auth.login.failure': 'low',
  'auth.refresh.success': 'info',
  'auth.refresh.failure': 'medium',
  'auth.logout': 'info',
  'auth.password.changed': 'info',
  'auth.password.change_failed': 'low',
  'admin.user.created': 'info',
  'admin.password.reset': 'medium',
  'access.denied': 'medium',
  'rate_limit.exceeded': 'medium',
  'upload.rejected': 'medium',
};

/**
 * Writes one JSON line per security event to stdout, where Render, Docker or a
 * SIEM agent (e.g. Wazuh) can collect it. Events never contain passwords,
 * tokens, cookies, file contents or raw email addresses.
 */
@Injectable()
export class SecurityLog {
  private readonly hashKey: Buffer;
  /** Replaceable in tests; off under Jest or with SECURITY_LOG=off. */
  sink: (line: string) => void;

  constructor() {
    const secret =
      process.env.SECURITY_LOG_KEY ?? process.env.JWT_ACCESS_SECRET;
    // Keyed hash: the same email correlates across events, but a list of
    // known emails cannot be hashed to reverse it without the server secret.
    this.hashKey = secret
      ? createHmac('sha256', secret).update('security-log/email').digest()
      : randomBytes(32);
    const off =
      process.env.SECURITY_LOG === 'off' || process.env.NODE_ENV === 'test';
    // Optional copy to a file, for a log shipper or SIEM agent to forward.
    const file = process.env.SECURITY_LOG_FILE?.trim();
    const stream =
      !off && file ? createWriteStream(file, { flags: 'a' }) : undefined;
    stream?.on('error', () => undefined);
    this.sink = off
      ? () => undefined
      : (line) => {
          process.stdout.write(`${line}\n`);
          stream?.write(`${line}\n`);
        };
  }

  emailHash(email: string) {
    return createHmac('sha256', this.hashKey)
      .update(email.trim().toLowerCase())
      .digest('hex')
      .slice(0, 16);
  }

  record(event: SecurityEventName, outcome: Outcome, details: Details = {}) {
    const context = requestContext.getStore();
    const entry: SecurityEvent = {
      timestamp: new Date().toISOString(),
      log_type: 'security',
      event,
      outcome,
      severity: SEVERITY[event],
      request_id: context?.requestId,
      source_ip: context?.ip,
      method: context?.method,
      path: context?.path,
      user_id: details.user_id ?? context?.userId,
      role: details.role ?? context?.role,
      ...details,
    };
    try {
      this.sink(JSON.stringify(entry));
    } catch {
      // Logging must never break the request.
    }
  }
}
