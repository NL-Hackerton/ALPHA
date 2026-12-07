import { Buffer } from "buffer";
import { Keypair, Transaction } from "@solana/web3.js";

// The investor key never leaves this browser: it is generated here, kept in
// localStorage and used only to add a signature to server-built transactions.
const KEY_STORAGE = "alpha.investorKey";

export function loadInvestorKeypair(): Keypair | null {
  const stored = window.localStorage.getItem(KEY_STORAGE);
  if (!stored) return null;
  try {
    return Keypair.fromSecretKey(Buffer.from(stored, "base64"));
  } catch {
    return null;
  }
}

export function newInvestorKeypair(): Keypair {
  return Keypair.generate();
}

export function saveInvestorKeypair(keypair: Keypair): void {
  window.localStorage.setItem(KEY_STORAGE, Buffer.from(keypair.secretKey).toString("base64"));
}

export function signWithInvestor(txBase64: string): string {
  const keypair = loadInvestorKeypair();
  if (!keypair) throw new Error("브라우저 보관 키 없음");
  const tx = Transaction.from(Buffer.from(txBase64, "base64"));
  tx.partialSign(keypair);
  return tx.serialize({ requireAllSignatures: false }).toString("base64");
}
