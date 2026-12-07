// Program handle, fixed addresses and PDA derivations (docs/PROGRAM.md 1.3).

import { Program, type IdlAccounts, type IdlTypes } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";

import { ChainError } from "./failures.ts";
import type { Alpha } from "./idl/alpha.ts";
import idl from "./idl/alpha.json" with { type: "json" };

export const PROGRAM_ID = new PublicKey(idl.address);
export const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const TOKEN_2022_PROGRAM_ID = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

export type AlphaProgram = Program<Alpha>;
export type ConfigAccount = IdlAccounts<Alpha>["config"];
export type PoolAccount = IdlAccounts<Alpha>["pool"];
export type VesselAccount = IdlAccounts<Alpha>["vessel"];
export type VoyageAccount = IdlAccounts<Alpha>["voyage"];
export type InvestorAccount = IdlAccounts<Alpha>["investor"];
export type BaselineCurveData = IdlTypes<Alpha>["baselineCurve"];

/** The program is used only as an instruction builder and account coder; it never signs or sends. */
export function alphaProgram(connection: Connection): AlphaProgram {
  return new Program<Alpha>(idl as Alpha, { connection });
}

function u32le(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value);
  return buffer;
}

function pda(seeds: (Buffer | Uint8Array)[], programId: PublicKey = PROGRAM_ID): PublicKey {
  return PublicKey.findProgramAddressSync(seeds, programId)[0];
}

export const CONFIG_ADDRESS = pda([Buffer.from("config")]);

export function poolAddress(poolId: bigint): PublicKey {
  const id = Buffer.alloc(8);
  id.writeBigUInt64LE(poolId);
  return pda([Buffer.from("pool"), id]);
}

export interface PoolAddresses {
  pool: PublicKey;
  securityMint: PublicKey;
  subscriptionVault: PublicKey;
  vault: PublicKey;
  reserveVault: PublicKey;
}

export function poolAddresses(poolId: bigint): PoolAddresses {
  const pool = poolAddress(poolId);
  return {
    pool,
    securityMint: pda([Buffer.from("mint"), pool.toBuffer()]),
    subscriptionVault: pda([Buffer.from("sub_vault"), pool.toBuffer()]),
    vault: pda([Buffer.from("vault"), pool.toBuffer()]),
    reserveVault: pda([Buffer.from("reserve"), pool.toBuffer()]),
  };
}

export function vesselAddress(pool: PublicKey, imo: number): PublicKey {
  return pda([Buffer.from("vessel"), pool.toBuffer(), u32le(imo)]);
}

export function voyageAddress(vessel: PublicKey, voyageNo: number): PublicKey {
  return pda([Buffer.from("voyage"), vessel.toBuffer(), u32le(voyageNo)]);
}

export function investorAddress(pool: PublicKey, wallet: PublicKey): PublicKey {
  return pda([Buffer.from("investor"), pool.toBuffer(), wallet.toBuffer()]);
}

/** Associated token account; valid for off-curve owners as well. */
export function ataAddress(owner: PublicKey, mint: PublicKey, tokenProgram: PublicKey): PublicKey {
  return pda([owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()], ASSOCIATED_TOKEN_PROGRAM_ID);
}

/** Parses a decimal u64 pool id that crossed the contract boundary as a string. */
export function parsePoolId(poolId: string): bigint {
  if (!/^(0|[1-9]\d{0,19})$/.test(poolId)) throw new ChainError("invalid_request", `풀 ID 형식이 잘못됨: ${poolId}`);
  const value = BigInt(poolId);
  if (value > 0xffff_ffff_ffff_ffffn) throw new ChainError("invalid_request", `풀 ID가 u64 범위를 넘음: ${poolId}`);
  return value;
}
