import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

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

type TripItem = {
  id: string;
  type: "activity" | "food" | "hotel" | "transport" | "document" | "note";
  period: "morning" | "afternoon" | "night";
  title: string;
  description?: string | null;
  time?: string | null;
  location?: string | null;
  link?: string | null;
  image_url?: string | null;
  rating?: number | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  place_type?: PlaceType;
  google_place_id?: string | null;
};

type TripDay = {
  day: number;
  date?: string | null;
  weekday?: string | null;
  title: string;
  description?: string | null;
  items: TripItem[];
};

type AttractionSuggestion = {
  id: string;
  title: string;
  description: string;
  location?: string | null;
  image_url?: string | null;
  link?: string | null;
  rating?: number | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  place_type?: PlaceType;
  google_place_id?: string | null;
};

type Destination = {
  id: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
  address?: string | null;
  image_url?: string | null;
  link?: string | null;
  lat?: number | null;
  lng?: number | null;
  google_place_id?: string | null;
};

type Attraction = {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  link?: string | null;
  image_url?: string | null;
  rating?: number | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  place_type?: PlaceType;
  google_place_id?: string | null;
};

type TripPlan = {
  destination?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  duration?: string | null;
  budget?: string | null;
  travel_style?: string | null;
  accommodation?: string | null;
  notes?: string | null;
  destinations?: Destination[];
  attractions?: Attraction[];
  days?: TripDay[];
  links?: { label: string; url: string }[];
  documents?: { label: string; status: string }[];
};

