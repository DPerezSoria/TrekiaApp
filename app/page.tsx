"use client";

import { supabase } from "@/lib/supabase";
import { useEffect, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  DndContext,
  DragEndEvent,
  pointerWithin,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { styles } from "./trekiaStyles";
import TripMap from "./components/TripMap";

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

type Message = { role: "user" | "assistant"; content: string; attractionSuggestions?: AttractionSuggestion[] };
type Profile = { name: string | null; avatar_url: string | null };
type Trip = { id: string; title: string | null };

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
  place_type?: PlaceType | null;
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
  lat?: number | null;
  lng?: number | null;
  rating?: number | null;
  address?: string | null;
  place_type?: PlaceType | null;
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
  place_type?: PlaceType | null;
  google_place_id?: string | null;
};

type TripPlan = {
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  duration: string | null;
  budget: string | null;
  travel_style: string | null;
  accommodation: string | null;
  notes: string | null;
  destinations: Destination[];
  attractions: Attraction[];
  days: TripDay[];
  links: { label: string; url: string }[];
  documents: { label: string; status: string }[];
};

function cleanValue(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;:]+$/g, "");
}
function normalizeTitle(value: string) {
  const cleaned = cleanValue(value)
    .replace(/\bmoma\b/gi, "MoMA")
    .replace(/\bmet\b/gi, "The Met")
    .replace(/\bmuseo metropiltan\b/gi, "Museo Metropolitano de Arte")
    .replace(/\bmuseo metropolitano\b/gi, "Museo Metropolitano de Arte")
    .replace(/\bcentral park\b/gi, "Central Park")
    .replace(/\btimes square\b/gi, "Times Square")
    .replace(/\bestatua de la libertad\b/gi, "Estatua de la Libertad");

  return cleaned
    .split(" ")
    .map((word) => {
      const lower = word.toLowerCase();
      if (["de", "del", "la", "las", "los", "y", "en", "a"].includes(lower)) return lower;
      if (["MoMA", "The", "Met"].includes(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ")
    .replace("The Met", "The Met");
}

function splitInterestList(value: string) {
  return value
    .replace(/\.$/, "")
    .split(/,| y | e |\n|;/i)
    .map((item) => normalizeTitle(item))
    .filter((item) => item.length > 2);
}

const monthMap: Record<string, string> = {
  enero: "01",
  febrero: "02",
  marzo: "03",
  abril: "04",
  mayo: "05",
  junio: "06",
  julio: "07",
  agosto: "08",
  septiembre: "09",
  setiembre: "09",
  octubre: "10",
  noviembre: "11",
  diciembre: "12",
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const [chatWidth, setChatWidth] = useState(390);


  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);

  const tripPlanRef = useRef<TripPlan | null>(null);
  const suppressNextDragEndRef = useRef(false);
  const deletedAttractionIdsRef = useRef<Set<string>>(new Set());
  const deletedItemIdsRef = useRef<Set<string>>(new Set());

  const [showTrips, setShowTrips] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingDestination, setEditingDestination] = useState(false);
  const [destinationDraft, setDestinationDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");

  const [destinationNameDraft, setDestinationNameDraft] = useState("");
  const [destinationStartDraft, setDestinationStartDraft] = useState("");
  const [destinationEndDraft, setDestinationEndDraft] = useState("");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<"days" | "attractions" | "map">("days");


  const chatEndRef = useRef<HTMLDivElement | null>(null);


  useEffect(() => {
    tripPlanRef.current = tripPlan;
  }, [tripPlan]);

  useEffect(() => {
    async function init() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;

      setUserId(user?.id ?? null);
      setUserEmail(user?.email ?? null);

      if (!user) {
        setMessages([
          {
            role: "assistant",
            content:
              "Hola, soy Trekia. Cuéntame destino, fechas o duración, presupuesto, estilo de viaje y qué te interesa hacer.",
          },
        ]);
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      setProfile(profileData);

      const { data: tripsData } = await supabase
        .from("trips")
        .select("id, title")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      setTrips(tripsData || []);

      if (tripsData && tripsData.length > 0) {
        await loadTrip(tripsData[0].id);
      } else {
        await createNewTrip(user.id);
      }
    }

    init();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const currentTrip = trips.find((trip) => trip.id === currentTripId);
  const activeDay =
    tripPlan?.days && tripPlan.days.length > 0
      ? tripPlan.days[Math.min(selectedDayIndex, tripPlan.days.length - 1)]
      : null;

  function createEmptyPlan(facts?: Partial<TripPlan>): TripPlan {
    return {
      destination: facts?.destination || null,
      start_date: facts?.start_date || null,
      end_date: facts?.end_date || null,
      duration: facts?.duration || null,
      budget: facts?.budget || null,
      travel_style: facts?.travel_style || null,
      accommodation: facts?.accommodation || null,
      notes: facts?.notes || null,
      destinations: facts?.destinations || [],
      attractions: facts?.attractions || [],
      days: facts?.days || [],
      links: facts?.links || [],
      documents: facts?.documents || [],
    };
  }

  async function saveTripPlan(updatedPlan: TripPlan, targetTripId = currentTripId) {
    if (!targetTripId) return;

    await supabase.from("trip_plans").upsert(
      {
        trip_id: targetTripId,
        destination: updatedPlan.destination,
        start_date: updatedPlan.start_date,
        end_date: updatedPlan.end_date,
        duration: updatedPlan.duration,
        budget: updatedPlan.budget,
        travel_style: updatedPlan.travel_style,
        accommodation: updatedPlan.accommodation,
        notes: updatedPlan.notes,
        destinations: updatedPlan.destinations || [],
        attractions: updatedPlan.attractions || [],
        days: updatedPlan.days || [],
        links: updatedPlan.links || [],
        documents: updatedPlan.documents || [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "trip_id" }
    );
  }

  function cleanValue(value: string) {
    return value
      .trim()
      .replace(/\s+/g, " ")
      .replace(/[.!?]+$/g, "")
      .replace(/^./, (c) => c.toUpperCase());
  }

  function getWeekday(date: string) {
    return new Date(date + "T00:00:00").toLocaleDateString("es-MX", {
      weekday: "long",
    });
  }

  function addDays(date: string, amount: number) {
    const parsed = new Date(date + "T00:00:00");
    parsed.setDate(parsed.getDate() + amount);
    return parsed.toISOString().slice(0, 10);
  }

  function daysBetweenInclusive(startDate: string, endDate: string) {
    const start = new Date(startDate + "T00:00:00");
    const end = new Date(endDate + "T00:00:00");
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  }

  function buildSkeletonDays(plan: TripPlan): TripDay[] {
    if (!plan.start_date || !plan.end_date) return plan.days || [];

    const totalDays = daysBetweenInclusive(plan.start_date, plan.end_date);
    if (totalDays < 1 || totalDays > 45) return plan.days || [];

    const existingByDate = new Map<string, TripDay>();
    (plan.days || []).forEach((day) => {
      if (day.date) existingByDate.set(day.date, day);
    });

    return Array.from({ length: totalDays }).map((_, index) => {
      const date = addDays(plan.start_date!, index);
      const existing = existingByDate.get(date);

      return {
        day: index + 1,
        date,
        weekday: getWeekday(date),
        title:
          existing?.title ||
          (index === 0
            ? "Llegada"
            : index === totalDays - 1
            ? "Regreso"
            : `Día ${index + 1}`),
        description: existing?.description || "Día pendiente por definir.",
        items: existing?.items || [],
      };
    });
  }

  async function loadTrip(tripId: string) {
    setCurrentTripId(tripId);
    setSelectedDayIndex(0);

    const { data: messageData, error: messageError } = await supabase
      .from("trip_messages")
      .select("role, content")
      .eq("trip_id", tripId)
      .order("created_at", { ascending: true });

    if (messageError) {
      alert(messageError.message);
      return;
    }

    setMessages((messageData || []) as Message[]);

    const { data: planData, error: planError } = await supabase
      .from("trip_plans")
      .select("*")
      .eq("trip_id", tripId)
      .maybeSingle();

    if (planError) {
      alert(planError.message);
      return;
    }

    const loadedPlan = planData
      ? ({
          ...createEmptyPlan(),
          ...planData,
          destinations: planData.destinations || [],
          attractions: planData.attractions || [],
          days: planData.days || [],
          links: planData.links || [],
          documents: planData.documents || [],
        } as TripPlan)
      : null;

    tripPlanRef.current = loadedPlan;
    setTripPlan(loadedPlan);
  }


  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("trekiaChatWidth", String(chatWidth));
    }
  }, [chatWidth]);

  useEffect(() => {
    const saved = Number(localStorage.getItem("trekiaChatWidth") || 390);
    setChatWidth(saved);
  }, []);

  function stopGenerating() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
  }

  async function createNewTrip(activeUserId?: string) {
    const idToUse = activeUserId || userId;
    if (!idToUse) return;

    const { data, error } = await supabase
      .from("trips")
      .insert({ user_id: idToUse, title: "Nuevo viaje" })
      .select("id, title")
      .single();

    if (error) {
      alert(error.message);
      return;
    }

    setCurrentTripId(data.id);
    setTrips((prev) => [data, ...prev]);
    setTripPlan(null);
    setSelectedDayIndex(0);

    const welcomeMessage: Message = {
      role: "assistant",
      content:
        "Hola, soy **Trekia**. Para empezar necesito lo indispensable: **destino**, **fechas o duración**, **presupuesto**, **estilo de viaje**, **hospedaje si ya lo tienes** y **atracciones que te interesan**. Con eso voy llenando el itinerario visual de la derecha.",
    };

    await supabase.from("trip_messages").insert({
      trip_id: data.id,
      role: welcomeMessage.role,
      content: welcomeMessage.content,
    });

    await loadTrip(data.id);
  }

  async function saveMessage(tripId: string, message: Message) {
    await supabase.from("trip_messages").insert({
      trip_id: tripId,
      role: message.role,
      content: message.content,
    });
  }

  async function updateTripTitle(tripId: string, firstMessage: string) {
    const current = trips.find((trip) => trip.id === tripId);
    if (current?.title && current.title !== "Nuevo viaje") return;

    const title = firstMessage.length > 35 ? firstMessage.slice(0, 35) + "..." : firstMessage;
    await supabase.from("trips").update({ title }).eq("id", tripId);
    setTrips((prev) => prev.map((trip) => (trip.id === tripId ? { ...trip, title } : trip)));
  }

  async function saveManualTripTitle() {
    if (!currentTripId || !titleDraft.trim()) return;

    const title = normalizeTitle(titleDraft);

    await supabase.from("trips").update({ title }).eq("id", currentTripId);

    setTrips((prev) =>
      prev.map((trip) => (trip.id === currentTripId ? { ...trip, title } : trip))
    );

    const updatedPlan = {
      ...(tripPlan || createEmptyPlan()),
      destination: title,
      days: tripPlan?.days || [],
      links: tripPlan?.links || [],
      documents: tripPlan?.documents || [],
      attractions: tripPlan?.attractions || [],
    } as TripPlan;

    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);

    setEditingTitle(false);
  }

  async function saveDestinationTitle() {
    if (!currentTripId || !destinationDraft.trim()) return;

    const destination = normalizeTitle(destinationDraft);

    const updatedPlan = {
      ...(tripPlan || createEmptyPlan()),
      destination,
      days: tripPlan?.days || [],
      links: tripPlan?.links || [],
      documents: tripPlan?.documents || [],
      attractions: tripPlan?.attractions || [],
    } as TripPlan;

    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);

    await supabase.from("trips").update({ title: destination }).eq("id", currentTripId);

    setTrips((prev) =>
      prev.map((trip) =>
        trip.id === currentTripId ? { ...trip, title: destination } : trip
      )
    );

    setEditingDestination(false);
  }


  async function deleteTrip(tripId: string) {
    const confirmDelete = confirm("¿Seguro que quieres eliminar este viaje?");
    if (!confirmDelete) return;

    const { error } = await supabase.from("trips").delete().eq("id", tripId);
    if (error) {
      alert(error.message);
      return;
    }

    const remainingTrips = trips.filter((trip) => trip.id !== tripId);
    setTrips(remainingTrips);

    if (currentTripId === tripId) {
      if (remainingTrips.length > 0) await loadTrip(remainingTrips[0].id);
      else if (userId) await createNewTrip(userId);
    }
  }


  function createDestination(name: string, startDate?: string | null, endDate?: string | null): Destination | null {
    const cleanName = normalizeTitle(name);

    if (!cleanName) return null;

    return {
      id: `dest-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      name: cleanName,
      startDate: startDate || null,
      endDate: endDate || null,
      notes: null,
    };
  }

  function cleanDestinationsList(destinations: Destination[]) {
    const destinationMap = new Map<string, Destination>();

    destinations.forEach((destination) => {
      const name = normalizeTitle(destination.name);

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

  function extractDestinations(text: string): Destination[] {
    const results: Destination[] = [];

    const explicitMatch = text.match(
      /(?:agrega|añade|anade|incluye|pon|mis destinos son|destinos:|destinos son)\s+(.+?)(?:\s+(?:a|en|como)\s+(?:destinos?|el viaje|mi viaje)|$)/i
    );

    if (explicitMatch?.[1]) {
      explicitMatch[1]
        .replace(/^destinos\s*:?/i, "")
        .replace(/^los destinos\s*son\s*/i, "")
        .replace(/como destino/i, "")
        .split(/,| y | e |\n|;/i)
        .map((name) => name.trim())
        .filter((name) => name.length > 1)
        .forEach((name) => {
          const destination = createDestination(name);
          if (destination) results.push(destination);
        });
    }

    const travelPatterns = [
      /(?:tambien|también)\s+(?:ire|iré|voy|voy a ir)\s+a\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
      /(?:ire|iré)\s+a\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
      /(?:voy\s+a\s+ir\s+a)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
      /(?:quiero\s+visitar)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
      /(?:pasare\s+por|pasaré\s+por)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
      /(?:estare\s+en|estaré\s+en)\s+([a-záéíóúñü\s]+?)(?:,|\.|!|\?|$)/i,
    ];

    travelPatterns.forEach((pattern) => {
      const match = text.match(pattern);

      if (!match?.[1]) return;

      const destination = createDestination(
        match[1].replace(/[.,!?]/g, "").trim()
      );

      if (destination) results.push(destination);
    });

    return cleanDestinationsList(results);
  }

  async function addDestinationManually() {
    if (!currentTripId || !destinationNameDraft.trim()) return;

    const names = destinationNameDraft
      .split(/,| y | e |\n|;/i)
      .map((name) => name.trim())
      .filter(Boolean);

    const destinations = names
      .map((name) =>
        createDestination(
          name,
          destinationStartDraft || null,
          destinationEndDraft || null
        )
      )
      .filter(Boolean) as Destination[];

    if (destinations.length === 0) return;

    const basePlan = tripPlanRef.current || tripPlan || createEmptyPlan();

    const updatedPlan = {
      ...basePlan,
      destinations: cleanDestinationsList([
        ...(basePlan.destinations || []),
        ...destinations,
      ]),
    } as TripPlan;

    setTripPlan(updatedPlan);
    tripPlanRef.current = updatedPlan;
    await saveTripPlan(updatedPlan);

    setDestinationNameDraft("");
    setDestinationStartDraft("");
    setDestinationEndDraft("");
  }

  async function deleteDestination(destinationId: string) {
    if (!tripPlan) return;

    const updatedPlan = {
      ...tripPlan,
      destinations: (tripPlan.destinations || []).filter(
        (destination) => destination.id !== destinationId
      ),
    };

    setTripPlan(updatedPlan);
    tripPlanRef.current = updatedPlan;
    await saveTripPlan(updatedPlan);
  }

  async function updateDestinationField(
    destinationId: string,
    field: "name" | "startDate" | "endDate" | "notes",
    value: string
  ) {
    if (!tripPlan) return;

    const updatedPlan = {
      ...tripPlan,
      destinations: cleanDestinationsList(
        (tripPlan.destinations || []).map((destination) =>
          destination.id === destinationId
            ? {
                ...destination,
                [field]:
                  field === "name"
                    ? normalizeTitle(value)
                    : value || null,
              }
            : destination
        )
      ),
    };

    setTripPlan(updatedPlan);
    tripPlanRef.current = updatedPlan;
    await saveTripPlan(updatedPlan);
  }

  function extractAttractions(text: string): Attraction[] {
    // No crear atracciones localmente desde texto libre.
    // Las atracciones deben venir del route tras buscar un lugar real en Google Places
    // o desde el botón "Agregar" de una suggestion real.
    return [];
  }

  function extractDateFromText(text: string) {
    const dateMatch = text.match(
      /(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(?:de\s+)?(\d{4})/i
    );

    if (!dateMatch) return null;

    const day = dateMatch[1].padStart(2, "0");
    const month = monthMap[dateMatch[2].toLowerCase()];
    const year = dateMatch[3];
    return `${year}-${month}-${day}`;
  }

  function extractTripFacts(text: string) {
    const facts: Partial<TripPlan> = {};

    if (!tripPlan?.destination) {
      const destinationMatch = text.match(
        /(?:voy a|irme a|ir a|viaje a|quiero ir a|vamos a|iremos a)\s+([a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+?)(?:\s+en|\s+del|\s+por|,|\.|$)/i
      );

      if (destinationMatch?.[1]) facts.destination = cleanValue(destinationMatch[1]);
      if (/\bny\b|nueva york|new york/i.test(text)) facts.destination = "Nueva York";
    }

    const accommodationMatch = text.match(
      /(?:mi hotel es|mi hospedaje es|me hospedo en|me quedo en|me voy a quedar en|reservé en|reserve en|tengo reservado en)\s+(.+)/i
    );
    if (accommodationMatch?.[1]) facts.accommodation = cleanValue(accommodationMatch[1]);

    const budgetMatch = text.match(
      /(?:presupuesto|mi presupuesto es|tengo)\s*(?:de)?\s*\$?\s*([\d,.\s]+)\s*(mxn|pesos|usd|dólares|dolares|eur|euros)?/i
    );
    if (budgetMatch?.[1]) facts.budget = `${budgetMatch[1].trim()} ${budgetMatch[2] || ""}`.trim();

    const rangeMatch = text.match(
      /del\s+(\d{1,2})\s+al\s+(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de\s+)?(\d{4}))?/i
    );

    if (rangeMatch?.[4]) {
      const month = monthMap[rangeMatch[3].toLowerCase()];
      facts.start_date = `${rangeMatch[4]}-${month}-${rangeMatch[1].padStart(2, "0")}`;
      facts.end_date = `${rangeMatch[4]}-${month}-${rangeMatch[2].padStart(2, "0")}`;
      facts.duration = `${daysBetweenInclusive(facts.start_date, facts.end_date)} días`;
    }

    const startDate = extractDateFromText(text);
    const durationMatch = text.match(/(?:dura|duración|por)\s+(\d+)\s*(?:días|dias)/i);

    if (startDate && durationMatch?.[1]) {
      const amount = Number(durationMatch[1]);
      facts.start_date = startDate;
      facts.end_date = addDays(startDate, amount - 1);
      facts.duration = `${amount} días`;
    }

    if (/relajado|tranquilo|sin prisas/i.test(text)) facts.travel_style = "Relajado";
    if (/intenso|apretado|ver mucho|aprovechar al máximo/i.test(text)) facts.travel_style = "Intenso";

    const destinations = extractDestinations(text);
    if (destinations.length > 0) facts.destinations = destinations;

    const attractions = extractAttractions(text);
    if (attractions.length > 0) facts.attractions = attractions;

    return facts;
  }
function isGenericAttractionTitle(title?: string | null) {
  const normalized = (title || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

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
    "atracciones",
    "atraccion",
  ].includes(normalized);
}
  async function applyTripFacts(facts: Partial<TripPlan>) {
    if (!currentTripId) return null;
    if (!Object.values(facts).some(Boolean)) return null;

    const basePlan = tripPlanRef.current || tripPlan || createEmptyPlan();

    const existingDestinations = basePlan.destinations || [];
    const incomingDestinations = facts.destinations || [];

    const existingAttractions = basePlan.attractions || [];
    const incomingAttractions = facts.attractions || [];

    const attractionMap = new Map<string, Attraction>();

    [...existingAttractions, ...incomingAttractions].forEach((attr) => {
      const title = normalizeTitle(attr.title);

      if (!title) return;

      attractionMap.set(title.toLowerCase(), {
        ...attr,
        title,
      });
    });

    let updatedPlan = {
      ...basePlan,
      ...facts,
      destination: facts.destination || basePlan.destination,
      accommodation: facts.accommodation || basePlan.accommodation,
      budget: facts.budget || basePlan.budget,
      travel_style: facts.travel_style || basePlan.travel_style,
      notes: facts.notes || basePlan.notes,

      // CLAVE: siempre se suman, nunca se reemplazan.
      destinations: cleanDestinationsList([
        ...existingDestinations,
        ...incomingDestinations,
      ]),

      attractions: Array.from(attractionMap.values()),
      days: basePlan.days || [],
      links: basePlan.links || [],
      documents: basePlan.documents || [],
    } as TripPlan;

    updatedPlan = {
      ...updatedPlan,
      days: buildSkeletonDays(updatedPlan),
    };

    tripPlanRef.current = updatedPlan;
    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);

    return updatedPlan;
  }

  async function handleDateChange(field: "start_date" | "end_date", value: string) {
    const basePlan = tripPlanRef.current || tripPlan || createEmptyPlan();
    const updatedPlan = {
      ...basePlan,
      [field]: value || null,
    } as TripPlan;

    if (updatedPlan.start_date && updatedPlan.end_date) {
      updatedPlan.duration = `${daysBetweenInclusive(updatedPlan.start_date, updatedPlan.end_date)} días`;
      updatedPlan.days = buildSkeletonDays(updatedPlan);
    }

    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);
  }

  async function handleDragEnd(event: DragEndEvent, dayIndex: number) {
    if (suppressNextDragEndRef.current) {
      suppressNextDragEndRef.current = false;
      return;
    }

    const { active, over } = event;
    const currentPlan = tripPlanRef.current || tripPlan;

    if (!over || !currentPlan) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const day = currentPlan.days[dayIndex];
    if (!day) return;

    let newPeriod: TripItem["period"] | null = null;
    if (overId.includes("morning")) newPeriod = "morning";
    if (overId.includes("afternoon")) newPeriod = "afternoon";
    if (overId.includes("night")) newPeriod = "night";

    if (!newPeriod) return;

    if (activeId.startsWith("attr-")) {
      const attraction = currentPlan.attractions.find(
        (attr) => attr.id === activeId
      );

      if (!attraction) return;

      const newItem: TripItem = {
        id: `item-${Date.now()}`,
        type: "activity",
        period: newPeriod,
        title: attraction.title,
        description: attraction.description || null,
        time: null,
        location: attraction.location || null,
        link: attraction.link || null,
        image_url: attraction.image_url || null,
        rating: attraction.rating ?? null,
        address: attraction.address || null,
        lat: attraction.lat ?? null,
        lng: attraction.lng ?? null,
        place_type: attraction.place_type || "other",
        google_place_id: attraction.google_place_id || null,
      };

      const updatedDays = [...currentPlan.days];

      updatedDays[dayIndex] = {
        ...day,
        items: [...(day.items || []), newItem],
      };

      const updatedPlan = {
        ...currentPlan,
        attractions: currentPlan.attractions.filter(
          (attr) => attr.id !== activeId
        ),
        days: updatedDays,
      };

      tripPlanRef.current = updatedPlan;
      setTripPlan(updatedPlan);
      await saveTripPlan(updatedPlan);
      return;
    }

    const activeItem = day.items.find((item) => item.id === activeId);
    if (!activeItem) return;

    const itemsWithNewPeriod = day.items.map((item) =>
      item.id === activeItem.id ? { ...item, period: newPeriod! } : item
    );

    const activePeriodItems = itemsWithNewPeriod.filter(
      (item) => item.period === newPeriod
    );

    const oldIndex = activePeriodItems.findIndex((item) => item.id === active.id);
    const newIndex = activePeriodItems.findIndex((item) => item.id === over.id);

    let reorderedActivePeriodItems = activePeriodItems;

    if (oldIndex !== -1 && newIndex !== -1) {
      reorderedActivePeriodItems = arrayMove(
        activePeriodItems,
        oldIndex,
        newIndex
      );
    }

    const morningItems =
      newPeriod === "morning"
        ? reorderedActivePeriodItems
        : itemsWithNewPeriod.filter((item) => item.period === "morning");

    const afternoonItems =
      newPeriod === "afternoon"
        ? reorderedActivePeriodItems
        : itemsWithNewPeriod.filter((item) => item.period === "afternoon");

    const nightItems =
      newPeriod === "night"
        ? reorderedActivePeriodItems
        : itemsWithNewPeriod.filter((item) => item.period === "night");

    const updatedDays = [...currentPlan.days];

    updatedDays[dayIndex] = {
      ...day,
      items: [...morningItems, ...afternoonItems, ...nightItems],
    };

    const updatedPlan = {
      ...currentPlan,
      days: updatedDays,
    };

    tripPlanRef.current = updatedPlan;
    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);
  }

  async function addSuggestionToAttractions(suggestion: AttractionSuggestion) {
    const basePlan = tripPlanRef.current || tripPlan || createEmptyPlan();

    const newAttraction: Attraction = {
      id: `attr-${Date.now()}`,
      title: normalizeTitle(suggestion.title),
      description: suggestion.description || null,
      location: suggestion.location || null,
      link: suggestion.link || null,
      image_url: suggestion.image_url || null,
      rating: suggestion.rating ?? null,
      address: suggestion.address || suggestion.location || null,
      lat: suggestion.lat ?? null,
      lng: suggestion.lng ?? null,
      place_type: suggestion.place_type || "other",
      google_place_id: suggestion.google_place_id || null,
    };

    const attractionMap = new Map<string, Attraction>();

    [...(basePlan.attractions || []), newAttraction].forEach((attr) => {
      attractionMap.set(normalizeTitle(attr.title).toLowerCase(), {
        ...attr,
        title: normalizeTitle(attr.title),
      });
    });

    const updatedPlan = {
      ...basePlan,
      attractions: Array.from(attractionMap.values()),
      days: basePlan.days || [],
      links: basePlan.links || [],
      documents: basePlan.documents || [],
    } as TripPlan;

    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);
  }


  async function deleteAttraction(attractionId: string) {
    if (!attractionId) return;

    suppressNextDragEndRef.current = true;
    deletedAttractionIdsRef.current.add(attractionId);

    const basePlan = tripPlanRef.current || tripPlan || createEmptyPlan();

    const updatedPlan = {
      ...basePlan,
      attractions: (basePlan.attractions || []).filter(
        (attraction) => attraction.id !== attractionId
      ),
      days: basePlan.days || [],
      links: basePlan.links || [],
      documents: basePlan.documents || [],
    } as TripPlan;

    tripPlanRef.current = updatedPlan;
    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);

    window.setTimeout(() => {
      suppressNextDragEndRef.current = false;
    }, 250);
  }

  async function deleteTripItem(dayIndex: number, itemId: string) {
    if (!itemId) return;

    suppressNextDragEndRef.current = true;
    deletedItemIdsRef.current.add(itemId);

    const currentPlan = tripPlanRef.current || tripPlan;
    if (!currentPlan) return;

    const updatedDays = currentPlan.days.map((day, index) => {
      if (index !== dayIndex) return day;

      return {
        ...day,
        items: (day.items || []).filter((item) => item.id !== itemId),
      };
    });

    const updatedPlan = {
      ...currentPlan,
      days: updatedDays,
    };

    tripPlanRef.current = updatedPlan;
    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);

    window.setTimeout(() => {
      suppressNextDragEndRef.current = false;
    }, 250);
  }


  function getPlaceTypeLabel(type?: PlaceType | null) {
    const labels: Record<PlaceType, string> = {
      castle: "Castillos",
      museum: "Museos",
      restaurant: "Restaurantes",
      viewpoint: "Miradores",
      park: "Parques",
      tour: "Tours y experiencias",
      hotel: "Hoteles",
      transport: "Traslados",
      other: "Otros",
    };

    return labels[type || "other"];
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

  function getGroupedAttractions(attractions: Attraction[]) {
    const grouped = new Map<PlaceType, Attraction[]>();

    attractions.forEach((attraction) => {
      const type = attraction.place_type || "other";
      grouped.set(type, [...(grouped.get(type) || []), attraction]);
    });

    return Array.from(grouped.entries());
  }

  function getItineraryMapItems(plan?: TripPlan | null) {
    if (!plan?.days) return [];

    let order = 1;

    return plan.days.flatMap((day) =>
      (day.items || [])
        .filter(
          (item) =>
            typeof item.lat === "number" &&
            typeof item.lng === "number"
        )
        .map((item) => ({
          id: item.id,
          title: item.title,
          lat: item.lat as number,
          lng: item.lng as number,
          order: order++,
          day: day.day,
          period: item.period,
        }))
    );
  }

  async function addAttractionToSelectedDay(attraction: Attraction) {
    const currentPlan = tripPlanRef.current || tripPlan;

    if (!currentPlan || !currentPlan.days || currentPlan.days.length === 0) return;

    const targetIndex = Math.min(selectedDayIndex, currentPlan.days.length - 1);
    const day = currentPlan.days[targetIndex];

    const newItem: TripItem = {
      id: `item-${Date.now()}`,
      type: "activity",
      period: "morning",
      title: attraction.title,
      description: attraction.description || null,
      time: null,
      location: attraction.location || null,
      link: attraction.link || null,
      image_url: attraction.image_url || null,
      rating: attraction.rating ?? null,
      address: attraction.address || null,
      lat: attraction.lat ?? null,
      lng: attraction.lng ?? null,
      place_type: attraction.place_type || "other",
      google_place_id: attraction.google_place_id || null,
    };

    const updatedDays = [...currentPlan.days];

    updatedDays[targetIndex] = {
      ...day,
      items: [...(day.items || []), newItem],
    };

    const updatedPlan: TripPlan = {
      ...currentPlan,
      attractions: (currentPlan.attractions || []).filter(
        (item) => item.id !== attraction.id
      ),
      days: updatedDays,
    };

    tripPlanRef.current = updatedPlan;
    setTripPlan(updatedPlan);
    await saveTripPlan(updatedPlan);
  }


  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  async function sendMessage() {
    if (!input.trim() || loading || !currentTripId) return;

    const userMessage: Message = { role: "user", content: input };
    const newMessages = [...messages, userMessage];

    setMessages(newMessages);
    setInput("");
    setLoading(true);

    await saveMessage(currentTripId, userMessage);

    const detectedFacts = extractTripFacts(input);
    const localPlan = await applyTripFacts(detectedFacts);

    const current = trips.find((trip) => trip.id === currentTripId);
    if (current?.title === "Nuevo viaje") await updateTripTitle(currentTripId, input);

    try {
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const res = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          tripId: currentTripId,
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      const assistantMessage: Message = {
        role: "assistant",
        content: data.message || data.error || "Tuve un problema respondiendo.",
        attractionSuggestions: data.attractionSuggestions || [],
      };

      setMessages([...newMessages, assistantMessage]);

      if (data.tripPlan) {
        const basePlan = localPlan || tripPlanRef.current || tripPlan || createEmptyPlan();
        const incoming = data.tripPlan as Partial<TripPlan>;
        const destinationMap = new Map<string, Destination>();

        [
          ...(basePlan.destinations || []),
          ...(incoming.destinations || []),
        ].forEach((destination) => {
          const name = normalizeTitle(destination.name);

          if (!name) return;

          destinationMap.set(name.toLowerCase(), {
            ...destination,
            name,
            startDate: destination.startDate || null,
            endDate: destination.endDate || null,
            notes: destination.notes || null,
          });
        });

        const attractionMap = new Map<string, Attraction>();

        [...(basePlan.attractions || []), ...(incoming.attractions || [])].forEach((attr) => {
          if (deletedAttractionIdsRef.current.has(attr.id)) return;

          attractionMap.set(normalizeTitle(attr.title).toLowerCase(), {
            ...attr,
            title: normalizeTitle(attr.title),
          });
        });

        let mergedPlan = {
          ...basePlan,
          ...incoming,
          destination: incoming.destination || basePlan.destination,
          accommodation: incoming.accommodation || basePlan.accommodation,
          budget: incoming.budget || basePlan.budget,
          travel_style: incoming.travel_style || basePlan.travel_style,
          destinations: Array.from(destinationMap.values()),
          attractions: Array.from(attractionMap.values()),
          days: incoming.days && incoming.days.length > 0 ? incoming.days : basePlan.days || [],
          links: incoming.links && incoming.links.length > 0 ? incoming.links : basePlan.links || [],
          documents:
            incoming.documents && incoming.documents.length > 0
              ? incoming.documents
              : basePlan.documents || [],
        } as TripPlan;

        mergedPlan = { ...mergedPlan, days: buildSkeletonDays(mergedPlan) };

        mergedPlan.days = (mergedPlan.days || []).map((day) => ({
          ...day,
          items: (day.items || []).filter(
            (item) => !deletedItemIdsRef.current.has(item.id)
          ),
        }));



        tripPlanRef.current = mergedPlan;
        setTripPlan(mergedPlan);
        await saveTripPlan(mergedPlan);
      }

      await saveMessage(currentTripId, assistantMessage);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }

      console.error(error);
      const errorMessage: Message = { role: "assistant", content: "Error conectando con la IA." };
      setMessages([...newMessages, errorMessage]);
      await saveMessage(currentTripId, errorMessage);
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  }

  return (
    <main className={styles.app}>
      <header className={styles.header}>
        <div className={styles.logoContainer}>
          {userEmail && (
            <button onClick={() => setShowTrips(true)} className={`px-4 py-2 rounded-xl ${styles.darkButton}`}>
              ☰ Mis viajes
            </button>
          )}

          <img src="/logo-trekia.png" alt="Trekia" className="h-10 w-auto object-contain" />

          <div>
            <p className={styles.sectionTitle}>Travel Planner</p>
            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  className="bg-[#2A2A2A] border border-white/10 rounded-lg px-2 py-1 text-sm outline-none"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveManualTripTitle();
                  }}
                />
                <button className="text-xs underline" onClick={saveManualTripTitle}>
                  Guardar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold">{currentTrip?.title || "Nuevo viaje"}</h1>
                {userEmail && (
                  <button
                    className="text-xs text-neutral-400 underline"
                    onClick={() => {
                      setTitleDraft(currentTrip?.title || "");
                      setEditingTitle(true);
                    }}
                  >
                    Editar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {userEmail ? (
          <div className="flex items-center gap-3 bg-[#202020] border border-white/10 rounded-2xl px-3 py-2">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Avatar" className={styles.avatar} />
            ) : (
              <div className={styles.avatarFallback}>{profile?.name?.charAt(0) || userEmail.charAt(0)}</div>
            )}
            <span className="text-sm text-neutral-300">{profile?.name || userEmail}</span>
            <button onClick={() => (window.location.href = "/profile")} className={`px-4 py-2 rounded-xl ${styles.lightButton}`}>
              Ver perfil
            </button>
            <button onClick={signOut} className={`px-4 py-2 rounded-xl ${styles.darkButton}`}>
              Salir
            </button>
          </div>
        ) : (
          <a href="/login" className={`px-4 py-2 rounded-xl ${styles.redButton}`}>
            Crear cuenta / Iniciar sesión
          </a>
        )}
      </header>

      {showTrips && (
        <div className={styles.modal}>
          <aside className={styles.modalPanel}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className={styles.sectionTitle}>Trekia</p>
                <h2 className="text-xl font-bold">Mis viajes</h2>
              </div>
              <button onClick={() => setShowTrips(false)} className="text-neutral-400 hover:text-white">
                ✕
              </button>
            </div>

            <button
              onClick={() => {
                createNewTrip();
                setShowTrips(false);
              }}
              className={styles.tripSidebarButton}
            >
              + Nuevo viaje
            </button>

            <div className="space-y-2">
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className={`flex items-center gap-2 p-3 rounded-xl transition ${
                    trip.id === currentTripId
                      ? "bg-[#B12A16] text-white"
                      : "bg-[#2A2A2A] text-neutral-300 hover:bg-[#333333]"
                  }`}
                >
                  <button
                    onClick={() => {
                      loadTrip(trip.id);
                      setShowTrips(false);
                    }}
                    className="flex-1 text-left text-sm"
                  >
                    {trip.title || "Nuevo viaje"}
                  </button>
                  <button onClick={() => deleteTrip(trip.id)} className="text-sm opacity-70 hover:opacity-100">
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      <section className="p-6">
        <div
          className="grid grid-cols-1 xl:grid-cols-[var(--chat-width)_8px_1fr] gap-6"
          style={
            {
              "--chat-width": `${chatWidth}px`,
            } as React.CSSProperties
          }
        >
          <div className={styles.chatPanel}>
            <div className="mb-4">
              <p className={styles.sectionTitle}>Chat</p>
              <h2 className="text-xl font-bold">Copiloto Trekia</h2>
              <p className="text-sm text-neutral-400">Llena y modifica el itinerario conversando.</p>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
              {messages.map((message, index) => (
                <div key={index} className={message.role === "user" ? styles.userBubble : styles.assistantBubble}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>

                  {message.attractionSuggestions && message.attractionSuggestions.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {message.attractionSuggestions.map((suggestion) => (
                        <AttractionSuggestionCard
                          key={suggestion.id}
                          suggestion={suggestion}
                          onAdd={() => addSuggestionToAttractions(suggestion)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && <div className={styles.loadingBubble}>Trekia está diseñando tu viaje...</div>}
              <div ref={chatEndRef} />
            </div>

            <div className="flex gap-3 border-t border-white/10 pt-4">
              <input
                className={styles.input}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendMessage();
                }}
                placeholder="Pide un cambio o agrega atracciones..."
              />
              {loading ? (
                <button
                  onClick={stopGenerating}
                  className="px-5 rounded-xl bg-neutral-700 text-white font-bold hover:bg-neutral-600 transition"
                >
                  Detener
                </button>
              ) : (
                <button
                  onClick={sendMessage}
                  disabled={loading}
                  className={`px-5 rounded-xl disabled:opacity-50 ${styles.redButton}`}
                >
                  Enviar
                </button>
              )}
            </div>
          </div>

          <div
            className="hidden xl:block cursor-col-resize rounded-full bg-white/10 hover:bg-[#D8361B] transition"
            onMouseDown={() => {
              const move = (e: MouseEvent) => {
                const next = Math.min(700, Math.max(320, e.clientX - 24));
                setChatWidth(next);
              };

              const up = () => {
                window.removeEventListener("mousemove", move);
                window.removeEventListener("mouseup", up);
              };

              window.addEventListener("mousemove", move);
              window.addEventListener("mouseup", up);
            }}
            title="Ajustar ancho"
          />

          <aside className={styles.itineraryPanel}>
            <div className="mb-6">
              <p className={styles.sectionTitle}>Itinerario</p>

              <div className="flex items-start justify-between gap-4">
                <div>
                  {editingDestination ? (
                    <div className="flex items-center gap-2">
                      <input
                        className="bg-[#F8F5F0] text-[#171717] px-3 py-2 rounded-xl text-2xl font-bold"
                        value={destinationDraft}
                        onChange={(e) => setDestinationDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveDestinationTitle();
                        }}
                      />
                      <button
                        onClick={saveDestinationTitle}
                        className="bg-[#B12A16] text-white px-3 py-2 rounded-xl font-bold"
                      >
                        Guardar
                      </button>
                      <button
                        onClick={() => setEditingDestination(false)}
                        className="bg-[#2A2A2A] text-white px-3 py-2 rounded-xl font-bold"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h2 className="text-3xl font-bold">
                        {tripPlan?.destination || "Tu viaje"}
                      </h2>
                      <button
                        onClick={() => {
                          setDestinationDraft(tripPlan?.destination || "");
                          setEditingDestination(true);
                        }}
                        className="text-sm text-neutral-400 underline"
                      >
                        Editar
                      </button>
                    </div>
                  )}

                  <p className="text-sm text-neutral-400">
                    {formatDateRange(tripPlan?.start_date, tripPlan?.end_date)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-5">
              <label className={styles.infoCard}>
                <p className="text-xs text-neutral-400">Inicio</p>
                <input
                  type="date"
                  className="bg-transparent outline-none w-full font-bold"
                  value={tripPlan?.start_date || ""}
                  onChange={(e) => handleDateChange("start_date", e.target.value)}
                />
              </label>

              <label className={styles.infoCard}>
                <p className="text-xs text-neutral-400">Fin</p>
                <input
                  type="date"
                  className="bg-transparent outline-none w-full font-bold"
                  value={tripPlan?.end_date || ""}
                  onChange={(e) => handleDateChange("end_date", e.target.value)}
                />
              </label>
            </div>

            <div className="mb-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="font-bold text-xl">Destinos del viaje</h3>
                <span className="text-xs text-neutral-500">
                  Ciudades, regiones o paradas principales
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_150px_150px_auto] gap-2 mb-3">
                <input
                  className="bg-[#F8F5F0] text-[#171717] px-3 py-3 rounded-xl outline-none"
                  placeholder="Ej. Edimburgo, Highlands, Isla de Skye..."
                  value={destinationNameDraft}
                  onChange={(e) => setDestinationNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addDestinationManually();
                  }}
                />

                <input
                  type="date"
                  className="bg-[#F8F5F0] text-[#171717] px-3 py-3 rounded-xl outline-none"
                  value={destinationStartDraft}
                  onChange={(e) => setDestinationStartDraft(e.target.value)}
                />

                <input
                  type="date"
                  className="bg-[#F8F5F0] text-[#171717] px-3 py-3 rounded-xl outline-none"
                  value={destinationEndDraft}
                  onChange={(e) => setDestinationEndDraft(e.target.value)}
                />

                <button
                  onClick={addDestinationManually}
                  className={`px-4 py-3 rounded-xl ${styles.redButton}`}
                >
                  + Agregar
                </button>
              </div>

              {tripPlan?.destinations && tripPlan.destinations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {tripPlan.destinations.map((destination) => (
                    <div key={destination.id} className={styles.destinationCard}>
                      {destination.image_url && (
                        <img
                          src={destination.image_url}
                          alt={destination.name}
                          className="w-full h-32 object-cover rounded-xl mb-3"
                        />
                      )}

                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.2em] text-[#D8361B] font-bold">
                            Destino
                          </p>
                          <input
                            className="bg-transparent outline-none font-bold text-lg w-full"
                            value={destination.name}
                            onChange={(e) =>
                              updateDestinationField(
                                destination.id,
                                "name",
                                e.target.value
                              )
                            }
                          />
                        </div>

                        <button
                          onClick={() => deleteDestination(destination.id)}
                          className="text-neutral-500 hover:text-red-400 transition"
                          title="Eliminar destino"
                        >
                          🗑️
                        </button>
                      </div>

                      {destination.address && (
                        <p className="text-xs text-neutral-400 mb-3">
                          📍 {destination.address}
                        </p>
                      )}

                      {destination.link && (
                        <a
                          href={destination.link}
                          target="_blank"
                          className="text-xs text-neutral-300 underline inline-block mb-3"
                        >
                          Ver en Google
                        </a>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-xs text-neutral-400">
                          Llegada
                          <input
                            type="date"
                            className="mt-1 bg-[#202020] border border-white/10 rounded-xl px-2 py-2 text-white w-full outline-none"
                            value={destination.startDate || ""}
                            onChange={(e) =>
                              updateDestinationField(
                                destination.id,
                                "startDate",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <label className="text-xs text-neutral-400">
                          Salida
                          <input
                            type="date"
                            className="mt-1 bg-[#202020] border border-white/10 rounded-xl px-2 py-2 text-white w-full outline-none"
                            value={destination.endDate || ""}
                            onChange={(e) =>
                              updateDestinationField(
                                destination.id,
                                "endDate",
                                e.target.value
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-neutral-400">
                  Todavía no hay destinos.
                </p>
              )}
            </div>

            <div className={styles.tripSummaryGrid}>
              <InfoCard title="Duración" value={tripPlan?.duration || "Por definir"} />
              <InfoCard title="Presupuesto" value={tripPlan?.budget || "Por definir"} />
              <InfoCard title="Estilo" value={tripPlan?.travel_style || "Por definir"} />
              <InfoCard title="Hospedaje" value={tripPlan?.accommodation || "Por definir"} />
            </div>

            <div className={styles.workspaceTabs}>
              {[
                { id: "days", label: "Día a día" },
                { id: "attractions", label: "Atracciones" },
                { id: "map", label: "Mapa" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() =>
                    setActiveWorkspaceTab(tab.id as "days" | "attractions" | "map")
                  }
                  className={`px-4 py-3 rounded-2xl text-sm font-bold transition ${
                    activeWorkspaceTab === tab.id
                      ? "bg-[#B12A16] text-white"
                      : "text-neutral-300 hover:bg-[#2A2A2A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <DndContext
              collisionDetection={pointerWithin}
              onDragEnd={(event) => handleDragEnd(event, selectedDayIndex)}
            >
              {activeWorkspaceTab === "days" && (
                <section className="mt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-2xl">Día a día</h3>
                      <p className="text-sm text-neutral-400">
                        Vista vertical del itinerario completo.
                      </p>
                    </div>
                  </div>

                  {tripPlan?.days && tripPlan.days.length > 0 ? (
                    <div className="space-y-5">
                      {tripPlan.days.map((day, dayIndex) => (
                        <div key={`${day.day}-${day.date}`} className={styles.dayCard}>
                          <div className="mb-4">
                            <p className="text-xs text-[#D8361B] font-bold">
                              DÍA {day.day}
                            </p>
                            <h4 className="text-xl font-bold">{day.title}</h4>
                            <p className="text-sm text-neutral-400 capitalize">
                              {day.weekday || "Día por definir"}
                              {day.date ? ` · ${formatDate(day.date)}` : ""}
                            </p>
                            {day.description && (
                              <p className="text-sm text-neutral-300 mt-1">
                                {day.description}
                              </p>
                            )}
                          </div>

                          <SortableContext
                            items={day.items.map((item) => item.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                              {(["morning", "afternoon", "night"] as const).map(
                                (period) => {
                                  const items = day.items.filter(
                                    (item) => item.period === period
                                  );

                                  return (
                                    <div key={period}>
                                      <h5 className="text-xs tracking-[0.25em] text-neutral-400 font-bold mb-2">
                                        {getPeriodLabel(period)}
                                      </h5>

                                      <DroppablePeriod id={`day-${day.day}-${period}`}>
                                        <div className="space-y-2 min-h-24">
                                          {items.length > 0 ? (
                                            items.map((item) => (
                                              <SortableTripItemCard
                                                key={item.id}
                                                item={item}
                                                onDelete={() =>
                                                  deleteTripItem(dayIndex, item.id)
                                                }
                                              />
                                            ))
                                          ) : (
                                            <p className="text-sm text-neutral-500">
                                              Sin elementos.
                                            </p>
                                          )}
                                        </div>
                                      </DroppablePeriod>
                                    </div>
                                  );
                                }
                              )}
                            </div>
                          </SortableContext>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-neutral-400">
                      Elige fechas para crear los días automáticamente.
                    </p>
                  )}
                </section>
              )}

              {activeWorkspaceTab === "attractions" && (
                <section className="mt-6">
                  <div className="mb-4">
                    <h3 className="font-bold text-2xl">Atracciones de interés</h3>
                    <p className="text-sm text-neutral-400">
                      Solo deben aparecer lugares reales agregados desde Google Places.
                    </p>
                  </div>

                  {tripPlan?.attractions && tripPlan.attractions.length > 0 ? (
                    <div className="space-y-8">
                      {getGroupedAttractions(tripPlan.attractions).map(
                        ([type, attractions]) => (
                          <div key={type}>
                            <h4 className="font-bold text-lg mb-3">
                              {getPlaceTypeIcon(type)} {getPlaceTypeLabel(type)}
                            </h4>

                            <div className={styles.attractionsGrid}>
                              {attractions.map((attraction) => (
                                <DraggableAttractionCard
                                  key={attraction.id}
                                  attraction={attraction}
                                  onDelete={() => deleteAttraction(attraction.id)}
                                  onAddToDay={() => addAttractionToSelectedDay(attraction)}
                                />
                              ))}
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-neutral-400">
                      Agrega atracciones desde el chat o desde sugerencias.
                    </p>
                  )}
                </section>
              )}
            </DndContext>

            {activeWorkspaceTab === "map" && (
              <section className="mt-6">
                <div className="mb-4">
                  <h3 className="font-bold text-2xl">Mapa del viaje</h3>
                  <p className="text-sm text-neutral-400">
                    Pins rojos: atracciones de interés. Pins azules numerados:
                    actividades ya puestas en el itinerario.
                  </p>
                </div>

                <div className="h-[calc(100vh-19rem)] min-h-[560px] rounded-3xl overflow-hidden border border-white/10 bg-[#171717]">
                  <TripMap
                    destination={tripPlan?.destination}
                    attractions={tripPlan?.attractions || []}
                    itineraryItems={getItineraryMapItems(tripPlan)}
                  />
                </div>
              </section>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}


function AttractionSuggestionCard({
  suggestion,
  onAdd,
}: {
  suggestion: AttractionSuggestion;
  onAdd: () => void;
}) {
  return (
    <div className="bg-[#171717] border border-white/10 rounded-2xl overflow-hidden">
      <div className="h-32 bg-[#2A2A2A] flex items-center justify-center text-neutral-500">
        {suggestion.image_url ? (
          <img
            src={suggestion.image_url}
            alt={suggestion.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>Imagen próximamente</span>
        )}
      </div>

      <div className="p-4">
        <h4 className="font-bold text-white">{normalizeTitle(suggestion.title)}</h4>

        {suggestion.location && (
          <p className="text-xs text-neutral-400 mt-1">📍 {suggestion.location}</p>
        )}

        <p className="text-sm text-neutral-300 mt-2">{suggestion.description}</p>

        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={onAdd}
            className="bg-[#B12A16] text-white px-3 py-2 rounded-xl text-sm font-bold hover:bg-[#D8361B] transition"
          >
            Agregar a atracciones
          </button>

          {suggestion.link && (
            <a
              href={suggestion.link}
              target="_blank"
              className="text-sm text-neutral-300 underline"
            >
              Ver más
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function DroppablePeriod({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div ref={setNodeRef} className={`${styles.droppable} ${isOver ? "bg-[#B12A16]/30" : "bg-transparent"}`}>
      {children}
    </div>
  );
}

function DraggableAttractionCard({
  attraction,
  onDelete,
  onAddToDay,
}: {
  attraction: Attraction;
  onDelete: () => void;
  onAddToDay?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: attraction.id,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <div ref={setNodeRef} style={style} className={styles.attractionCard}>
      <div className="h-40 bg-[#2A2A2A] rounded-2xl overflow-hidden flex items-center justify-center text-neutral-500 mb-4">
        {attraction.image_url ? (
          <img
            src={attraction.image_url}
            alt={attraction.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>Sin foto</span>
        )}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#D8361B] font-bold">
            {getItemTypeLabel("activity")}
          </span>

          <h5 className="font-bold mt-1">{attraction.title}</h5>

          {attraction.description && (
            <p className="text-sm text-neutral-400 mt-2 line-clamp-3">
              {attraction.description}
            </p>
          )}

          <div className="flex flex-wrap gap-2 mt-3 text-xs text-neutral-400">
            {attraction.rating && <span>⭐ {attraction.rating}</span>}
            {(attraction.address || attraction.location) && (
              <span>📍 {attraction.address || attraction.location}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            {onAddToDay && (
              <button
                onClick={onAddToDay}
                className="bg-[#B12A16] text-white px-3 py-2 rounded-xl text-sm font-bold hover:bg-[#D8361B] transition"
              >
                Agregar al día seleccionado
              </button>
            )}

            {attraction.link && (
              <a
                href={attraction.link}
                target="_blank"
                className="text-sm text-neutral-300 underline self-center"
              >
                Ver en Google
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete();
            }}
            className="text-neutral-500 hover:text-red-400 transition"
            title="Eliminar atracción"
          >
            🗑️
          </button>

          <button
            {...attributes}
            {...listeners}
            className={styles.dragHandle}
            title="Arrastrar al itinerario"
          >
            ⋮⋮
          </button>
        </div>
      </div>
    </div>
  );
}

function SortableTripItemCard({ item, onDelete }: { item: TripItem; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <TripItemCard item={item} attributes={attributes} listeners={listeners} onDelete={onDelete} />
    </div>
  );
}

function TripItemCard({
  item,
  attributes,
  listeners,
  onDelete,
}: {
  item: TripItem;
  attributes?: any;
  listeners?: any;
  onDelete: () => void;
}) {
  return (
    <div className={styles.itemCard}>
      {item.image_url && (
        <img
          src={item.image_url}
          alt={item.title}
          className="w-full h-28 object-cover rounded-xl mb-3"
        />
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#D8361B] font-bold">
            {getItemTypeLabel(item.type)}
          </span>
          <h5 className="font-bold mt-1">{item.title}</h5>
          {item.description && <p className="text-sm text-neutral-400 mt-1">{item.description}</p>}
          <div className="flex flex-wrap gap-2 mt-2 text-xs text-neutral-400">
            {item.time && <span>🕒 {item.time}</span>}
            {item.location && <span>📍 {item.location}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete();
            }}
            className="text-neutral-500 hover:text-red-400 transition"
            title="Eliminar del itinerario"
          >
            🗑️
          </button>

          <button {...attributes} {...listeners} className={styles.dragHandle} title="Mover">
            ⋮⋮
          </button>
        </div>
      </div>
      {item.link && (
        <a href={item.link} target="_blank" className="text-sm underline text-neutral-300 mt-2 inline-block">
          Ver link
        </a>
      )}
    </div>
  );
}

function getPeriodLabel(period: TripItem["period"]) {
  if (period === "morning") return "MAÑANA";
  if (period === "afternoon") return "TARDE";
  return "NOCHE";
}

function getItemTypeLabel(type: TripItem["type"]) {
  const labels = {
    activity: "Actividad",
    food: "Comida",
    hotel: "Hotel",
    transport: "Traslado",
    document: "Documento",
    note: "Nota",
  };

  return labels[type] || "Item";
}

function formatDate(date?: string | null) {
  if (!date) return null;

  return new Date(date + "T00:00:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateRange(start?: string | null, end?: string | null) {
  const startText = formatDate(start);
  const endText = formatDate(end);

  if (startText && endText) return `${startText} – ${endText}`;
  if (startText) return startText;
  if (endText) return endText;
  return "Por definir";
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className={styles.infoCard}>
      <p className="text-xs text-neutral-400">{title}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}
