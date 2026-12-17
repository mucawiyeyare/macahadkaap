import { AsyncLocalStorage } from 'node:async_hooks';

// Which institute the current request belongs to.
const storage = new AsyncLocalStorage();

export const getTenant = () => storage.getStore() || null;

/** Run `fn` limited to one institute ({ _id, code, name }). */
export const runWithTenant = (institute, fn) => storage.run({ institute }, async () => await fn());

/** Run `fn` across all institutes. Only for login, super admin, seed and startup tasks. */
export const runUnscoped = (fn) => storage.run({ unscoped: true }, async () => await fn());

/** Express helper: continue the request inside one institute. */
export const enterTenant = (institute, next) => storage.run({ institute }, next);
