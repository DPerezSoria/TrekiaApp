"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [travelStyle, setTravelStyle] = useState("");
  const [budget, setBudget] = useState("");
  const [interests, setInterests] = useState("");
  const [avoid, setAvoid] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      window.location.href = "/login";
      return;
    }

    const user = userData.user;
    setUserId(user.id);

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      alert(error.message);
      return;
    }

    if (data) {
      setName(data.name || "");
      setCountry(data.country || "");
      setAvatarUrl(data.avatar_url || "");
      setTravelStyle(data.travel_style || "");
      setBudget(data.budget || "");
      setInterests(data.interests || "");
      setAvoid(data.avoid || "");
    } else {
      setEditing(true);
    }
  }

  async function uploadAvatar(file: File) {
    if (!userId) {
      alert("No hay usuario activo.");
      return;
    }

    setLoading(true);

    const fileExt = file.name.split(".").pop();
    const filePath = `${userId}/avatar-${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file);

    if (uploadError) {
      alert(uploadError.message);
      setLoading(false);
      return;
    }

    const { data } = supabase.storage
      .from("avatars")
      .getPublicUrl(filePath);

    const publicUrl = data.publicUrl;
    setAvatarUrl(publicUrl);

    const { error: updateError } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        name,
        country,
        avatar_url: publicUrl,
        travel_style: travelStyle,
        budget,
        interests,
        avoid,
        updated_at: new Date().toISOString(),
      });

    setLoading(false);

    if (updateError) {
      alert(updateError.message);
      return;
    }
  }

  async function saveProfile() {
    if (!userId) return;

    setLoading(true);

    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      name,
      country,
      avatar_url: avatarUrl,
      travel_style: travelStyle,
      budget,
      interests,
      avoid,
      updated_at: new Date().toISOString(),
    });

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    setEditing(false);
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Tu perfil</h1>

          <a href="/" className="text-neutral-300 underline">
            Volver a Trekia
          </a>
        </div>

        <div className="bg-neutral-900 rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="w-24 h-24 rounded-full object-cover bg-neutral-800"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-neutral-700 flex items-center justify-center">
                Foto
              </div>
            )}

            <div>
              <h2 className="text-2xl font-bold">
                {name || "Sin nombre"}
              </h2>
              <p className="text-neutral-400">
                {country || "Sin país"}
              </p>
            </div>
          </div>

          {!editing ? (
            <div className="space-y-3">
              <p>
                <b>Estilo de viaje:</b> {travelStyle || "No definido"}
              </p>
              <p>
                <b>Presupuesto:</b> {budget || "No definido"}
              </p>
              <p>
                <b>Intereses:</b> {interests || "No definido"}
              </p>
              <p>
                <b>Evitar:</b> {avoid || "No definido"}
              </p>

              <button
                onClick={() => setEditing(true)}
                className="w-full bg-white text-black p-4 rounded-xl font-bold"
              >
                Editar perfil
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <input
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="Nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />

              <input
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="País de origen"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />

              <input
                className="w-full p-4 rounded-xl bg-white text-black"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadAvatar(file);
                }}
              />

              <input
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="Estilo de viaje: relajado, intenso, lujo, mochilero..."
                value={travelStyle}
                onChange={(e) => setTravelStyle(e.target.value)}
              />

              <input
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="Presupuesto: bajo, medio, alto..."
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />

              <textarea
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="Intereses: comida local, museos, naturaleza, compras..."
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
              />

              <textarea
                className="w-full p-4 rounded-xl bg-white text-black"
                placeholder="Evitar: itinerarios apretados, fiestas, museos largos..."
                value={avoid}
                onChange={(e) => setAvoid(e.target.value)}
              />

              <button
                onClick={saveProfile}
                disabled={loading}
                className="w-full bg-white text-black p-4 rounded-xl font-bold"
              >
                {loading ? "Guardando..." : "Guardar perfil"}
              </button>

              <button
                onClick={() => setEditing(false)}
                className="w-full bg-neutral-800 text-white p-4 rounded-xl font-bold"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}