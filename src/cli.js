#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import {
  explainInvokeCalldata,
  explainTransaction,
  formatExplanation,
} from "./explainer.js";

function usage() {
  return [
    "Usage: node src/cli.js <fixture-or-transaction.json> [--lang en|id] [--json]",
    "",
    "The JSON file may be a Starknet RPC transaction object with a calldata",
    "field, or a bare calldata array. No network access is used.",
  ].join("\n");
}

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const langIndex = args.indexOf("--lang");
const lang = langIndex >= 0 ? args[langIndex + 1] : "en";
const asJson = args.includes("--json");

if (!file || args.includes("--help") || args.includes("-h")) {
  console.log(usage());
  process.exit(file ? 0 : 1);
}
if (!["en", "id"].includes(lang)) {
  console.error(`Unsupported language: ${lang}`);
  process.exit(1);
}

const input = JSON.parse(await readFile(file, "utf8"));
const result = Array.isArray(input)
  ? explainInvokeCalldata(input, { lang })
  : explainTransaction(input, { lang });

console.log(asJson ? JSON.stringify(result, null, 2) : formatExplanation(result));
