"use client";

import { useEffect, useMemo, useRef } from "react";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";

type PlaceType =
  | "castle"
  | "museum"
  | "restaurant"
  | "viewpoint"
  | "park"
  | "tour"
  | "hotel"
  | "transport"
  | "other";

type Attraction = {
  id: string;
  title: string;
  location?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  place_type?: PlaceType | null;
};

type ItineraryMapItem = {
  id: string;
  title: string;
  lat: number;
  lng: number;
  order: number;
  day: number;
  period: "morning" | "afternoon" | "night";
};

type Props = {
  destination?: string | null;
  attractions?: Attraction[];
  itineraryItems?: ItineraryMapItem[];
};

const containerStyle = {
  width: "100%",
  height: "100%",
};

const defaultCenter = {
  lat: 20,
  lng: 0,
};

const DESTINATION_COORDS: Record<
  string,
  { lat: number; lng: number; zoom: number }
> = {
  escocia: { lat: 56.4907, lng: -4.2026, zoom: 6 },
  scotland: { lat: 56.4907, lng: -4.2026, zoom: 6 },
  edimburgo: { lat: 55.9533, lng: -3.1883, zoom: 11 },
  edinburgh: { lat: 55.9533, lng: -3.1883, zoom: 11 },
  glasgow: { lat: 55.8642, lng: -4.2518, zoom: 11 },
  highlands: { lat: 57.12, lng: -4.71, zoom: 7 },
  "isla de skye": { lat: 57.2736, lng: -6.2155, zoom: 9 },
  "isle of skye": { lat: 57.2736, lng: -6.2155, zoom: 9 },

  "nueva york": { lat: 40.7128, lng: -74.006, zoom: 11 },
  "new york": { lat: 40.7128, lng: -74.006, zoom: 11 },
  londres: { lat: 51.5072, lng: -0.1276, zoom: 11 },
  london: { lat: 51.5072, lng: -0.1276, zoom: 11 },
  paris: { lat: 48.8566, lng: 2.3522, zoom: 11 },
  parís: { lat: 48.8566, lng: 2.3522, zoom: 11 },
  roma: { lat: 41.9028, lng: 12.4964, zoom: 11 },
  rome: { lat: 41.9028, lng: 12.4964, zoom: 11 },
  tokio: { lat: 35.6762, lng: 139.6503, zoom: 11 },
  tokyo: { lat: 35.6762, lng: 139.6503, zoom: 11 },

  japon: { lat: 36.2048, lng: 138.2529, zoom: 5 },
  japan: { lat: 36.2048, lng: 138.2529, zoom: 5 },
  italia: { lat: 41.8719, lng: 12.5674, zoom: 6 },
  italy: { lat: 41.8719, lng: 12.5674, zoom: 6 },
  francia: { lat: 46.2276, lng: 2.2137, zoom: 6 },
  france: { lat: 46.2276, lng: 2.2137, zoom: 6 },
  españa: { lat: 40.4637, lng: -3.7492, zoom: 6 },
  espana: { lat: 40.4637, lng: -3.7492, zoom: 6 },
  spain: { lat: 40.4637, lng: -3.7492, zoom: 6 },
  mexico: { lat: 23.6345, lng: -102.5528, zoom: 5 },
  méxico: { lat: 23.6345, lng: -102.5528, zoom: 5 },
};

