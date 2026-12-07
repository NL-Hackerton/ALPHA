// Checks every state-changing request passes before its body is read: it
// must come from this site's own pages and carry JSON.

export interface Rejection {
  reason: string;
  status: number;
}

type HeaderSource = { get(name: string): string | null };

/** Why a POST must be refused, or null when it may proceed. */
export function postRejection(headers: HeaderSource, host: string): Rejection | null {
  // Browsers set sec-fetch-site themselves; a page on another site cannot
  // forge "same-origin".
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") {
    return { reason: "다른 출처의 요청", status: 403 };
  }
  const origin = headers.get("origin");
  if (origin !== null) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      // "null" and malformed origins are refused below.
    }
    if (originHost !== host) return { reason: "다른 출처의 요청", status: 403 };
  }
  const type = (headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return { reason: "요청 본문 형식 오류 · application/json 필요", status: 400 };
  }
  return null;
}
