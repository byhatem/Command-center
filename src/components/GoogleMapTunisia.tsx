"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Navigation,
  ExternalLink,
  Layers,
  Crosshair,
  Maximize2,
  X,
} from "lucide-react";

export interface GoogleMapPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  badge?: string;
  valueLabel?: string;
  color: string;
  radius?: number;
  orderNumber?: number;
  addressQuery?: string;
}

type LayerMode = "roadmap" | "hybrid" | "satellite" | "embed";

const GOOGLE_TILES: Record<Exclude<LayerMode, "embed">, { url: string; label: string }> = {
  roadmap: {
    url: "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=fr",
    label: "Plan",
  },
  hybrid: {
    url: "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=fr",
    label: "Hybride",
  },
  satellite: {
    url: "https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}&hl=fr",
    label: "Satellite",
  },
};

const QUICK_REGIONS = [
  { label: "Tunisie", lat: 34.4, lng: 9.6, zoom: 7 },
  { label: "Grand Tunis", lat: 36.819, lng: 10.1658, zoom: 12 },
  { label: "Sousse", lat: 35.8256, lng: 10.6084, zoom: 12 },
  { label: "Sfax", lat: 34.7406, lng: 10.7603, zoom: 12 },
];

export default function GoogleMapTunisia({
  pins,
  focusedId,
  onSelectPin,
  onClearFocus,
  onOpenDetail,
  numberedRoute = false,
  heightClass = "h-[420px] sm:h-[520px] lg:h-[600px]",
  legend,
  extraActions,
}: {
  pins: GoogleMapPin[];
  focusedId?: string | null;
  onSelectPin?: (pin: GoogleMapPin) => void;
  onClearFocus?: () => void;
  onOpenDetail?: (id: string) => void;
  numberedRoute?: boolean;
  heightClass?: string;
  legend?: Array<{ label: string; color: string }>;
  extraActions?: (pin: GoogleMapPin) => React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tileLayerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersGroupRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletRef = useRef<any>(null);

  const [layerMode, setLayerMode] = useState<LayerMode>("roadmap");
  const [internalFocusedId, setInternalFocusedId] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const validPins = useMemo(
    () =>
      pins.filter(
        (p) =>
          typeof p.lat === "number" &&
          typeof p.lng === "number" &&
          !Number.isNaN(p.lat) &&
          !Number.isNaN(p.lng) &&
          Math.abs(p.lat) > 0.1 &&
          Math.abs(p.lng) > 0.1
      ),
    [pins]
  );

  const activeFocusedId = focusedId !== undefined ? focusedId : internalFocusedId;
  const focusedPin = useMemo(
    () => validPins.find((p) => p.id === activeFocusedId) || null,
    [validPins, activeFocusedId]
  );

  // Initialize Leaflet map with Google Maps tiles
  useEffect(() => {
    if (layerMode === "embed") return;
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [35.65, 9.95],
        zoom: 7,
        zoomControl: true,
        preferCanvas: true,
      });

      const tile = L.tileLayer(GOOGLE_TILES.roadmap.url, {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 20,
        attribution: "&copy; Google Maps",
      }).addTo(map);

      let fallbackApplied = false;
      tile.on("tileerror", () => {
        if (fallbackApplied || !mapRef.current) return;
        fallbackApplied = true;
        if (tileLayerRef.current) mapRef.current.removeLayer(tileLayerRef.current);
        tileLayerRef.current = L.tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            subdomains: ["a", "b", "c", "d"],
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap &copy; CARTO",
          }
        ).addTo(mapRef.current);
      });

      const group = L.layerGroup().addTo(map);

      mapRef.current = map;
      tileLayerRef.current = tile;
      markersGroupRef.current = group;
      setMapReady(true);
      setTimeout(() => map.invalidateSize(), 120);
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        markersGroupRef.current = null;
        setMapReady(false);
      }
    };
  }, [layerMode === "embed"]);

  // Switch Google Maps tile layer (Roadmap / Hybrid / Satellite)
  useEffect(() => {
    if (layerMode === "embed" || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(GOOGLE_TILES[layerMode].url, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "&copy; Google Maps",
    }).addTo(mapRef.current);
  }, [layerMode, mapReady]);

  // Render pins & route polyline
  useEffect(() => {
    if (layerMode === "embed" || !mapReady || !mapRef.current || !markersGroupRef.current || !leafletRef.current) {
      return;
    }
    const L = leafletRef.current;
    const group = markersGroupRef.current;
    group.clearLayers();

    if (numberedRoute && validPins.length >= 2) {
      L.polyline(
        validPins.map((p) => [p.lat, p.lng]),
        {
          color: "#6161FF",
          weight: 3.5,
          opacity: 0.8,
          dashArray: "8, 8",
        }
      ).addTo(group);
      if (!activeFocusedId) {
        const bounds = L.latLngBounds(validPins.map((p) => [p.lat, p.lng]));
        mapRef.current.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
      }
    } else if (numberedRoute && validPins.length === 1 && !activeFocusedId) {
      mapRef.current.setView([validPins[0].lat, validPins[0].lng], 13);
    }

    validPins.forEach((pin, idx) => {
      const isFocused = pin.id === activeFocusedId;

      if (numberedRoute) {
        const num = pin.orderNumber ?? idx + 1;
        const icon = L.divIcon({
          className: "edugo-gmap-pin",
          html: `<div style="width:${isFocused ? 34 : 28}px;height:${isFocused ? 34 : 28}px;border-radius:9999px;background:${pin.color};color:#fff;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${isFocused ? 13 : 11}px;font-family:system-ui,sans-serif;cursor:pointer;">${num}</div>`,
          iconSize: [isFocused ? 34 : 28, isFocused ? 34 : 28],
          iconAnchor: [isFocused ? 17 : 14, isFocused ? 17 : 14],
        });
        const marker = L.marker([pin.lat, pin.lng], { icon, zIndexOffset: isFocused ? 1000 : 100 });
        marker.bindTooltip(
          `<div style="font-weight:700;font-size:12px;">#${num} · ${pin.title}</div>${
            pin.subtitle ? `<div style="font-size:11px;opacity:0.85;">${pin.subtitle}</div>` : ""
          }`,
          { direction: "top", offset: [0, -14] }
        );
        marker.on("click", () => {
          setInternalFocusedId(pin.id);
          onSelectPin?.(pin);
        });
        marker.addTo(group);
      } else {
        const marker = L.circleMarker([pin.lat, pin.lng], {
          radius: isFocused ? 10 : pin.radius ?? 6.5,
          fillColor: pin.color,
          color: isFocused ? "#111827" : "#ffffff",
          weight: isFocused ? 3 : 1.75,
          opacity: 1,
          fillOpacity: isFocused ? 1 : 0.9,
        });
        marker.bindTooltip(
          `<div style="font-weight:700;font-size:12px;">${pin.title}</div>${
            pin.subtitle ? `<div style="font-size:11px;opacity:0.85;">${pin.subtitle}</div>` : ""
          }`,
          { direction: "top", offset: [0, -8] }
        );
        marker.on("click", () => {
          setInternalFocusedId(pin.id);
          onSelectPin?.(pin);
        });
        marker.on("dblclick", () => {
          onOpenDetail?.(pin.id);
        });
        marker.addTo(group);
      }
    });
  }, [validPins, activeFocusedId, numberedRoute, layerMode, mapReady, onSelectPin, onOpenDetail]);

  // Smooth flyTo when focusedPin changes
  useEffect(() => {
    if (layerMode === "embed" || !mapReady || !mapRef.current || !focusedPin) return;
    const currentZoom = mapRef.current.getZoom();
    mapRef.current.flyTo([focusedPin.lat, focusedPin.lng], Math.max(currentZoom, 13), {
      duration: 0.6,
    });
  }, [focusedPin, layerMode, mapReady]);

  function fitAllPins() {
    if (!mapRef.current || !leafletRef.current || validPins.length === 0) return;
    const L = leafletRef.current;
    const bounds = L.latLngBounds(validPins.map((p) => [p.lat, p.lng]));
    mapRef.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }

  function jumpRegion(lat: number, lng: number, zoom: number) {
    if (layerMode === "embed") {
      setLayerMode("roadmap");
      setTimeout(() => mapRef.current?.setView([lat, lng], zoom), 150);
      return;
    }
    mapRef.current?.flyTo([lat, lng], zoom, { duration: 0.65 });
  }

  // Official Google Maps Embed URL (zero API key required!)
  const embedSrc = useMemo(() => {
    if (focusedPin) {
      const q = focusedPin.addressQuery || `${focusedPin.lat},${focusedPin.lng}`;
      return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&ll=${focusedPin.lat},${focusedPin.lng}&z=15&hl=fr&output=embed`;
    }
    if (validPins.length === 1) {
      const p = validPins[0];
      return `https://maps.google.com/maps?q=${p.lat},${p.lng}&z=14&hl=fr&output=embed`;
    }
    return `https://maps.google.com/maps?q=Tunisie&ll=35.65,9.95&z=7&hl=fr&output=embed`;
  }, [focusedPin, validPins]);

  // Multi-stop Google Maps Directions URL for Agenda tours
  const multiStopRouteUrl = useMemo(() => {
    if (!numberedRoute || validPins.length < 2) return null;
    const stops = validPins.slice(0, 10).map((p) => `${p.lat},${p.lng}`);
    return `https://www.google.com/maps/dir/${stops.join("/")}`;
  }, [numberedRoute, validPins]);

  return (
    <div className="flex flex-col space-y-2.5 w-full">
      {/* Top Google Maps Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Layer Mode Switcher */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F]">
          <span className="px-2 text-[11px] font-extrabold text-[#4B5563] dark:text-[#A1A6B8] inline-flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#6161FF]" /> Google Maps :
          </span>
          {(["roadmap", "hybrid", "satellite"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayerMode(mode)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                layerMode === mode
                  ? "bg-[#6161FF] text-white shadow-sm"
                  : "text-[#323338] dark:text-[#D1D5DB] hover:bg-white dark:hover:bg-white/10"
              }`}
            >
              {GOOGLE_TILES[mode].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLayerMode("embed")}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 ${
              layerMode === "embed"
                ? "bg-[#00C875] text-white shadow-sm"
                : "text-[#323338] dark:text-[#D1D5DB] hover:bg-white dark:hover:bg-white/10"
            }`}
            title="Vue Google Maps officielle centrée sur l'établissement sélectionné"
          >
            <Maximize2 className="w-3 h-3" /> Embed Officiel
          </button>
        </div>

        {/* Quick Regions + Fit Bounds / Tour Directions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!numberedRoute &&
            QUICK_REGIONS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => jumpRegion(r.lat, r.lng, r.zoom)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] text-[#323338] dark:text-[#E5E7EB] hover:border-[#6161FF] hover:text-[#6161FF] transition"
              >
                {r.label}
              </button>
            ))}

          {layerMode !== "embed" && validPins.length > 0 && (
            <button
              type="button"
              onClick={fitAllPins}
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#4B4BE8] dark:text-[#A5A6FF] inline-flex items-center gap-1 hover:bg-[#6161FF] hover:text-white transition"
              title="Ajuster le zoom sur tous les marqueurs affichés"
            >
              <Crosshair className="w-3.5 h-3.5" /> Tout cadrer
            </button>
          )}

          {multiStopRouteUrl && (
            <a
              href={multiStopRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#00C875] hover:bg-[#00A862] text-white inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <Navigation className="w-3.5 h-3.5" /> Itinéraire Google Maps ({validPins.length} étapes)
            </a>
          )}
        </div>
      </div>

      {/* Main Map Canvas */}
      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E6E9EF] dark:border-[#23252F] bg-[#ECEFF8] dark:bg-[#0D0E12] shadow-sm`}
      >
        {layerMode === "embed" ? (
          <iframe
            title="Carte Google Maps EDUGO"
            src={embedSrc}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ) : (
          <div ref={containerRef} className="w-full h-full z-0" />
        )}

        {/* Top-Right Pins Counter Pill */}
        <div className="pointer-events-none absolute top-3 right-3 z-[400] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#111217]/95 backdrop-blur border border-[#E6E9EF] dark:border-[#23252F] shadow-md text-xs font-extrabold text-[#111827] dark:text-white flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#E2445C]" />
          <span>{validPins.length} repère(s) Google Maps</span>
        </div>

        {/* Floating Bottom Card for Focused Pin */}
        {focusedPin && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md z-[400] p-3.5 rounded-2xl bg-white/98 dark:bg-[#111217]/98 backdrop-blur border border-[#E6E9EF] dark:border-[#23252F] shadow-2xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <span
                    style={{ backgroundColor: focusedPin.color }}
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                  />
                  {focusedPin.badge && (
                    <span className="px-2 py-0.5 rounded-md bg-[#ECEFF8] dark:bg-[#1F212B] text-[11px] font-extrabold text-[#323338] dark:text-[#E5E7EB]">
                      {focusedPin.badge}
                    </span>
                  )}
                  {focusedPin.valueLabel && (
                    <span className="font-mono text-xs font-extrabold text-[#008A50] dark:text-[#00E085]">
                      {focusedPin.valueLabel}
                    </span>
                  )}
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base text-[#111827] dark:text-white leading-snug">
                  {focusedPin.title}
                </div>
                {focusedPin.subtitle && (
                  <div className="text-xs font-medium text-[#4B5563] dark:text-[#A1A6B8] mt-0.5">
                    {focusedPin.subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setInternalFocusedId(null);
                  onClearFocus?.();
                }}
                className="p-1 rounded-lg text-[#676879] hover:bg-[#F6F7FB] dark:hover:bg-white/10 shrink-0"
                title="Fermer l'aperçu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6E9EF] dark:border-[#23252F]">
              {onOpenDetail && (
                <button
                  type="button"
                  onClick={() => onOpenDetail(focusedPin.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-extrabold transition"
                >
                  Ouvrir la fiche →
                </button>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${focusedPin.lat},${focusedPin.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#00C875]/15 hover:bg-[#00C875] text-[#00854D] dark:text-[#00E085] hover:text-white text-xs font-extrabold inline-flex items-center gap-1 transition"
              >
                <Navigation className="w-3.5 h-3.5" /> Itinéraire
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  focusedPin.addressQuery || `${focusedPin.title}, Tunisie`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#2B2E3B] text-[#323338] dark:text-[#E5E7EB] hover:border-[#6161FF] text-xs font-bold inline-flex items-center gap-1 transition"
                title="Voir sur Google Maps (avis, photos, Street View)"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Maps
              </a>
              {extraActions && extraActions(focusedPin)}
            </div>
          </div>
        )}
      </div>

      {/* Optional Legend Row */}
      {legend && legend.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-bold text-[#4B5563] dark:text-[#A1A6B8]">
          <div className="flex flex-wrap items-center gap-4">
            {legend.map((l) => (
              <span key={l.label} className="inline-flex items-center gap-1.5">
                <span style={{ backgroundColor: l.color }} className="w-3 h-3 rounded-full border border-white shadow-sm" />
                {l.label}
              </span>
            ))}
          </div>
          <span className="text-[11px] font-medium text-[#676879] dark:text-[#9CA3AF]">
            Cliquez sur un marqueur ou une école pour zoomer · Double-clic pour ouvrir la fiche
          </span>
        </div>
      )}
    </div>
  );
}