function normalizeKey(value?: string | null) {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function getDestinationCenter(destination?: string | null) {
  const key = normalizeKey(destination);

  if (DESTINATION_COORDS[key]) return DESTINATION_COORDS[key];

  const partialMatch = Object.entries(DESTINATION_COORDS).find(([name]) =>
    key.includes(name)
  );

  if (partialMatch) return partialMatch[1];

  return {
    ...defaultCenter,
    zoom: 2,
  };
}

function getPlaceTypeIcon(type?: PlaceType | null) {
  const icons: Record<PlaceType, string> = {
    castle: "🏰",
    museum: "🏛️",
    restaurant: "🍽️",
    viewpoint: "🌄",
    park: "🌳",
    tour: "🎟️",
    hotel: "🏨",
    transport: "🚆",
    other: "📍",
  };

  return icons[type || "other"];
}

function getCircleIcon(color: string) {
  if (typeof google === "undefined") return undefined;

  return {
    path: google.maps.SymbolPath.CIRCLE,
    fillColor: color,
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 2,
    scale: 10,
  };
}

export default function TripMap({
  destination,
  attractions = [],
  itineraryItems = [],
}: Props) {
  const mapRef = useRef<google.maps.Map | null>(null);

  const { isLoaded } = useJsApiLoader({
    id: "trekia-google-map",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
  });

  const destinationCenter = useMemo(
    () => getDestinationCenter(destination),
    [destination]
  );

  const attractionMarkers = useMemo(() => {
    return attractions
      .filter(
        (attr) =>
          typeof attr.lat === "number" && typeof attr.lng === "number"
      )
      .map((attr) => ({
        id: attr.id,
        title: attr.title,
        type: attr.place_type || "other",
        position: {
          lat: attr.lat as number,
          lng: attr.lng as number,
        },
      }));
  }, [attractions]);

  function centerOnDestination() {
    if (!mapRef.current) return;

    mapRef.current.panTo({
      lat: destinationCenter.lat,
      lng: destinationCenter.lng,
    });

    mapRef.current.setZoom(destinationCenter.zoom);
  }

  function fitAllPins() {
    if (!mapRef.current || typeof google === "undefined") return;

    const bounds = new google.maps.LatLngBounds();

    bounds.extend({
      lat: destinationCenter.lat,
      lng: destinationCenter.lng,
    });

    attractionMarkers.forEach((marker) => bounds.extend(marker.position));

    itineraryItems.forEach((item) => {
      bounds.extend({
        lat: item.lat,
        lng: item.lng,
      });
    });

    mapRef.current.fitBounds(bounds);
  }

  useEffect(() => {
    if (!mapRef.current) return;
    centerOnDestination();
  }, [destinationCenter]);

  return (
    <div className="relative w-full h-full">
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <button
          onClick={centerOnDestination}
          className="bg-[#171717] text-white px-3 py-2 rounded-xl border border-white/10 text-sm font-bold hover:bg-[#2A2A2A] transition"
        >
          🎯 Centrar destino
        </button>

        <button
          onClick={fitAllPins}
          className="bg-[#171717] text-white px-3 py-2 rounded-xl border border-white/10 text-sm font-bold hover:bg-[#2A2A2A] transition"
        >
          📍 Ver todo
        </button>
      </div>

      <div className="absolute bottom-4 left-4 z-10 bg-[#171717]/95 border border-white/10 rounded-2xl p-3 text-xs text-white space-y-1">
        <div>
          <span className="inline-block w-3 h-3 rounded-full bg-blue-600 mr-2" />
          Pins numerados: itinerario
        </div>
        <div>
          <span className="inline-block w-3 h-3 rounded-full bg-[#B12A16] mr-2" />
          Pins rojos: atracciones
        </div>
      </div>

      {isLoaded ? (
        <GoogleMap
          mapContainerStyle={containerStyle}
          center={{
            lat: destinationCenter.lat,
            lng: destinationCenter.lng,
          }}
          zoom={destinationCenter.zoom}
          onLoad={(map) => {
            mapRef.current = map;
          }}
          options={{
            fullscreenControl: true,
            streetViewControl: false,
            mapTypeControl: false,
            clickableIcons: true,
          }}
        >
          <Marker
            position={{
              lat: destinationCenter.lat,
              lng: destinationCenter.lng,
            }}
            title={destination || "Destino principal"}
          />

          {attractionMarkers.map((marker) => (
            <Marker
              key={`attr-${marker.id}`}
              position={marker.position}
              title={`${getPlaceTypeIcon(marker.type)} ${marker.title}`}
              icon={getCircleIcon("#B12A16")}
              label={{
                text: getPlaceTypeIcon(marker.type),
                fontSize: "14px",
              }}
            />
          ))}

          {itineraryItems.map((item) => (
            <Marker
              key={`item-${item.id}`}
              position={{
                lat: item.lat,
                lng: item.lng,
              }}
              title={`Día ${item.day} · ${item.title}`}
              icon={getCircleIcon("#2563EB")}
              label={{
                text: String(item.order),
                color: "#ffffff",
                fontWeight: "700",
                fontSize: "12px",
              }}
            />
          ))}
        </GoogleMap>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-neutral-400">
          Cargando mapa...
        </div>
      )}
    </div>
  );
}
