import { PublicKey, Transaction } from "@solana/web3.js";
import { chain, invalidateReads } from "@/server/chain";
import { authorizeMutation, readBody, RequestError, respond } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// A legacy transaction is at most 1232 bytes; base64 expands that to 1644.
const MAX_TX_BASE64 = 1644;

/** True when the transaction carries a valid signature of the given wallet. */
function signedBy(txBase64: string, wallet: string): boolean {
  try {
    const tx = Transaction.from(Buffer.from(txBase64, "base64"));
    const signer = new PublicKey(wallet);
    const present = tx.signatures.some(
      (entry) => entry.signature !== null && entry.publicKey.equals(signer),
    );
    // Every signature that is present must be valid for this message.
    return present && tx.verifySignatures(false);
  } catch {
    return false;
  }
}

export function POST(request: Request) {
  return respond(async () => {
    const body = await readBody(request);
    const tx = body.txBase64;
    if (
      typeof tx !== "string" ||
      tx.length === 0 ||
      tx.length > MAX_TX_BASE64 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(tx)
    ) {
      throw new RequestError("트랜잭션 형식 오류");
    }
    const session = await authorizeMutation(request, null);
    if (!signedBy(tx, session.investor)) {
      throw new RequestError("세션 투자자 서명 없음", 403);
    }
    try {
      return await chain().sendSigned(tx);
    } finally {
      invalidateReads();
    }
  });
}
