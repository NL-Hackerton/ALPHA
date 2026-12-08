// Failures the chain layer raises on purpose. `message` is one Korean line
// ready for display; `code` lets route handlers pick an HTTP status without
// parsing the text. Rejections by the program are not failures: they come
// back as a TxResult with `ok: false`.

import type { ChainErrorCode } from "./contract.ts";

export class ChainError extends Error {
  readonly code: ChainErrorCode;

  constructor(code: ChainErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ChainError";
    this.code = code;
  }
}

const NETWORK_FAILURE = /fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|socket|timed? ?out|network|terminated/i;

const RATE_LIMITED = /\b429\b|too many requests/i;

/** Wraps whatever the RPC client threw after the transport gave up on every endpoint. */
export function rpcFailure(cause: unknown): ChainError {
  if (cause instanceof ChainError) return cause;
  const message = cause instanceof Error ? `${cause.message} ${String(cause.cause ?? "")}` : String(cause);
  if (RATE_LIMITED.test(message)) return new ChainError("rpc_unavailable", "RPC 요청 한도 초과: 잠시 뒤 다시 시도", { cause });
  return NETWORK_FAILURE.test(message)
    ? new ChainError("rpc_unavailable", "RPC 응답 없음", { cause })
    : new ChainError("rpc_failed", "RPC 요청 실패", { cause });
}
