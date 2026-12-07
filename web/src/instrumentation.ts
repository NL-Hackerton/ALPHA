// Runs once when the server process starts. A missing or malformed setting
// must stop the server here instead of surfacing on the first visitor request.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sessionSecret } = await import("@/server/http");
  const { loadChainConfigFromEnv } = await import("@/chain/service");
  const failed = new Set<string>();
  for (const check of [sessionSecret, () => loadChainConfigFromEnv(process.env)]) {
    try {
      check();
    } catch (cause) {
      // The checks word their failures with the offending value; only the
      // variable name goes into the start-up log.
      const names = (cause instanceof Error ? cause.message : "").match(/ALPHA_[A-Z0-9_]+/g);
      for (const name of names ?? ["ALPHA_*"]) failed.add(name);
    }
  }
  if (failed.size > 0) {
    throw new Error(`환경 변수 누락 또는 형식 오류: ${[...failed].join(", ")}`);
  }
}
