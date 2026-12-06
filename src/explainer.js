import { selectorFromName } from "./keccak.js";

const FELT_LIMIT = 1n << 251n;
const U128_MAX = (1n << 128n) - 1n;
const U256_MAX = (1n << 256n) - 1n;

const KNOWN_ENTRYPOINT_NAMES = [
  "transfer",
  "approve",
  "transfer_from",
  "transferFrom",
  "increase_allowance",
  "decrease_allowance",
  "set_approval_for_all",
  "setApprovalForAll",
  "upgrade",
  "replace_class",
  "__execute__",
  "execute_calls",
  "validate_calls",
];

export const KNOWN_SELECTORS = new Map(
  KNOWN_ENTRYPOINT_NAMES.map((name) => [selectorFromName(name), name]),
);

const TEXT = {
  en: {
    summary: (count) =>
      count === 1
        ? "This transaction asks your Starknet account to make 1 contract call."
        : `This transaction asks your Starknet account to make ${count} contract calls in one atomic multicall.`,
    unknown: (selector, target) =>
      `Call an unrecognised function (${selector}) on ${target}. The explainer cannot tell what it will do.`,
    transfer: (recipient, amount) =>
      `Send ${amount} base units of the token at the target contract to ${recipient}.`,
    approve: (spender, amount) =>
      `Allow ${spender} to spend up to ${amount} base units of the token at the target contract.`,
    approveUnlimited: (spender) =>
      `Give ${spender} an unlimited allowance over the token at the target contract.`,
    transferFrom: (sender, recipient, amount) =>
      `Move ${amount} base units from ${sender} to ${recipient} using an existing allowance.`,
    increaseAllowance: (spender, amount) =>
      `Increase ${spender}'s allowance by ${amount} base units.`,
    decreaseAllowance: (spender, amount) =>
      `Decrease ${spender}'s allowance by ${amount} base units.`,
    setApprovalForAll: (operator, approved) =>
      approved
        ? `Give ${operator} approval for all assets covered by the target contract.`
        : `Remove ${operator}'s approval for all assets covered by the target contract.`,
    upgrade: () =>
      "Upgrade or replace contract logic. This can change what the contract is allowed to do.",
    genericKnown: (name, target) => `Call ${name} on ${target}.`,
    risks: {
      unlimitedApproval:
        "Unlimited approval: the spender may keep spending until the allowance is revoked.",
      approvalForAll:
        "Approval for all: the operator may move every covered asset.",
      unknownFunction:
        "Unknown function: verify the contract and function in an explorer before signing.",
      transferFrom:
        "transfer_from spends from an account using an allowance; check the sender and recipient carefully.",
      manyCalls:
        "Many calls are bundled together; review every call, not only the first one.",
      upgrade:
        "Contract upgrade call: only sign if you trust the new implementation.",
      largeApproval:
        "Very large approval amount; consider approving only the amount needed.",
    },
    noRisks: "No high-risk pattern was detected by this proof of concept.",
  },
  id: {
    summary: (count) =>
      count === 1
        ? "Transaksi ini meminta akun Starknet Anda melakukan 1 panggilan kontrak."
        : `Transaksi ini meminta akun Starknet Anda melakukan ${count} panggilan kontrak dalam satu multicall atomik.`,
    unknown: (selector, target) =>
      `Memanggil fungsi yang tidak dikenali (${selector}) pada ${target}. Penjelas ini tidak bisa memastikan akibatnya.`,
    transfer: (recipient, amount) =>
      `Kirim ${amount} satuan terkecil token pada kontrak tujuan ke ${recipient}.`,
    approve: (spender, amount) =>
      `Izinkan ${spender} membelanjakan sampai ${amount} satuan terkecil token pada kontrak tujuan.`,
    approveUnlimited: (spender) =>
      `Beri ${spender} izin belanja tanpa batas atas token pada kontrak tujuan.`,
    transferFrom: (sender, recipient, amount) =>
      `Pindahkan ${amount} satuan terkecil dari ${sender} ke ${recipient} memakai izin yang sudah ada.`,
    increaseAllowance: (spender, amount) =>
      `Tambah izin belanja ${spender} sebesar ${amount} satuan terkecil.`,
    decreaseAllowance: (spender, amount) =>
      `Kurangi izin belanja ${spender} sebesar ${amount} satuan terkecil.`,
    setApprovalForAll: (operator, approved) =>
      approved
        ? `Beri ${operator} izin atas semua aset yang dicakup kontrak tujuan.`
        : `Cabut izin ${operator} atas semua aset yang dicakup kontrak tujuan.`,
    upgrade: () =>
      "Upgrade atau ganti logika kontrak. Ini bisa mengubah apa yang boleh dilakukan kontrak.",
    genericKnown: (name, target) => `Panggil ${name} pada ${target}.`,
    risks: {
      unlimitedApproval:
        "Approval tanpa batas: penerima izin bisa terus membelanjakan sampai izin dicabut.",
      approvalForAll:
        "Approval untuk semua: operator bisa memindahkan semua aset yang dicakup.",
      unknownFunction:
        "Fungsi tidak dikenali: periksa kontrak dan fungsinya di explorer sebelum tanda tangan.",
      transferFrom:
        "transfer_from membelanjakan dari akun memakai allowance; periksa pengirim dan penerima dengan teliti.",
      manyCalls:
        "Banyak panggilan digabung jadi satu; periksa semuanya, bukan hanya yang pertama.",
      upgrade:
        "Panggilan upgrade kontrak: tanda tangan hanya jika Anda percaya implementasi barunya.",
      largeApproval:
        "Nominal approval sangat besar; pertimbangkan hanya menyetujui jumlah yang dibutuhkan.",
    },
    noRisks: "Tidak ada pola berisiko tinggi yang terdeteksi proof of concept ini.",
  },
};

