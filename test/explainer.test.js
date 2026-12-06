import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  decodeInvokeCalldata,
  explainInvokeCalldata,
  explainTransaction,
} from "../src/explainer.js";
import { keccak256Hex, selectorFromName } from "../src/keccak.js";

async function fixture(name) {
  return JSON.parse(
    await readFile(new URL(`../fixtures/${name}`, import.meta.url), "utf8"),
  );
}

test("keccak256 matches the empty-string vector", () => {
  assert.equal(
    keccak256Hex(""),
    "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
  );
});

test("Starknet selectors use the low 250 bits of keccak256(name)", () => {
  assert.equal(
    selectorFromName("approve"),
    "0x219209e083275171774dab1df80982e9df2096516f06319c5c6d71ae0a8480c",
  );
  assert.equal(
    selectorFromName("transfer"),
    "0x83afd3f4caedc6eebf44246fe54e38c95e3179a5ec9ea81740eca5b482d12e",
  );
});

test("decodes the current self-contained multicall encoding", async () => {
  const tx = await fixture("approve-and-swap.json");
  const decoded = decodeInvokeCalldata(tx.calldata);
  assert.equal(decoded.encoding, "new");
  assert.equal(decoded.calls.length, 2);
  assert.equal(decoded.calls[0].calldata[1], "0xf4240");
});

test("decodes the legacy Cairo 0 call-array encoding", async () => {
  const tx = await fixture("unlimited-approval-legacy.json");
  const decoded = decodeInvokeCalldata(tx.calldata);
  assert.equal(decoded.encoding, "legacy");
  assert.equal(decoded.calls.length, 1);
  assert.equal(decoded.calls[0].calldata.length, 3);
});

test("explains an approve plus unknown swap call in Indonesian", async () => {
  const tx = await fixture("approve-and-swap.json");
  const result = explainTransaction(tx, { lang: "id" });
  assert.equal(result.callCount, 2);
  assert.equal(result.calls[0].entrypoint, "approve");
  assert.match(result.calls[0].explanation, /Izinkan/);
  assert.match(result.calls[0].explanation, /1000000/);
  assert.equal(result.calls[1].entrypoint, null);
  assert.equal(result.riskLevel, "medium");
  assert.deepEqual(
    result.risks.map((risk) => risk.code),
    ["unknownFunction"],
  );
});

test("flags an unlimited approval as high risk in English", async () => {
  const tx = await fixture("unlimited-approval-legacy.json");
  const result = explainTransaction(tx, { lang: "en" });
  assert.equal(result.riskLevel, "high");
  assert.match(result.calls[0].explanation, /unlimited allowance/);
  assert.deepEqual(
    result.risks.map((risk) => risk.code),
    ["unlimitedApproval"],
  );
});

test("explains a plain transfer as low risk", async () => {
  const tx = await fixture("transfer.json");
  const result = explainTransaction(tx, { lang: "en" });
  assert.equal(result.calls[0].entrypoint, "transfer");
  assert.match(result.calls[0].explanation, /100000000/);
  assert.equal(result.riskLevel, "low");
  assert.equal(result.risks.length, 0);
});

test("rejects truncated calldata instead of guessing", () => {
  assert.throws(
    () => explainInvokeCalldata(["0x1", "0x123", "0x456", "0x3", "0x1"]),
    /Could not decode/,
  );
});

test("rejects felt values outside the Starknet field range", () => {
  assert.throws(
    () => decodeInvokeCalldata([`0x${(1n << 251n).toString(16)}`]),
    /out of range/,
  );
});
