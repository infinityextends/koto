import dns from "node:dns/promises";
import net from "node:net";

export const SSRF_TIMEOUT_MS = 5000;
export const SSRF_MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

export class ResponseTooLargeError extends Error {
  constructor(message = "Response exceeded maximum allowed size of 2 MB") {
    super(message);
    this.name = "ResponseTooLargeError";
  }
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    result = (result << 8) | num;
  }
  return result >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const intVal = ipv4ToInt(ip);
  if (intVal === null) return true;

  const ranges: Array<[number, number]> = [
    [0x00000000, 0x00ffffff], // 0.0.0.0/8
    [0x0a000000, 0x0affffff], // 10.0.0.0/8 (RFC1918)
    [0x64400000, 0x647fffff], // 100.64.0.0/10 (CGNAT)
    [0x7f000000, 0x7fffffff], // 127.0.0.0/8 (Loopback)
    [0xa9fe0000, 0xa9feffff], // 169.254.0.0/16 (Link-local & Metadata 169.254.169.254)
    [0xac100000, 0xac1fffff], // 172.16.0.0/12 (RFC1918)
    [0xc0000000, 0xc00000ff], // 192.0.0.0/24
    [0xc0a80000, 0xc0a8ffff], // 192.168.0.0/16 (RFC1918)
    [0xc6120000, 0xc613ffff], // 198.18.0.0/15
    [0xe0000000, 0xffffffff], // 224.0.0.0/4 Multicast & 240.0.0.0/4 Reserved
  ];

  return ranges.some(([start, end]) => intVal >= start && intVal <= end);
}

function isBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase().split("%")[0];
  if (normalized === "::" || normalized === "::1") {
    return true;
  }

  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (normalized.startsWith("::ffff:")) {
    const rest = normalized.slice(7);
    if (net.isIPv4(rest)) {
      return isBlockedIpv4(rest);
    }
    const hexParts = rest.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(ipv4);
      }
    }
  }

  // Unique Local Addresses fc00::/7 (fc.. or fd..)
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }

  // Link-local fe80::/10 (fe80..febf)
  if (/^fe[89ab][0-9a-f]:/i.test(normalized) || normalized.startsWith("fe80")) {
    return true;
  }

  // Multicast ff00::/8
  if (normalized.startsWith("ff")) {
    return true;
  }

  return false;
}

/**
 * Returns true if the given IPv4 or IPv6 address belongs to a private,
 * loopback, link-local, metadata, or reserved range.
 */
export function isBlockedIp(ip: string): boolean {
  const cleaned = ip.trim().replace(/^\[|\]$/g, "");
  const version = net.isIP(cleaned);
  if (version === 4) return isBlockedIpv4(cleaned);
  if (version === 6) return isBlockedIpv6(cleaned);
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

/**
 * Validates that a URL is HTTP(S), has no private/localhost hostname,
 * and resolves via DNS only to public IP addresses.
 */
export async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError("Invalid URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfBlockedError(
      `Blocked protocol: ${parsed.protocol}. Only HTTP(S) is allowed.`
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError("Credentials in URL are not allowed");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    throw new SsrfBlockedError("Empty hostname");
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new SsrfBlockedError(`Blocked internal hostname: ${hostname}`);
  }

  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new SsrfBlockedError(`Blocked private/reserved IP: ${hostname}`);
    }
    return parsed;
  }

  const records = await dns
    .lookup(hostname, { all: true })
    .catch(() => [] as Array<{ address: string; family: number }>);

  if (records.length === 0) {
    throw new SsrfBlockedError(`Could not resolve hostname: ${hostname}`);
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new SsrfBlockedError(
        `Hostname ${hostname} resolved to blocked IP ${record.address}`
      );
    }
  }

  return parsed;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
}

export interface SafeFetchResult {
  url: string;
  status: number;
  headers: Headers;
  bodyText: string;
}

/**
 * Performs a server-side HTTP(S) GET request guarded against SSRF:
 * - Validates initial URL and every redirect hop against private/reserved IPs
 * - Enforces 5s timeout via AbortController
 * - Enforces 2 MB maximum response body size
 */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? SSRF_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? SSRF_MAX_BODY_BYTES;
  const maxRedirects = options.maxRedirects ?? 4;

  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validated = await validateExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(validated.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "KotoTravelBot/1.0 (+https://koto.app; editorial-itinerary-planner)",
          Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
          ...options.headers,
        },
      });

      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get("location")
      ) {
        const location = response.headers.get("location")!;
        currentUrl = new URL(location, validated.toString()).toString();
        continue;
      }

      const contentLengthHeader = response.headers.get("content-length");
      if (contentLengthHeader) {
        const declared = Number(contentLengthHeader);
        if (Number.isFinite(declared) && declared > maxBytes) {
          throw new ResponseTooLargeError();
        }
      }

      if (!response.body) {
        return {
          url: validated.toString(),
          status: response.status,
          headers: response.headers,
          bodyText: "",
        };
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            throw new ResponseTooLargeError();
          }
          chunks.push(value);
        }
      }

      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }

      const bodyText = new TextDecoder("utf-8", { fatal: false }).decode(
        combined
      );

      return {
        url: validated.toString(),
        status: response.status,
        headers: response.headers,
        bodyText,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new SsrfBlockedError("Too many redirects");
}
