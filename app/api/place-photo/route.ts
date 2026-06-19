export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = searchParams.get("name");

  if (!name) {
    return new Response("Missing photo name", { status: 400 });
  }

  const key = process.env.GOOGLE_PLACES_API_KEY;

  if (!key) {
    return new Response("Missing Google Places API key", { status: 500 });
  }

  const photoUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=900&key=${key}`;

  const response = await fetch(photoUrl, {
    redirect: "follow",
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Google Place Photo error:", response.status, errorText);

    return new Response("Could not fetch photo", {
      status: response.status,
    });
  }

  const imageBuffer = await response.arrayBuffer();

  return new Response(imageBuffer, {
    headers: {
      "Content-Type": response.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
