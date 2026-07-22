import type { NextRequest } from "next/server";
import { getMlbProvider } from "@/lib/mlb/providers";
import { providerUnavailableResponse } from "../provider-error";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const date =
    request.nextUrl.searchParams.get("date") ??
    new Date().toISOString().slice(0, 10);

  if (!ISO_DATE.test(date)) {
    return Response.json(
      { error: { code: "invalid_date", message: "date must use YYYY-MM-DD." } },
      { status: 400 },
    );
  }

  try {
    const provider = getMlbProvider();
    const games = await provider.listGames({ date });

    return Response.json(
      {
        data: games,
        meta: {
          provider: provider.name,
          date,
          generatedAt: new Date().toISOString(),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return providerUnavailableResponse(error);
  }
}
