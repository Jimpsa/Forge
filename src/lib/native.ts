// Calls Voimo's own native plugins (barcode scanner, live activity) straight through the Capacitor bridge.
// The usual registerPlugin() proxy decides once, when the page loads, whether a plugin exists; if the page
// loaded before the app announced the plugin (e.g. after an over-the-air update), it wrongly says
// "not implemented" for the rest of the session. Asking the bridge directly avoids that.
/* eslint-disable @typescript-eslint/no-explicit-any */
const cap = () => (typeof window !== 'undefined' ? (window as any).Capacitor : undefined);

const unimplemented = () => Object.assign(new Error('not implemented'), { code: 'UNIMPLEMENTED' });

export function nativeCall<T = any>(plugin: string, method: string, options: Record<string, unknown> = {}): Promise<T> {
  const c = cap();
  if (!c?.nativePromise || !c.isNativePlatform?.()) return Promise.reject(unimplemented());
  return c.nativePromise(plugin, method, options);
}

/** Like nativeCall, but gives up after `ms` (a missing native plugin never answers). */
export function nativeCallWithin<T = any>(ms: number, plugin: string, method: string, options: Record<string, unknown> = {}): Promise<T> {
  return Promise.race([
    nativeCall<T>(plugin, method, options),
    new Promise<T>((_, reject) => setTimeout(() => reject(unimplemented()), ms)),
  ]);
}