function normaliseLang(lang) {
  return lang === "id" ? "id" : "en";
}

export function toFelt(value) {
  let felt;
  if (typeof value === "bigint") felt = value;
  else if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`Unsafe numeric felt value: ${value}`);
    }
    felt = BigInt(value);
  } else if (typeof value === "string") {
    felt = BigInt(value);
  } else {
    throw new Error(`Unsupported felt value: ${String(value)}`);
  }
  if (felt < 0n || felt >= FELT_LIMIT) {
    throw new Error(`Felt value out of range: ${value}`);
  }
  return felt;
}

export function feltToHex(value) {
  return `0x${toFelt(value).toString(16)}`;
}

function feltArray(values) {
  if (!Array.isArray(values)) throw new Error("Calldata must be an array");
  return values.map(toFelt);
}

function parseNewEncoding(felts) {
  const count = Number(felts[0]);
  if (!Number.isSafeInteger(count) || count < 0 || count > 10_000) {
    throw new Error("Invalid call count");
  }
  const calls = [];
  let cursor = 1;
  for (let i = 0; i < count; i += 1) {
    if (cursor + 2 >= felts.length) throw new Error("Truncated call header");
    const to = felts[cursor];
    const selector = felts[cursor + 1];
    const dataLength = Number(felts[cursor + 2]);
    cursor += 3;
    if (!Number.isSafeInteger(dataLength) || dataLength < 0) {
      throw new Error("Invalid calldata length");
    }
    if (cursor + dataLength > felts.length) {
      throw new Error("Truncated call calldata");
    }
    calls.push({
      to: feltToHex(to),
      selector: feltToHex(selector),
      calldata: felts.slice(cursor, cursor + dataLength).map(feltToHex),
    });
    cursor += dataLength;
  }
  if (cursor !== felts.length) throw new Error("Trailing felts after calls");
  return calls;
}

function parseLegacyEncoding(felts) {
  const count = Number(felts[0]);
  if (!Number.isSafeInteger(count) || count < 0 || count > 10_000) {
    throw new Error("Invalid call count");
  }
  const headerEnd = 1 + count * 4;
  if (headerEnd >= felts.length) throw new Error("Truncated legacy call array");
  const totalCalldataLength = Number(felts[headerEnd]);
  if (
    !Number.isSafeInteger(totalCalldataLength) ||
    totalCalldataLength < 0 ||
    headerEnd + 1 + totalCalldataLength !== felts.length
  ) {
    throw new Error("Invalid legacy calldata length");
  }
  const concatenated = felts.slice(headerEnd + 1);
  const calls = [];
  for (let i = 0; i < count; i += 1) {
    const base = 1 + i * 4;
    const to = felts[base];
    const selector = felts[base + 1];
    const offset = Number(felts[base + 2]);
    const length = Number(felts[base + 3]);
    if (
      !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(length) ||
      offset < 0 ||
      length < 0 ||
      offset + length > concatenated.length
    ) {
      throw new Error("Invalid legacy calldata offset or length");
    }
    calls.push({
      to: feltToHex(to),
      selector: feltToHex(selector),
      calldata: concatenated.slice(offset, offset + length).map(feltToHex),
    });
  }
  return calls;
}

/**
 * Decode the calldata of a Starknet account __execute__ / execute_calls
 * invocation. Supports both the current self-contained call encoding and
 * the legacy Cairo 0 call-array encoding.
 */
export function decodeInvokeCalldata(values) {
  const felts = feltArray(values);
  if (felts.length === 0) throw new Error("Calldata is empty");
  const errors = [];
  for (const [encoding, parser] of [
    ["new", parseNewEncoding],
    ["legacy", parseLegacyEncoding],
  ]) {
    try {
      return { encoding, calls: parser(felts) };
    } catch (error) {
      errors.push(`${encoding}: ${error.message}`);
    }
  }
  throw new Error(`Could not decode Starknet invoke calldata (${errors.join("; ")})`);
}

function readU256(calldata, index) {
  if (index + 1 >= calldata.length) return null;
  const low = toFelt(calldata[index]);
  const high = toFelt(calldata[index + 1]);
  if (low > U128_MAX || high > U128_MAX) return null;
  return low + (high << 128n);
}

