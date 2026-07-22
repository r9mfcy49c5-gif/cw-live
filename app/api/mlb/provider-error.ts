export function providerUnavailableResponse(error: unknown) {
  const details =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { name: "UnknownError", message: "Unknown provider failure" };
  console.error("MLB provider request failed.", details);

  return Response.json(
    {
      error: {
        code: "provider_unavailable",
        message: "Live MLB data is temporarily unavailable.",
      },
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "5" },
    },
  );
}
