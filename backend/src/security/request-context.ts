import { AsyncLocalStorage } from 'node:async_hooks';

/** Who made the current request, for security events logged deeper in the call. */
export type RequestContext = {
  requestId: string;
  ip?: string;
  method: string;
  path: string;
  userId?: string;
  role?: string;
};

export const requestContext = new AsyncLocalStorage<RequestContext>();

/** Record the authenticated user once a guard has validated the token. */
export function setRequestUser(userId: string, role: string) {
  const context = requestContext.getStore();
  if (context) {
    context.userId = userId;
    context.role = role;
  }
}
