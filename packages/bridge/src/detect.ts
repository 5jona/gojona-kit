import type { EmbeddedHostGlobal, RuntimeEnv } from './types.ts';

/** Returns the active embedded host global (`__GOJONA_HOST__` or legacy `__POCHITA_HOST__`). */
export function getEmbeddedHostGlobal(): EmbeddedHostGlobal | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.__GOJONA_HOST__ ?? window.__POCHITA_HOST__;
}

export interface DetectRuntimeOptions {
  /**
   * When true, `?env=host|ksu|mock|browser` overrides native globals.
   * When false, URL query parameter override is strictly disabled.
   * When omitted, query override is only honored in development builds when no native bridge global exists.
   */
  allowUrlOverride?: boolean;
  /** Legacy alias for allowUrlOverride */
  allowQueryOverride?: boolean;
}

function readQueryEnv(): RuntimeEnv | null {
  try {
    if (typeof window === 'undefined' || !window.location?.search) {
      return null;
    }
    const params = new URLSearchParams(window.location.search);
    const envParam = params.get('env');
    if (
      envParam === 'host' ||
      envParam === 'ksu' ||
      envParam === 'browser' ||
      envParam === 'mock'
    ) {
      return envParam === 'browser' ? 'mock' : (envParam as RuntimeEnv);
    }
  } catch {
    // Ignore malformed query strings in restricted sandboxes.
  }
  return null;
}

/**
 * Detects the active runtime cleanly across embedded host WebViews, KernelSU WebUI,
 * and standalone browser development previews / mocks.
 */
export function detectRuntime(options: DetectRuntimeOptions = {}): RuntimeEnv {
  if (typeof window === 'undefined') {
    return 'mock';
  }

  const allowOverride = options.allowUrlOverride ?? options.allowQueryOverride;

  if (allowOverride === true) {
    const forced = readQueryEnv();
    if (forced) return forced;
  }

  if (typeof getEmbeddedHostGlobal() !== 'undefined') {
    return 'host';
  }

  if (typeof window.ksu !== 'undefined' && typeof window.ksu.exec === 'function') {
    return 'ksu';
  }

  const isDev =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

  if (allowOverride !== false && isDev) {
    const devOverride = readQueryEnv();
    if (devOverride) return devOverride;
  }

  return 'mock';
}

const PLUGIN_ORIGIN_SUFFIX = '.plugins.sideveil.local';

/**
 * Detects the active plugin identifier if running inside a SideVeil plugin container.
 * Inspects explicit override, `window.__GOJONA_HOST__` (or `__POCHITA_HOST__`), virtual origin hostname
 * (`<pluginId>.plugins.sideveil.local`), and `?pluginId=` URL parameter.
 */
export function detectPluginId(override?: string): string | null {
  if (override && override.trim().length > 0) {
    return override.trim();
  }
  const host = getEmbeddedHostGlobal();
  if (host) {
    if (typeof host.getPluginId === 'function') {
      try {
        const id = host.getPluginId();
        if (id && id.trim().length > 0) return id.trim();
      } catch {
        // ignore
      }
    }
    if (typeof host.pluginId === 'string' && host.pluginId.trim().length > 0) {
      return host.pluginId.trim();
    }
  }
  try {
    const rawHost = window.location?.hostname?.trim();
    if (rawHost?.toLowerCase().endsWith(PLUGIN_ORIGIN_SUFFIX)) {
      const candidate = rawHost.slice(0, rawHost.length - PLUGIN_ORIGIN_SUFFIX.length).trim();
      if (candidate.length > 0 && !candidate.startsWith('.') && !candidate.endsWith('.')) {
        return candidate;
      }
    }
  } catch {
    // ignore
  }
  try {
    if (window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('pluginId');
      if (q && q.trim().length > 0) return q.trim();
    }
  } catch {
    // ignore
  }
  return null;
}
