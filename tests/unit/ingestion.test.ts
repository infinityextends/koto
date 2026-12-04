import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildGoogleMapsDirectionsUrl,
  buildRouteCacheKey,
  estimateFallbackTransit,
} from "@/lib/domain/geoUtils";
import {
  isBlockedIp,
  SsrfBlockedError,
  validateExternalUrl,
} from "@/lib/ingestion/ssrfGuard";
import { GoogleMapsUrlStrategy } from "@/lib/ingestion/strategies/googleMapsStrategy";
import { RawTextStrategy } from "@/lib/ingestion/strategies/rawTextStrategy";
import { SocialMediaStrategy } from "@/lib/ingestion/strategies/socialMediaStrategy";
import { TRANSIT_MODES } from "@/types/domain";

describe("ssrfGuard", () => {
  it("blocks private, loopback, link-local, metadata, and IPv6 ULA ranges", () => {
    expect(isBlockedIp("127.0.0.1")).toBe(true);
    expect(isBlockedIp("10.0.0.1")).toBe(true);
    expect(isBlockedIp("172.16.0.5")).toBe(true);
    expect(isBlockedIp("192.168.1.10")).toBe(true);
    expect(isBlockedIp("169.254.169.254")).toBe(true);
    expect(isBlockedIp("::1")).toBe(true);
    expect(isBlockedIp("fc00::1")).toBe(true);
    expect(isBlockedIp("fd12:3456::1")).toBe(true);
    expect(isBlockedIp("fe80::1")).toBe(true);
    expect(isBlockedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isBlockedIp("8.8.8.8")).toBe(false);
  });

  it("rejects non-HTTP(S) schemes and localhost URLs", async () => {
    await expect(validateExternalUrl("file:///etc/passwd")).rejects.toThrow(
      SsrfBlockedError
    );
    await expect(
      validateExternalUrl("http://localhost:3000/api/secret")
    ).rejects.toThrow(SsrfBlockedError);
    await expect(
      validateExternalUrl("http://169.254.169.254/latest/meta-data/")
    ).rejects.toThrow(SsrfBlockedError);
  });
});

describe("ingestion strategies", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses Google Maps coordinates and place title", async () => {
    const strategy = new GoogleMapsUrlStrategy();
    const urlStr =
      "https://www.google.com/maps/place/Koffee+Mameya/@35.6673,139.7099,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.667312!4d139.709945";
    const parsed = new URL(urlStr);

    expect(strategy.canHandle(urlStr, parsed)).toBe(true);
    const result = await strategy.execute(urlStr, parsed);
    expect(result.handled).toBe(true);
    expect(result.response?.status).toBe("success");
    expect(result.response?.drafts[0]).toMatchObject({
      title: "Koffee Mameya",
      category: "cafe",
      lat: 35.667312,
      lng: 139.709945,
    });
  });

  it("returns 200-friendly partial draft when Instagram blocks scraping", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Login required", { status: 403 })
    );

    const strategy = new SocialMediaStrategy();
    const reelUrl = "https://www.instagram.com/reel/C9xYzAbCdEf/";
    const parsed = new URL(reelUrl);

    const result = await strategy.execute(reelUrl, parsed);
    expect(result.handled).toBe(true);
    expect(result.response).toMatchObject({
      status: "partial",
      needsManualCaption: true,
      preservedUrl: reelUrl,
      platform: "instagram",
      drafts: [],
    });
  });

  it("preserves social URL when manualCaption is provided", async () => {
    const strategy = new SocialMediaStrategy();
    const reelUrl = "https://www.instagram.com/reel/C9xYzAbCdEf/";
    const result = await strategy.execute(
      reelUrl,
      new URL(reelUrl),
      "AFURI Harajuku — best yuzu shio ramen in Tokyo"
    );

    expect(result.handled).toBe(true);
    expect(result.response?.status).toBe("success");
    expect(result.response?.drafts[0]?.source_links[0]?.url).toBe(reelUrl);
    expect(result.response?.drafts[0]?.category).toBe("food");
  });

  it("parses multi-line raw text recommendations into categorized drafts", async () => {
    const strategy = new RawTextStrategy();
    const input = [
      "- Meiji Jingu Shrine — peaceful morning walk",
      "- Koffee Mameya: pour-over coffee bar",
      "3. Shibuya Sky",
    ].join("\n");

    const result = await strategy.execute(input);
    expect(result.handled).toBe(true);
    expect(result.response?.drafts).toHaveLength(3);
    expect(result.response?.drafts[0]).toMatchObject({
      title: "Meiji Jingu Shrine",
      category: "sightseeing",
    });
    expect(result.response?.drafts[1]).toMatchObject({
      title: "Koffee Mameya",
      category: "cafe",
    });
  });
});

describe("geoUtils", () => {
  it("estimates fallback transit across all 12 modes and builds cache keys & Google Maps links", () => {
    for (const mode of TRANSIT_MODES) {
      const est = estimateFallbackTransit(35.6764, 139.6993, 35.6584, 139.7022, mode);
      expect(est.distance_m).toBeGreaterThan(2000);
      expect(est.duration_min).toBeGreaterThanOrEqual(1);
      expect(est.is_estimated_fallback).toBe(true);
      expect(est.route_geojson?.type).toBe("LineString");
    }

    const key = buildRouteCacheKey(35.6764123, 139.6993456, 35.6584, 139.7022, "walk");
    expect(key).toBe("walk:35.6764,139.6993->35.6584,139.7022");

    const mapsUrl = buildGoogleMapsDirectionsUrl({
      fromLat: 35.6764,
      fromLng: 139.6993,
      toLat: 35.6584,
      toLng: 139.7022,
      mode: "train",
    });
    expect(mapsUrl).toContain("https://www.google.com/maps/dir/?api=1");
    expect(mapsUrl).toContain("travelmode=transit");
  });
});
