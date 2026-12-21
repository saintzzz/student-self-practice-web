import { getSupabase } from './client';

export const errorMessage = (e: unknown): string =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : 'unknown';

/** Resolve the client; null = unconfigured/guest (a legitimate empty
 *  result, not an error). The `rpc` typeof check also keeps older test
 *  mocks that return a bare undefined client safe. */
export async function tryRpcClient(): Promise<{ rpc: (fn: string, args?: Record<string, unknown>) => Promise<unknown> } | null> {
  try {
    const supa = (await getSupabase()) as { rpc?: unknown } | null | undefined;
    return supa && typeof supa.rpc === 'function' ? (supa as never) : null;
  } catch {
    return null;
  }
}