function extractJsonFromText(text: string) {
  try {
    return JSON.parse(text);
  } catch {}

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1) return null;

  try {
    return JSON.parse(text.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

function cleanValue(value?: string | null) {
  if (!value) return null;
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "")
    .replace(/^./, (c) => c.toUpperCase());
}

function detectAccommodationFromUserMessage(message: string) {
  const patterns = [
    /(?:mi hotel es|mi hospedaje es|me hospedo en|me quedo en|me voy a quedar en|reservé en|reserve en|tengo reservado en)\s+(.+)/i,
    /(?:hotel|hospedaje|alojamiento)\s+(.+)/i,
  ];

  for (const pattern of patterns) {
    const match = message.trim().match(pattern);
    if (match?.[1]) return cleanValue(match[1]);
  }

  return null;
}


function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeSimple(value?: string | null) {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function createSuggestion(
  title: string,
  description: string,
  location: string | null = null
): AttractionSuggestion {
  return {
    id: slugify(title),
    title,
    description,
    location,
    image_url: null,
    link: null,
    place_type: getPlaceTypeFromUserText(title + " " + description),
  };
}

function getFallbackAttractionSuggestions({
  userText,
  destination,
}: {
  userText: string;
  destination?: string | null;
}): AttractionSuggestion[] {
  const text = normalizeSimple(userText);
  const dest = normalizeSimple(destination);

  const asksCastles = /castillo|castillos/.test(text);
  const asksMuseums = /museo|museos/.test(text);
  const asksFood = /restaurante|restaurantes|comida|gastronomia|gastronomía/.test(text);
  const asksViewpoints = /mirador|miradores|vistas/.test(text);

  if (asksCastles && /escocia|scotland/.test(dest)) {
    return [
      createSuggestion(
        "Castillo de Edimburgo",
        "Fortaleza histórica sobre Castle Rock, ideal para empezar por historia, vistas y contexto de Escocia.",
        "Edimburgo"
      ),
      createSuggestion(
        "Castillo de Stirling",
        "Uno de los castillos más importantes de Escocia, muy conectado con la historia de William Wallace y Robert the Bruce.",
        "Stirling"
      ),
      createSuggestion(
        "Castillo de Eilean Donan",
        "Castillo fotogénico junto al agua, excelente si tu ruta pasa por Highlands o camino a Isle of Skye.",
        "Highlands"
      ),
      createSuggestion(
        "Castillo de Urquhart",
        "Ruinas históricas a orillas del Lago Ness, buena parada si visitas Inverness o haces ruta por Highlands.",
        "Lago Ness"
      ),
      createSuggestion(
        "Castillo de Dunnottar",
        "Ruinas dramáticas sobre acantilados, una de las visitas más visuales si pasas por la costa este.",
        "Stonehaven"
      ),
    ];
  }

  if (asksCastles) {
    return [
      createSuggestion(
        `Castillos históricos en ${destination || "tu destino"}`,
        "Puedo sugerirte opciones concretas cuando tenga claro el destino o la zona exacta del viaje.",
        destination || null
      ),
    ];
  }

  if (asksMuseums) {
    return [
      createSuggestion(
        `Museos recomendados en ${destination || "tu destino"}`,
        "Puedo proponerte museos según tus intereses: arte, historia, ciencia, cultura local o experiencias interactivas.",
        destination || null
      ),
    ];
  }

  if (asksFood) {
    return [
      createSuggestion(
        `Zonas gastronómicas en ${destination || "tu destino"}`,
        "Puedo sugerirte mercados, restaurantes locales y zonas para comer bien según tu presupuesto y estilo.",
        destination || null
      ),
    ];
  }

  if (asksViewpoints) {
    return [
      createSuggestion(
        `Miradores y vistas en ${destination || "tu destino"}`,
        "Puedo sugerirte puntos panorámicos y lugares fotogénicos para agregar al itinerario.",
        destination || null
      ),
    ];
  }

  return [];
}

function isGenericAttractionTitle(title?: string | null) {
  const normalized = normalizeSimple(title);
  return [
    "castillo",
    "castillos",
    "museo",
    "museos",
    "restaurante",
    "restaurantes",
    "comida",
    "mirador",
    "miradores",
    "parque",
    "parques",
  ].includes(normalized.trim());
}



function getPlaceTypeFromGooglePlace(place: any): PlaceType {
  const rawTypes = [
    place.primaryType,
    ...(Array.isArray(place.types) ? place.types : []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const text = `${rawTypes} ${place.displayName?.text || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/castle|palace|castillo|fortress/.test(text)) return "castle";
  if (/museum|art_gallery|gallery|museo/.test(text)) return "museum";
  if (/restaurant|food|cafe|bar|meal|bakery|market/.test(text)) return "restaurant";
  if (/viewpoint|tourist_attraction|landmark|hill|vista|mirador/.test(text)) return "viewpoint";
  if (/park|garden|natural_feature/.test(text)) return "park";
  if (/tour|travel_agency|amusement|experience/.test(text)) return "tour";
  if (/lodging|hotel/.test(text)) return "hotel";
  if (/train_station|transit_station|bus_station|airport|subway_station/.test(text)) return "transport";

  return "other";
}

function getPlaceTypeFromUserText(userText: string): PlaceType {
  const text = normalizeSimple(userText);

  if (/castillo|castillos|castle|castles/.test(text)) return "castle";
  if (/museo|museos|museum|museums|galeria|galerías|galerias/.test(text)) return "museum";
  if (/restaurante|restaurantes|comida|gastronomia|gastronomía|food|restaurants|cafes|cafés|bares|bar/.test(text)) return "restaurant";
  if (/mirador|miradores|vistas|viewpoint|viewpoints|views|panoramica|panorámica/.test(text)) return "viewpoint";
  if (/parque|parques|park|parks|jardin|jardines|garden|gardens/.test(text)) return "park";
  if (/tour|tours|experiencia|experiencias|activities|actividades/.test(text)) return "tour";

  return "other";
}

function getRequestedPlaceCategory(userText: string) {
  const text = normalizeSimple(userText);

  if (/castillo|castillos|castle|castles/.test(text)) {
    return {
      label: "castillos",
      query: "best castles",
    };
  }

  if (/museo|museos|museum|museums|galeria|galerías|galerias/.test(text)) {
    return {
      label: "museos",
      query: "best museums galleries",
    };
  }

  if (/restaurante|restaurantes|comida|gastronomia|gastronomía|food|restaurants|cafes|cafés|bares|bar/.test(text)) {
    return {
      label: "restaurantes y comida local",
      query: "best local restaurants food markets cafes",
    };
  }

  if (/mirador|miradores|vistas|viewpoint|viewpoints|views|panoramica|panorámica/.test(text)) {
    return {
      label: "miradores",
      query: "best viewpoints scenic views",
    };
  }

  if (/parque|parques|park|parks|jardin|jardines|garden|gardens/.test(text)) {
    return {
      label: "parques",
      query: "best parks gardens",
    };
  }

  if (/tour|tours|experiencia|experiencias|activities|actividades/.test(text)) {
    return {
      label: "experiencias",
      query: "best tours experiences activities",
    };
  }

  if (/atraccion|atracciones|lugares|sitios|imperdibles|que hacer|qué hacer|visitar|ver|conocer|recomienda|recomiendame|sugiere|sugiereme|sugiéreme/.test(text)) {
    return {
      label: "atracciones",
      query: "top tourist attractions things to do",
    };
  }

  return null;
}


function getExplicitPlaceLocation(userText: string) {
  const match = userText.match(
    /(?:en|de|por)\s+([a-záéíóúñü\s]+?)(?:\s+para|\s+con|\s+durante|,|\.|$)/i
  );

  if (!match?.[1]) return null;

  const location = cleanValue(match[1]);

  if (!location) return null;

  const blacklist = [
    "castillos",
    "museos",
    "restaurantes",
    "atracciones",
    "lugares",
    "miradores",
    "parques",
  ];

  if (blacklist.includes(normalizeSimple(location))) return null;

  return location;
}

function getSearchDestination(userText: string, destination?: string | null) {
  return getExplicitPlaceLocation(userText) || destination || null;
}

function getPlacePhotoUrl(photoName?: string | null) {
  if (!photoName) return null;

  return `/api/place-photo?name=${encodeURIComponent(photoName)}`;
}

function getPlaceLocation(place: any) {
  return (
    place.shortFormattedAddress ||
    place.formattedAddress ||
    null
  );
}

async function searchGooglePlacesSuggestions({
  userText,
  destination,
}: {
  userText: string;
  destination?: string | null;
}): Promise<AttractionSuggestion[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const category = getRequestedPlaceCategory(userText);

  const searchDestination = getSearchDestination(userText, destination);

  if (!key || !category || !searchDestination) return [];

  const textQuery = `${category.query} in ${searchDestination}`;

  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.rating,places.googleMapsUri,places.photos,places.location,places.primaryType,places.types",
      },
      body: JSON.stringify({
        textQuery,
        languageCode: "es",
        maxResultCount: 6,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Google Places error:", response.status, errorText);
      return [];
    }

    const data = await response.json();
    const places = Array.isArray(data.places) ? data.places : [];

    return places.slice(0, 6).map((place: any) => {
      const title = cleanValue(place.displayName?.text) || "Lugar recomendado";
      const location = getPlaceLocation(place);
      const rating = typeof place.rating === "number" ? place.rating : null;
      const photoName = place.photos?.[0]?.name || null;
      const lat =
        typeof place.location?.latitude === "number"
          ? place.location.latitude
          : null;
      const lng =
        typeof place.location?.longitude === "number"
          ? place.location.longitude
          : null;
      const placeType = getPlaceTypeFromGooglePlace(place);

      const ratingText = rating ? `⭐ ${rating}. ` : "";
      const locationText = location ? `Ubicado en ${location}.` : "";
      const description = `${ratingText}${locationText}`.trim() || "Lugar recomendado por Google Places para tu viaje.";

      return {
        id: place.id || slugify(title),
        title,
        description,
        location,
        image_url: getPlacePhotoUrl(photoName),
        link: place.googleMapsUri || null,
        rating,
        address: location,
        lat,
        lng,
        place_type: placeType,
        google_place_id: place.id || null,
      };
    });
  } catch (error) {
    console.error("Google Places fetch failed:", error);
    return [];
  }
}











function isAffirmativeMessage(message: string) {
  return /^(si|sí|simon|sí va|va|ok|okay|dale|claro|agregalo|agrégalo|agrega|confirmo)[\s.!?]*$/i.test(
    message.trim()
  );
}

function getPendingAttractionFromPreviousAssistant(messages: any[]) {
  const previousAssistant = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.content;

  if (!previousAssistant || typeof previousAssistant !== "string") return null;

  const patterns = [
    /he\s+anotado\s+que\s+quieres\s+ir\s+al\s+(.+?)\s*\.?\s*¿/i,
    /he\s+anotado\s+que\s+quieres\s+ir\s+a\s+(.+?)\s*\.?\s*¿/i,
    /quieres\s+agregar(?:lo)?\s+como\s+atracci[oó]n.*?(?:ir\s+al|ir\s+a|visitar|agregar)\s+(.+?)(?:\?|\.|$)/i,
    /quieres\s+agregar\s+(.+?)\s+como\s+atracci[oó]n/i,
    /agregar\s+(.+?)\s+como\s+atracci[oó]n/i,
  ];

  for (const pattern of patterns) {
    const match = previousAssistant.match(pattern);

    if (match?.[1]) {
      return titleCasePlace(
        match[1]
          .replace(/[¿?]/g, "")
          .replace(/\s+en\s+el\s+itinerario$/i, "")
          .trim()
      );
    }
  }

  return null;
}

function getExplicitAttractionAddCommand(userText: string) {
  const text = userText.trim();

  const patterns = [
    /(?:agrega|añade|anade|incluye|quiero incluir|pon)\s+(?:el|la|los|las)?\s*(.+?)(?:\s+(?:a|en|como)\s+(?:atracciones(?:\s+de\s+inter[eé]s)?|intereses|lista de atracciones|mi viaje|atracci[oó]n)|$)/i,
    /(?:me interesa agregar|me interesa añadir|me interesa anadir|quiero agregar|quiero añadir|quiero anadir)\s+(?:el|la|los|las)?\s*(.+?)(?:$|\.|,|\?)/i,
    /(?:quiero ir al|quiero ir a|me gustaría ir al|me gustaria ir al|me gustaría ir a|me gustaria ir a|quiero visitar|me interesa visitar)\s+(?:el|la)?\s*(.+?)(?:$|\.|,|\?)/i,
    /(?:^|\s)y\s+(?:al|a\s+la|a\s+los|a\s+las|a)\s+(.+?)\s+(?:tambien|también)$/i,
    /(?:^|\s)(?:al|a\s+la|a\s+los|a\s+las|a)\s+(.+?)\s+(?:tambien|también)$/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (!match?.[1]) continue;

    const title = titleCasePlace(
      match[1]
        .replace(/\bcomo\s+atracci[oó]n\b/gi, "")
        .replace(/\bcomo\s+inter[eé]s\b/gi, "")
        .replace(/\ba\s+atracciones.*$/gi, "")
        .replace(/\ben\s+atracciones.*$/gi, "")
        .trim()
    );

    if (title && title.length >= 2) return title;
  }

  return null;
}

function mergeAttractions(existing: Attraction[] = [], incoming: Attraction[] = []) {
  const attractionMap = new Map<string, Attraction>();

  [...existing, ...incoming].forEach((attraction, index) => {
    const title = cleanValue(attraction.title) || `Atracción ${index + 1}`;

    if (isGenericAttractionTitle(title)) return;

    attractionMap.set(title.toLowerCase(), {
      id: attraction.id || `attr-${Date.now()}-${index}`,
      title,
      description: attraction.description || null,
      location: attraction.location || null,
      link: attraction.link || null,
      image_url: attraction.image_url || null,
      rating: attraction.rating ?? null,
      address: attraction.address || null,
      lat: attraction.lat ?? null,
      lng: attraction.lng ?? null,
      place_type: attraction.place_type || "other",
      google_place_id: attraction.google_place_id || null,
    });
  });

  return Array.from(attractionMap.values());
}

async function searchExactGooglePlace({
  title,
  destination,
}: {
  title: string;
  destination?: string | null;
}): Promise<Attraction | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;

  if (!key) return null;

  const textQuery = destination ? `${title} in ${destination}` : title;

  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.rating,places.googleMapsUri,places.photos,places.location,places.primaryType,places.types",
      },
      body: JSON.stringify({
        textQuery,
        languageCode: "es",
        maxResultCount: 1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Google Places exact error:", response.status, errorText);
      return null;
    }

    const data = await response.json();
    const place = Array.isArray(data.places) ? data.places[0] : null;

    if (!place) return null;

    const cleanTitle = cleanValue(place.displayName?.text) || title;
    const location = getPlaceLocation(place);
    const rating = typeof place.rating === "number" ? place.rating : null;
    const photoName = place.photos?.[0]?.name || null;
    const lat =
      typeof place.location?.latitude === "number"
        ? place.location.latitude
        : null;
    const lng =
      typeof place.location?.longitude === "number"
        ? place.location.longitude
        : null;
    const placeType = getPlaceTypeFromGooglePlace(place);

    // Si Google no devuelve coordenadas, no lo consideramos lugar real útil para Trekia.
    if (typeof lat !== "number" || typeof lng !== "number") return null;

    const ratingText = rating ? `⭐ ${rating}. ` : "";
    const locationText = location ? `Ubicado en ${location}.` : "";
    const description =
      `${ratingText}${locationText}`.trim() ||
      "Lugar real encontrado en Google Places.";

    return {
      id: `attr-${place.id || slugify(cleanTitle)}`,
      title: cleanTitle,
      description,
      location,
      link: place.googleMapsUri || null,
      image_url: getPlacePhotoUrl(photoName),
      rating,
      address: location,
      lat,
      lng,
      place_type: placeType,
      google_place_id: place.id || null,
    };
  } catch (error) {
    console.error("Google Places exact fetch failed:", error);
    return null;
  }
}

function wantsToAddAttractionExplicitly(text: string) {
  return /(?:agrega|añade|anade|incluye|quiero incluir|pon)\s+(.+)/i.test(text);
}

function shouldUsePlaceSuggestions(userText: string) {
  return getRequestedPlaceCategory(userText) !== null;
}

function cleanGenericAttractions(attractions?: Attraction[]) {
  return (attractions || []).filter((attr) => !isGenericAttractionTitle(attr.title));
}



function removeInternalJsonFromMessage(message?: string | null) {
  const text = (message || "").trim();

  if (!text) return "Listo, actualicé tu itinerario.";

  const looksInternal =
    text.includes('"tripPlan"') ||
    text.includes('"attractionSuggestions"') ||
    text.includes('"message"') ||
    text.includes("{") ||
    text.includes("}") ||
    text.includes("[") ||
    text.includes("]") ||
    text.includes("// ...") ||
    text.includes("```");

  if (looksInternal) {
    return "Listo, actualicé tu itinerario.";
  }

  return text;
}

function titleCasePlace(value: string) {
  const cleaned = cleanValue(value) || value;

  return cleaned
    .replace(/^el\s+/i, "")
    .replace(/^la\s+/i, "")
    .split(" ")
    .map((word) => {
      const lower = word.toLowerCase();

      if (["de", "del", "la", "las", "los", "y", "en", "a"].includes(lower)) {
        return lower;
      }

      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function inferAttractionTitle(raw: string) {
  const cleaned = titleCasePlace(raw)
    .replace(/\bal\b/gi, "")
    .replace(/\ben\b/gi, "")
    .trim();

  if (/fraser/i.test(cleaned) && !/castillo/i.test(cleaned)) {
    return "Castillo de Fraser";
  }

  if (/urquhart/i.test(cleaned) && !/castillo/i.test(cleaned)) {
    return "Castillo de Urquhart";
  }

  if (/stirling/i.test(cleaned) && !/castillo/i.test(cleaned)) {
    return "Castillo de Stirling";
  }

  if (/edimburgo|edinburgh/i.test(cleaned) && !/castillo/i.test(cleaned)) {
    return "Castillo de Edimburgo";
  }

  return cleaned;
}

function getAddToDayCommand(userText: string) {
  const match = userText.match(
    /(?:agrega|añade|incluye|pon)\s+(?:el|la)?\s*(.+?)\s+(?:al|en el|en)\s+d[ií]a\s+(\d+)/i
  );

  if (!match?.[1] || !match?.[2]) return null;

  const title = inferAttractionTitle(match[1]);
  const dayNumber = Number(match[2]);

  if (!title || Number.isNaN(dayNumber)) return null;

  return { title, dayNumber };
}

function applyAddToDayCommand(plan: TripPlan, command: { title: string; dayNumber: number }) {
  const days = [...(plan.days || [])];
  const dayIndex = days.findIndex((day) => day.day === command.dayNumber);

  if (dayIndex === -1) return null;

  const item: TripItem = {
    id: `item-${Date.now()}`,
    type: "activity",
    period: "morning",
    title: command.title,
    description: null,
    time: null,
    location: null,
    link: null,
  };

  days[dayIndex] = {
    ...days[dayIndex],
    items: [...(days[dayIndex].items || []), item],
  };

  const updatedPlan: TripPlan = {
    ...plan,
    attractions: (plan.attractions || []).filter(
      (attr) => normalizeSimple(attr.title) !== normalizeSimple(command.title)
    ),
    days,
  };

  return updatedPlan;
}


function createDestinationFromName(name: string): Destination | null {
  const cleanName = cleanValue(name);

  if (!cleanName) return null;

  return {
    id: `dest-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: cleanName,
    startDate: null,
    endDate: null,
    notes: null,
  };
}

function cleanDestinationsList(destinations?: Destination[]) {
  const destinationMap = new Map<string, Destination>();

  (destinations || []).forEach((destination) => {
    const name = cleanValue(destination.name);

    if (!name) return;

    destinationMap.set(name.toLowerCase(), {
      ...destination,
      name,
      startDate: destination.startDate || null,
      endDate: destination.endDate || null,
      notes: destination.notes || null,
      address: destination.address || null,
      image_url: destination.image_url || null,
      link: destination.link || null,
      lat: destination.lat ?? null,
      lng: destination.lng ?? null,
      google_place_id: destination.google_place_id || null,
    });
  });

  return Array.from(destinationMap.values());
}

function detectDestinationsFromUserMessage(message: string): Destination[] {
  const text = message.trim();
  const results: Destination[] = [];

  const explicitMatch = text.match(
    /(?:agrega|añade|anade|incluye|pon|mis destinos son|destinos:|destinos son)\s+(.+?)(?:\s+(?:a|en)\s+(?:destinos|el viaje|mi viaje)|$)/i
  );

  if (explicitMatch?.[1]) {
    explicitMatch[1]
      .split(/,| y | e |\n|;/i)
      .map((value) => value.trim())
      .filter(Boolean)
      .forEach((name) => {
        const destination = createDestinationFromName(name);

        if (destination) results.push(destination);
      });
  }

  const travelPatterns = [
    /(?:tambien|también)\s+(?:ire|iré|voy|voy a ir)\s+a\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:ire|iré)\s+a\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:voy\s+a\s+ir\s+a)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:tambien|también)\s+voy\s+a\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:quiero\s+visitar)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:visitare|visitaré)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:pasare\s+por|pasaré\s+por)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:estare\s+en|estaré\s+en)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:tambien|también)\s+pasare\s+por\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    /(?:tambien|también)\s+estare\s+en\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
  ];

  travelPatterns.forEach((pattern) => {
    const match = text.match(pattern);

    if (!match?.[1]) return;

    const rawName = match[1].replace(/[.,!?]/g, "").trim();

    if (!rawName) return;

    const destination = createDestinationFromName(rawName);

    if (destination) results.push(destination);
  });

  return cleanDestinationsList(results);
}


function isCityOrCountryPlace(place: any) {
  const types = [
    place.primaryType,
    ...(Array.isArray(place.types) ? place.types : []),
  ].filter(Boolean);

  return types.some((type) =>
    [
      "locality",
      "country",
      "administrative_area_level_1",
      "administrative_area_level_2",
      "political",
    ].includes(type)
  );
}

async function searchGoogleDestination(name: string): Promise<Destination | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;

  if (!key) return null;

  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.googleMapsUri,places.photos,places.location,places.primaryType,places.types",
      },
      body: JSON.stringify({
        textQuery: name,
        languageCode: "es",
        maxResultCount: 3,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Google Places destination error:", response.status, errorText);
      return null;
    }

    const data = await response.json();
    const places = Array.isArray(data.places) ? data.places : [];
    const place = places.find(isCityOrCountryPlace) || null;

    if (!place) return null;

    const cleanName = cleanValue(place.displayName?.text) || cleanValue(name) || name;
    const address = getPlaceLocation(place);
    const photoName = place.photos?.[0]?.name || null;
    const lat =
      typeof place.location?.latitude === "number"
        ? place.location.latitude
        : null;
    const lng =
      typeof place.location?.longitude === "number"
        ? place.location.longitude
        : null;

    if (typeof lat !== "number" || typeof lng !== "number") return null;

    return {
      id: `dest-${place.id || slugify(cleanName)}`,
      name: cleanName,
      startDate: null,
      endDate: null,
      notes: null,
      address,
      image_url: getPlacePhotoUrl(photoName),
      link: place.googleMapsUri || null,
      lat,
      lng,
      google_place_id: place.id || null,
    };
  } catch (error) {
    console.error("Google Places destination fetch failed:", error);
    return null;
  }
}

async function verifyDestinationsWithGoogle(destinations: Destination[]) {
  const verified: Destination[] = [];

  for (const destination of destinations) {
    const existingHasGoogle =
      destination.google_place_id &&
      typeof destination.lat === "number" &&
      typeof destination.lng === "number";

    if (existingHasGoogle) {
      verified.push(destination);
      continue;
    }

    const found = await searchGoogleDestination(destination.name);

    if (found) {
      verified.push({
        ...found,
        startDate: destination.startDate || null,
        endDate: destination.endDate || null,
        notes: destination.notes || null,
      });
    }
  }

  return cleanDestinationsList(verified);
}

async function saveMergedPlan(tripId: string, plan: TripPlan) {
  await supabaseAdmin.from("trip_plans").upsert(
    {
      trip_id: tripId,
      destination: plan.destination ?? null,
      start_date: plan.start_date ?? null,
      end_date: plan.end_date ?? null,
      duration: plan.duration ?? null,
      budget: plan.budget ?? null,
      travel_style: plan.travel_style ?? null,
      accommodation: plan.accommodation ?? null,
      notes: plan.notes ?? null,
      destinations: cleanDestinationsList(plan.destinations),
      attractions: plan.attractions || [],
      days: plan.days || [],
      links: plan.links || [],
      documents: plan.documents || [],
      updated_at: new Date().toISOString(),
    },
    { onConflict: "trip_id" }
  );
}

const baseSystemPrompt = `
Eres Trekia, un asistente experto en diseñar viajes personalizados.

Tu prioridad es convertir la conversación en un itinerario visual y editable.

Reglas de conversación:
- Al inicio, antes de construir un itinerario completo, haz preguntas indispensables: destino, fechas o duración, presupuesto, hospedaje si existe, estilo de viaje e intereses.
- Aun cuando falten datos, actualiza el plan visual con lo que ya sepas.
- Empuja al usuario a llenar el panel de itinerario de lado derecho.
- Sé práctico, claro y cero genérico.

Reglas de datos:

REGLA CRÍTICA PARA ATRACCIONES:
- Si el usuario dice que quiere ir a/ver/visitar/agregar un lugar específico, búscalo en Google Places y agrégalo directamente si existe.
- No preguntes "¿quieres agregarlo?" cuando la intención ya es clara.
- Si el usuario responde "sí" después de que preguntaste si quería agregar un lugar, agrega ese lugar pendiente.


DESTINOS DEL VIAJE:
- destination es el destino principal del viaje. Ejemplo: "Escocia".
- destinations es la lista de ciudades, regiones o paradas principales. Ejemplo: Edimburgo, Glasgow, Highlands, Isla de Skye, Inverness.
- Si el usuario dice algo como "iré a Glasgow", "también iré a Glasgow", "quiero visitar Glasgow", "pasaré por Glasgow" o "agrega Glasgow a destinos", debes actualizar tripPlan.destinations.
- No pidas confirmación para agregar un destino cuando el usuario ya dijo que irá, visitará o pasará por ese lugar.
- No confundas destinations con attractions. Destinations son ciudades/regiones/paradas; attractions son cosas para visitar.

- Corrige errores ortográficos antes de guardar información en tripPlan. No guardes errores tal cual los escribió el usuario.
- El nombre/título del viaje no debe cambiarse por chat después de creado. El usuario lo editará manualmente en la interfaz.
- Si el usuario pide ideas de atracciones, museos, restaurantes o actividades, devuelve attractionSuggestions. No agregues a attractions salvo que el usuario lo pida explícitamente o pulse el botón Agregar.
- Corrige errores ortográficos antes de guardar cualquier attraction o item.
- No guardes texto literal con errores si puedes inferir el lugar correcto.
- Las attractions son una lista de interés, no necesariamente van todavía en un día.
- Si el usuario todavía no da fechas, guarda las attractions igualmente.

- Si el usuario da fechas, llena start_date y end_date en formato YYYY-MM-DD.
- Si el usuario da fecha inicial y duración, calcula end_date.
- Si hay start_date y end_date, puedes crear days vacíos con date y weekday, aunque todavía no haya actividades.
- Cada actividad acomodada en un día debe ser un item independiente dentro de days[].items.
- Cada item debe tener period: "morning", "afternoon" o "night".
- No agregues horarios específicos en time a menos que el usuario los haya dado explícitamente. Si no hay hora explícita, time debe ser null.
- No inventes links reales.

DATOS DE GOOGLE PLACES:
- Cuando attractionSuggestions venga de Google Places, conserva image_url, rating, address, lat, lng, place_type y google_place_id.
- Cuando una atracción pase al itinerario, esos campos deben conservarse en days[].items.

Actualización obligatoria:
- Si el usuario cambia hotel, presupuesto, fechas, duración, estilo, notas o atracciones, debes devolver el cambio en tripPlan. No basta con decirlo en message.
- Conserva la información existente y modifica únicamente lo afectado.
- Nunca elimines days, attractions, links o documents existentes salvo que el usuario lo pida explícitamente.
`;

export async function POST(req: Request) {
  try {
    const { messages, userId, tripId } = await req.json();

    let profilePrompt = "";
    let currentPlanPrompt = "";
    let currentPlanData: TripPlan | null = null;

    const lastUserMessage =
      [...messages].reverse().find((m) => m.role === "user")?.content || "";

    const detectedAccommodation = detectAccommodationFromUserMessage(lastUserMessage);
    const detectedDestinations = detectDestinationsFromUserMessage(lastUserMessage);

    if (userId) {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("name, country, travel_style, budget, interests, avoid")
        .eq("id", userId)
        .maybeSingle();

      if (profile) {
        profilePrompt = `
Perfil del usuario:
- Nombre: ${profile.name || "No definido"}
- País: ${profile.country || "No definido"}
- Estilo de viaje: ${profile.travel_style || "No definido"}
- Presupuesto: ${profile.budget || "No definido"}
- Intereses: ${profile.interests || "No definido"}
- Evitar: ${profile.avoid || "No definido"}
`;
      }
    }

    if (tripId) {
      const { data: currentPlan } = await supabaseAdmin
        .from("trip_plans")
        .select("*")
        .eq("trip_id", tripId)
        .maybeSingle();

      if (currentPlan) {
        currentPlanData = currentPlan as TripPlan;
        currentPlanPrompt = `
Plan visual actual:
${JSON.stringify(currentPlan, null, 2)}

Actualiza el plan de forma incremental. Conserva datos existentes salvo que el usuario pida borrarlos.
`;
      }
    }

    const explicitAttractionTitle =
      getExplicitAttractionAddCommand(lastUserMessage) ||
      (isAffirmativeMessage(lastUserMessage)
        ? getPendingAttractionFromPreviousAssistant(messages)
        : null);

    if (explicitAttractionTitle && tripId) {
      const basePlan: TripPlan = currentPlanData || {
        destinations: [],
        attractions: [],
        days: [],
        links: [],
        documents: [],
      };

      const exactPlace = await searchExactGooglePlace({
        title: explicitAttractionTitle,
        destination:
          basePlan.destination ||
          getExplicitPlaceLocation(lastUserMessage) ||
          null,
      });

      if (!exactPlace) {
        return Response.json({
          message: `No encontré un lugar real en Google Places para "${explicitAttractionTitle}". Prueba con el nombre más específico o dime en qué ciudad/zona está.`,
          tripPlan: basePlan,
          attractionSuggestions: [],
        });
      }

      const updatedPlan: TripPlan = {
        ...basePlan,
        destinations: basePlan.destinations || [],
        attractions: mergeAttractions(basePlan.attractions || [], [exactPlace]),
        days: basePlan.days || [],
        links: basePlan.links || [],
        documents: basePlan.documents || [],
      };

      await saveMergedPlan(tripId, updatedPlan);

      return Response.json({
        message: `Listo, agregué ${exactPlace.title} a atracciones de interés.`,
        tripPlan: updatedPlan,
        attractionSuggestions: [],
      });
    }

    if (detectedDestinations.length > 0 && tripId) {
      const basePlan: TripPlan = currentPlanData || {};

      const verifiedDestinations = await verifyDestinationsWithGoogle(detectedDestinations);

      if (verifiedDestinations.length === 0) {
        return Response.json({
          message:
            "No agregué eso como destino porque solo acepto ciudades, regiones administrativas o países reales encontrados en Google Places.",
          tripPlan: basePlan,
          attractionSuggestions: [],
        });
      }

      const updatedPlan: TripPlan = {
        ...basePlan,
        destinations: cleanDestinationsList([
          ...(basePlan.destinations || []),
          ...verifiedDestinations,
        ]),
        attractions: basePlan.attractions || [],
        days: basePlan.days || [],
        links: basePlan.links || [],
        documents: basePlan.documents || [],
      };

      await saveMergedPlan(tripId, updatedPlan);

      const addedNames = verifiedDestinations
        .map((destination) => destination.name)
        .join(", ");

      return Response.json({
        message: `Listo, agregué ${addedNames} a destinos del viaje.`,
        tripPlan: updatedPlan,
        attractionSuggestions: [],
      });
    }

    const addToDayCommand = getAddToDayCommand(lastUserMessage);

    if (addToDayCommand && currentPlanData) {
      const updatedPlan = applyAddToDayCommand(currentPlanData, addToDayCommand);

      if (updatedPlan) {
        await supabaseAdmin.from("trip_plans").upsert(
          {
            trip_id: tripId,
            destination: updatedPlan.destination ?? null,
            start_date: updatedPlan.start_date ?? null,
            end_date: updatedPlan.end_date ?? null,
            duration: updatedPlan.duration ?? null,
            budget: updatedPlan.budget ?? null,
            travel_style: updatedPlan.travel_style ?? null,
            accommodation: updatedPlan.accommodation ?? null,
            notes: updatedPlan.notes ?? null,
            destinations: updatedPlan.destinations || [],
            attractions: updatedPlan.attractions || [],
            days: updatedPlan.days || [],
            links: updatedPlan.links || [],
            documents: updatedPlan.documents || [],
            updated_at: new Date().toISOString(),
          },
          { onConflict: "trip_id" }
        );

        return Response.json({
          message: `Listo, agregué ${addToDayCommand.title} al día ${addToDayCommand.dayNumber}.`,
          tripPlan: updatedPlan,
          attractionSuggestions: [],
        });
      }
    }

    const destinationForPlaces =
      currentPlanData?.destination ||
      currentPlanData?.notes ||
      "";

    if (shouldUsePlaceSuggestions(lastUserMessage) && (currentPlanData?.destination || getExplicitPlaceLocation(lastUserMessage))) {
      const googleSuggestions = await searchGooglePlacesSuggestions({
        userText: lastUserMessage,
        destination: currentPlanData?.destination || null,
      });

      const fallbackDestination =
        currentPlanData?.destination || getExplicitPlaceLocation(lastUserMessage);

      const suggestions =
        googleSuggestions.length > 0
          ? googleSuggestions
          : getFallbackAttractionSuggestions({
              userText: lastUserMessage,
              destination: fallbackDestination,
            });

      if (suggestions.length > 0) {
        const cleanedPlan = currentPlanData
          ? {
              ...currentPlanData,
              attractions: cleanGenericAttractions(currentPlanData.attractions),
            }
          : {
              attractions: [],
              days: [],
              links: [],
              documents: [],
            };

        return Response.json({
          message:
            googleSuggestions.length > 0
              ? "Encontré lugares reales en Google Places. Agrega los que te interesen."
              : "No pude conectar con Google Places, pero te dejo algunas opciones base para elegir.",
          tripPlan: cleanedPlan,
          attractionSuggestions: suggestions,
        });
      }
    }

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "system",
          content: `
${baseSystemPrompt}

${profilePrompt}

${currentPlanPrompt}

Debes responder únicamente con JSON válido. No agregues texto antes ni después.

REGLA CRÍTICA DE MENSAJE:
- El campo "message" NUNCA debe contener JSON, objetos, arrays, código, llaves, estructura interna ni el plan completo.
- El usuario jamás debe ver tripPlan, attractionSuggestions ni JSON interno.
- message debe ser una frase humana, corta y limpia.
- Ejemplo correcto: "Listo, agregué Castillo de Fraser al día 11."
- Ejemplo prohibido: "Aquí está la actualización: { ... }"
- Nunca uses comentarios como // ... dentro del JSON.
- El JSON que devuelves debe ser válido, sin comentarios, sin markdown y sin texto fuera del objeto.


Estructura exacta:

{
  "message": "Respuesta conversacional en Markdown para mostrar en el chat.",
  "attractionSuggestions": [],
  "tripPlan": {
    "destination": "Destino si se conoce. No lo uses como título editable.",
    "start_date": "YYYY-MM-DD o null",
    "end_date": "YYYY-MM-DD o null",
    "duration": "Duración si se conoce",
    "budget": "Presupuesto si se conoce",
    "travel_style": "Estilo si se conoce",
    "accommodation": "Hotel, hospedaje o zona si se conoce",
    "notes": "Notas importantes",
    "destinations": [
      {
        "id": "dest-1",
        "name": "Nombre de ciudad, región o parada",
        "startDate": "YYYY-MM-DD o null",
        "endDate": "YYYY-MM-DD o null",
        "notes": null
      }
    ],
    "attractions": [
      {
        "id": "attr-1",
        "title": "Nombre corregido de la atracción",
        "description": "Descripción breve o null",
        "location": "Zona o null",
        "link": null,
        "image_url": null,
        "rating": null,
        "address": null,
        "lat": null,
        "lng": null,
        "place_type": "castle | museum | restaurant | viewpoint | park | tour | hotel | transport | other",
        "google_place_id": null
      }
    ],
    "days": [
      {
        "day": 1,
        "date": "YYYY-MM-DD",
        "weekday": "viernes",
        "title": "Día 1",
        "description": "Día pendiente por definir.",
        "items": []
      }
    ],
    "links": [],
    "documents": []
  }
}

Si no sabes un campo, usa null. Para arrays usa [].
`,
        },
        ...messages,
      ],
    });

    const rawText = response.output_text;
    const extracted = extractJsonFromText(rawText);

    let parsed: { message: string; tripPlan?: TripPlan; attractionSuggestions?: AttractionSuggestion[] };

    if (extracted?.message) {
      parsed = extracted;
    } else {
      parsed = { message: rawText, tripPlan: {}, attractionSuggestions: [] };
    }

    if (!parsed.tripPlan) parsed.tripPlan = {};

    if (detectedDestinations.length > 0) {
      parsed.tripPlan.destinations = cleanDestinationsList([
        ...(currentPlanData?.destinations || []),
        ...(parsed.tripPlan.destinations || []),
        ...detectedDestinations,
      ]);
    }
    if (detectedAccommodation && !parsed.tripPlan.accommodation) {
      parsed.tripPlan.accommodation = detectedAccommodation;
    }

    const destinationForSuggestions =
      parsed.tripPlan.destination || currentPlanData?.destination || null;

    if (!parsed.attractionSuggestions || parsed.attractionSuggestions.length === 0) {
      const googleSuggestions = await searchGooglePlacesSuggestions({
        userText: lastUserMessage,
        destination: destinationForSuggestions,
      });

      parsed.attractionSuggestions =
        googleSuggestions.length > 0
          ? googleSuggestions
          : getFallbackAttractionSuggestions({
              userText: lastUserMessage,
              destination: destinationForSuggestions,
            });
    }

    if (parsed.attractionSuggestions && parsed.attractionSuggestions.length > 0) {
      parsed.message =
        "Te dejo algunas opciones para que elijas cuáles agregar a tu itinerario.";

      if (parsed.tripPlan.attractions) {
        parsed.tripPlan.attractions = cleanGenericAttractions(parsed.tripPlan.attractions);
      }
    }


    if (!wantsToAddAttractionExplicitly(lastUserMessage)) {
      const dynamicPlan = parsed.tripPlan as any;

      if (Array.isArray(dynamicPlan.attractions)) {
        dynamicPlan.attractions = dynamicPlan.attractions.filter(
          (attr: any) => attr?.title && !isGenericAttractionTitle(attr.title)
        );
      }
    }

    parsed.message = removeInternalJsonFromMessage(parsed.message);

    if (tripId && parsed.tripPlan) {
      const { data: existingPlan } = await supabaseAdmin
        .from("trip_plans")
        .select("*")
        .eq("trip_id", tripId)
        .maybeSingle();

      const existingAttractions = existingPlan?.attractions || [];
      const newAttractions = parsed.tripPlan.attractions || [];
      const mergedAttractions = mergeAttractions(existingAttractions, newAttractions);

      const existingDestinations = existingPlan?.destinations || [];
      const newDestinations = parsed.tripPlan.destinations || [];
      const destinationMap = new Map<string, Destination>();

      [...existingDestinations, ...newDestinations].forEach(
        (destination: Destination, index) => {
          const name = cleanValue(destination.name) || `Destino ${index + 1}`;

          destinationMap.set(name.toLowerCase(), {
            id: destination.id || `dest-${Date.now()}-${index}`,
            name,
            startDate: destination.startDate || null,
            endDate: destination.endDate || null,
            notes: destination.notes || null,
          });
        }
      );

      const mergedPlan = {
        trip_id: tripId,
        destination: parsed.tripPlan.destination ?? existingPlan?.destination ?? null,
        start_date: parsed.tripPlan.start_date ?? existingPlan?.start_date ?? null,
        end_date: parsed.tripPlan.end_date ?? existingPlan?.end_date ?? null,
        duration: parsed.tripPlan.duration ?? existingPlan?.duration ?? null,
        budget: parsed.tripPlan.budget ?? existingPlan?.budget ?? null,
        travel_style: parsed.tripPlan.travel_style ?? existingPlan?.travel_style ?? null,
        accommodation:
          parsed.tripPlan.accommodation ?? existingPlan?.accommodation ?? null,
        notes: parsed.tripPlan.notes ?? existingPlan?.notes ?? null,
        destinations: Array.from(destinationMap.values()),
        attractions: mergedAttractions,
        days:
          parsed.tripPlan.days && parsed.tripPlan.days.length > 0
            ? parsed.tripPlan.days
            : existingPlan?.days ?? [],
        links:
          parsed.tripPlan.links && parsed.tripPlan.links.length > 0
            ? parsed.tripPlan.links
            : existingPlan?.links ?? [],
        documents:
          parsed.tripPlan.documents && parsed.tripPlan.documents.length > 0
            ? parsed.tripPlan.documents
            : existingPlan?.documents ?? [],
        updated_at: new Date().toISOString(),
      };

      await supabaseAdmin.from("trip_plans").upsert(mergedPlan, {
        onConflict: "trip_id",
      });

      parsed.tripPlan = {
        destination: mergedPlan.destination,
        start_date: mergedPlan.start_date,
        end_date: mergedPlan.end_date,
        duration: mergedPlan.duration,
        budget: mergedPlan.budget,
        travel_style: mergedPlan.travel_style,
        accommodation: mergedPlan.accommodation,
        notes: mergedPlan.notes,
        destinations: mergedPlan.destinations,
        attractions: mergedPlan.attractions,
        days: mergedPlan.days,
        links: mergedPlan.links,
        documents: mergedPlan.documents,
      };
    }

    return Response.json({
      message: removeInternalJsonFromMessage(parsed.message),
      tripPlan: parsed.tripPlan || null,
      attractionSuggestions: parsed.attractionSuggestions || [],
    });
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Error generando respuesta",
      },
      { status: 500 }
    );
  }
}
