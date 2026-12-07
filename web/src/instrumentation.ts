// Runs once when the server process starts. A missing session secret must
// stop the server here instead of surfacing on the first visitor request.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sessionSecret } = await import("@/server/http");
  sessionSecret();
}