function shortAddress(address) {
  return address.length > 18
    ? `${address.slice(0, 10)}…${address.slice(-6)}`
    : address;
}

function explainCall(call, lang) {
  const t = TEXT[lang];
  const entrypoint = KNOWN_SELECTORS.get(call.selector) ?? null;
  const args = call.calldata;
  const risks = [];
  let explanation;

  switch (entrypoint) {
    case "transfer": {
      const amount = readU256(args, 1);
      explanation =
        args.length >= 3 && amount !== null
          ? t.transfer(shortAddress(args[0]), amount.toString())
          : t.genericKnown(entrypoint, shortAddress(call.to));
      break;
    }
    case "approve": {
      const amount = readU256(args, 1);
      if (args.length >= 3 && amount === U256_MAX) {
        explanation = t.approveUnlimited(shortAddress(args[0]));
        risks.push("unlimitedApproval");
      } else if (args.length >= 3 && amount !== null) {
        explanation = t.approve(shortAddress(args[0]), amount.toString());
        if (amount > 10n ** 30n) risks.push("largeApproval");
      } else {
        explanation = t.genericKnown(entrypoint, shortAddress(call.to));
      }
      break;
    }
    case "transfer_from":
    case "transferFrom": {
      const amount = readU256(args, 2);
      explanation =
        args.length >= 4 && amount !== null
          ? t.transferFrom(
              shortAddress(args[0]),
              shortAddress(args[1]),
              amount.toString(),
            )
          : t.genericKnown(entrypoint, shortAddress(call.to));
      risks.push("transferFrom");
      break;
    }
    case "increase_allowance": {
      const amount = readU256(args, 1);
      explanation =
        args.length >= 3 && amount !== null
          ? t.increaseAllowance(shortAddress(args[0]), amount.toString())
          : t.genericKnown(entrypoint, shortAddress(call.to));
      if (amount !== null && amount > 10n ** 30n) risks.push("largeApproval");
      break;
    }
    case "decrease_allowance": {
      const amount = readU256(args, 1);
      explanation =
        args.length >= 3 && amount !== null
          ? t.decreaseAllowance(shortAddress(args[0]), amount.toString())
          : t.genericKnown(entrypoint, shortAddress(call.to));
      break;
    }
    case "set_approval_for_all":
    case "setApprovalForAll": {
      const approved = args.length >= 2 && toFelt(args[1]) !== 0n;
      explanation =
        args.length >= 2
          ? t.setApprovalForAll(shortAddress(args[0]), approved)
          : t.genericKnown(entrypoint, shortAddress(call.to));
      if (approved) risks.push("approvalForAll");
      break;
    }
    case "upgrade":
    case "replace_class":
      explanation = t.upgrade();
      risks.push("upgrade");
      break;
    case null:
      explanation = t.unknown(call.selector, shortAddress(call.to));
      risks.push("unknownFunction");
      break;
    default:
      explanation = t.genericKnown(entrypoint, shortAddress(call.to));
  }

  return { ...call, entrypoint, explanation, riskCodes: risks };
}

export function explainCalls(calls, options = {}) {
  const lang = normaliseLang(options.lang);
  const t = TEXT[lang];
  const explained = calls.map((call) => explainCall(call, lang));
  const riskCodes = [...new Set(explained.flatMap((call) => call.riskCodes))];
  if (explained.length > 5) riskCodes.push("manyCalls");

  const highRisk = riskCodes.some((code) =>
    ["unlimitedApproval", "approvalForAll", "upgrade"].includes(code),
  );
  const riskLevel = highRisk ? "high" : riskCodes.length > 0 ? "medium" : "low";

  return {
    language: lang,
    callCount: explained.length,
    summary: t.summary(explained.length),
    riskLevel,
    risks: riskCodes.map((code) => ({ code, message: t.risks[code] })),
    riskSummary:
      riskCodes.length === 0
        ? t.noRisks
        : riskCodes.map((code) => t.risks[code]).join(" "),
    calls: explained,
  };
}

export function explainInvokeCalldata(values, options = {}) {
  const decoded = decodeInvokeCalldata(values);
  return { encoding: decoded.encoding, ...explainCalls(decoded.calls, options) };
}

export function explainTransaction(transaction, options = {}) {
  if (!transaction || typeof transaction !== "object") {
    throw new Error("Transaction must be an object");
  }
  const calldata = transaction.calldata ?? transaction.callData;
  if (!calldata) throw new Error("Transaction has no calldata field");
  return {
    type: transaction.type ?? null,
    version: transaction.version ?? null,
    senderAddress: transaction.sender_address ?? transaction.senderAddress ?? null,
    ...explainInvokeCalldata(calldata, options),
  };
}

export function formatExplanation(result) {
  const lines = [
    result.summary,
    `Risk / Risiko: ${result.riskLevel.toUpperCase()}`,
    result.riskSummary,
    "",
  ];
  result.calls.forEach((call, index) => {
    lines.push(
      `${index + 1}. ${call.entrypoint ?? "unknown"} → ${call.to}`,
      `   ${call.explanation}`,
    );
  });
  return lines.join("\n");
}
