"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Maximize2, MapPin } from "lucide-react";
import type { ItineraryMapProps } from "@/types/contracts";

const OPENFREEMAP_POSITRON = "https://tiles.openfreemap.org/styles/positron";
const ROUTE_SOURCE_ID = "koto-day-route";
const ROUTE_CASING_LAYER_ID = "koto-day-route-casing";
const ROUTE_LAYER_ID = "koto-day-route-line";

export function ItineraryMap({
  dayItems,
  transitSegments,
  vaultBlocks = [],
  hoveredBlockId = null,
  selectedBlockId = null,
  onSelectBlock,
  onHoverBlock,
  className = "",
}: ItineraryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const markerElementsRef = useRef<
    Map<string, { el: HTMLButtonElement; kind: "day" | "vault" }>
  >(new Map());
  const [mapReady, setMapReady] = useState(false);

  const dayGeoItems = useMemo(
    () =>
      dayItems
        .map((item, idx) => ({ item, stopNumber: idx + 1 }))
        .filter(
          ({ item }) =>
            item.block.lat !== null &&
            item.block.lng !== null &&
            Number.isFinite(item.block.lat) &&
            Number.isFinite(item.block.lng)
        ),
    [dayItems]
  );

  const dayBlockIds = useMemo(
    () => new Set(dayItems.map((it) => it.block_id)),
    [dayItems]
  );

  const vaultGeoBlocks = useMemo(
    () =>
      vaultBlocks.filter(
        (b) =>
          !dayBlockIds.has(b.id) &&
          b.lat !== null &&
          b.lng !== null &&
          Number.isFinite(b.lat) &&
          Number.isFinite(b.lng)
      ),
    [vaultBlocks, dayBlockIds]
  );

  // Build GeoJSON FeatureCollection for day route polylines
  const routeGeoJson = useMemo(() => {
    const segMap = new Map(
      transitSegments.map((s) => [`${s.from_item_id}::${s.to_item_id}`, s])
    );

    const features: Array<{
      type: "Feature";
      geometry: { type: "LineString"; coordinates: [number, number][] };
      properties: Record<string, string>;
    }> = [];

    for (let i = 0; i < dayItems.length - 1; i++) {
      const a = dayItems[i];
      const b = dayItems[i + 1];
      const seg = segMap.get(`${a.id}::${b.id}`);
      if (seg?.route_geojson?.coordinates?.length) {
        features.push({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: seg.route_geojson.coordinates,
          },
          properties: { mode: seg.mode },
        });
      } else if (
        a.block.lat !== null &&
        a.block.lng !== null &&
        b.block.lat !== null &&
        b.block.lng !== null
      ) {
        features.push({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: [
              [a.block.lng, a.block.lat],
              [b.block.lng, b.block.lat],
            ],
          },
          properties: { mode: seg?.mode ?? "walk" },
        });
      }
    }

    return {
      type: "FeatureCollection" as const,
      features,
    };
  }, [dayItems, transitSegments]);

  const fitBoundsToDay = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const coords: [number, number][] = dayGeoItems.map(({ item }) => [
      item.block.lng as number,
      item.block.lat as number,
    ]);

    if (coords.length === 0) {
      for (const vb of vaultGeoBlocks) {
        coords.push([vb.lng as number, vb.lat as number]);
      }
    }

    if (coords.length === 0) return;

    if (coords.length === 1) {
      map.flyTo({ center: coords[0], zoom: 14, duration: 600 });
      return;
    }

    const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
    for (const c of coords.slice(1)) {
      bounds.extend(c);
    }
    map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 600 });
  }, [dayGeoItems, vaultGeoBlocks]);

  // Initialize MapLibre instance
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OPENFREEMAP_POSITRON,
      center: [139.7016, 35.6595],
      zoom: 12,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right"
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-left"
    );

    map.on("load", () => {
      if (!map.getSource(ROUTE_SOURCE_ID)) {
        map.addSource(ROUTE_SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
      }
      if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
        map.addLayer({
          id: ROUTE_CASING_LAYER_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#FFFFFF",
            "line-width": ["interpolate", ["linear"], ["zoom"], 6, 4.5, 12, 6, 16, 8],
            "line-opacity": 0.92,
          },
        });
      }
      if (!map.getLayer(ROUTE_LAYER_ID)) {
        map.addLayer({
          id: ROUTE_LAYER_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#C96442",
            "line-width": ["interpolate", ["linear"], ["zoom"], 6, 2.5, 12, 3.5, 16, 5],
            "line-opacity": 0.92,
          },
        });
      }
      setMapReady(true);
    });

    mapRef.current = map;
    const markerEls = markerElementsRef.current;

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      markerEls.clear();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Update route polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource(ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      source.setData(routeGeoJson);
    }
  }, [mapReady, routeGeoJson]);

  // Rebuild markers only when geo items change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    markerElementsRef.current.clear();

    // Muted vault pins (rendered underneath)
    // Root marker element MUST NOT have transition-transform/scale so MapLibre translate3d stays locked on zoom
    for (const block of vaultGeoBlocks) {
      const root = document.createElement("button");
      root.type = "button";
      root.title = `${block.title} (Vault)`;
      root.setAttribute("aria-label", `${block.title} in Place Vault`);
      root.className = "flex items-center justify-center p-1 cursor-pointer focus:outline-none";

      const dot = document.createElement("span");
      dot.className =
        "block rounded-full border transition-transform h-3 w-3 border-[#FFFFFF] bg-[#8C887E]/85 hover:scale-125";
      root.appendChild(dot);

      root.addEventListener("mouseenter", () => onHoverBlock?.(block.id));
      root.addEventListener("mouseleave", () => onHoverBlock?.(null));
      root.addEventListener("click", () => onSelectBlock?.(block.id));

      const marker = new maplibregl.Marker({ element: root, anchor: "center" })
        .setLngLat([block.lng as number, block.lat as number])
        .addTo(map);
      markersRef.current.push(marker);
      markerElementsRef.current.set(block.id, { el: dot as unknown as HTMLButtonElement, kind: "vault" });
    }

    // Numbered terracotta day pins
    for (const { item, stopNumber } of dayGeoItems) {
      const block = item.block;
      const root = document.createElement("button");
      root.type = "button";
      root.title = `${stopNumber}. ${block.title}`;
      root.setAttribute("aria-label", `Stop ${stopNumber}: ${block.title}`);
      root.className = "flex items-center justify-center cursor-pointer z-10 focus:outline-none";

      const pin = document.createElement("span");
      pin.textContent = String(stopNumber);
      pin.style.fontFamily = "var(--font-jetbrains-mono), monospace";
      pin.className =
        "flex items-center justify-center rounded-full border-2 border-[#FFFFFF] text-[11px] font-semibold shadow-md transition-transform h-7 w-7 bg-[#C96442] text-[#FFFFFF] hover:scale-110";
      root.appendChild(pin);

      root.addEventListener("mouseenter", () => onHoverBlock?.(block.id));
      root.addEventListener("mouseleave", () => onHoverBlock?.(null));
      root.addEventListener("click", () => onSelectBlock?.(block.id));

      const marker = new maplibregl.Marker({ element: root, anchor: "center" })
        .setLngLat([block.lng as number, block.lat as number])
        .addTo(map);
      markersRef.current.push(marker);
      markerElementsRef.current.set(block.id, { el: pin as unknown as HTMLButtonElement, kind: "day" });
    }
  }, [dayGeoItems, vaultGeoBlocks, onHoverBlock, onSelectBlock]);

  // Update active marker styling in-place without recreating DOM nodes
  useEffect(() => {
    for (const [blockId, entry] of markerElementsRef.current.entries()) {
      const isActive =
        hoveredBlockId === blockId || selectedBlockId === blockId;
      if (entry.kind === "vault") {
        entry.el.className = `block rounded-full border transition-transform ${
          isActive
            ? "h-4 w-4 scale-125 border-[#C96442] bg-[#F9EAE4] z-20"
            : "h-3 w-3 border-[#FFFFFF] bg-[#8C887E]/85 hover:scale-125"
        }`;
      } else {
        entry.el.className = `flex items-center justify-center rounded-full border-2 border-[#FFFFFF] text-[11px] font-semibold shadow-md transition-transform ${
          isActive
            ? "h-8 w-8 scale-110 bg-[#B55434] text-[#FFFFFF] ring-4 ring-[#C96442]/30 z-20"
            : "h-7 w-7 bg-[#C96442] text-[#FFFFFF] hover:scale-110 z-10"
        }`;
      }
    }
  }, [hoveredBlockId, selectedBlockId, dayGeoItems, vaultGeoBlocks]);

  // Fit bounds when day stops change
  useEffect(() => {
    if (!mapReady) return;
    fitBoundsToDay();
  }, [mapReady, fitBoundsToDay]);

  // Fly to selected block when triggered from timeline card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedBlockId) return;
    const match =
      dayGeoItems.find(({ item }) => item.block.id === selectedBlockId)?.item
        .block ?? vaultGeoBlocks.find((b) => b.id === selectedBlockId);
    if (match && match.lat !== null && match.lng !== null) {
      map.flyTo({
        center: [match.lng, match.lat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 500,
      });
    }
  }, [selectedBlockId, mapReady, dayGeoItems, vaultGeoBlocks]);

  return (
    <div
      className={`relative h-full min-h-[360px] w-full overflow-hidden rounded-2xl border border-[#E8E4DA] bg-[#F7F5EF] ${className}`}
    >
      <div
        ref={containerRef}
        className="h-full w-full touch-none"
        style={{ filter: "sepia(8%) saturate(92%)" }}
      />

      {/* Top Controls */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FAF9F5]/95 px-2.5 py-1 text-[11px] font-medium text-[#5C5952] shadow-sm backdrop-blur-sm">
          <MapPin className="h-3 w-3 text-[#C96442]" strokeWidth={1.5} />
          <span className="font-tabular">
            {dayGeoItems.length} pinned
            {vaultGeoBlocks.length > 0
              ? ` · ${vaultGeoBlocks.length} vault`
              : ""}
          </span>
        </div>

        <button
          type="button"
          onClick={fitBoundsToDay}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#DDD8CC] bg-[#FAF9F5]/95 px-2.5 py-1 text-[11px] font-medium text-[#1F1E1C] shadow-sm backdrop-blur-sm transition-colors hover:bg-[#FFFFFF] hover:text-[#C96442]"
        >
          <Maximize2 className="h-3 w-3" strokeWidth={1.5} />
          Fit to Day
        </button>
      </div>
    </div>
  );
}
