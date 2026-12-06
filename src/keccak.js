// Minimal Keccak-256 implementation (original Keccak padding, not NIST SHA3).
// Starknet selectors are the low 250 bits of keccak256(entrypoint_name).
// Implemented with BigInt lanes so the proof of concept needs no dependencies
// and runs identically in Node and in the browser.

const MASK64 = (1n << 64n) - 1n;
const RATE_BYTES = 136; // Keccak-256 rate: 1088 bits.

const ROUND_CONSTANTS = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an,
  0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an,
  0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n,
  0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n,
  0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

// Rotation offsets r[x][y].
const ROTATION = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];

function rotateLeft(value, shift) {
  if (shift === 0) return value & MASK64;
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & MASK64;
}

function keccakF1600(state) {
  for (let round = 0; round < 24; round += 1) {
    // Theta
    const c = [];
    const d = [];
    for (let x = 0; x < 5; x += 1) {
      c[x] =
        state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x += 1) {
      d[x] = c[(x + 4) % 5] ^ rotateLeft(c[(x + 1) % 5], 1);
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        state[x + 5 * y] ^= d[x];
      }
    }

    // Rho and Pi
    const b = new Array(25).fill(0n);
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotateLeft(
          state[x + 5 * y],
          ROTATION[x][y],
        );
      }
    }

    // Chi
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        state[x + 5 * y] =
          b[x + 5 * y] ^
          (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]);
        state[x + 5 * y] &= MASK64;
      }
    }

    // Iota
    state[0] ^= ROUND_CONSTANTS[round];
  }
}

function absorbBlock(state, block) {
  for (let i = 0; i < block.length; i += 1) {
    const lane = Math.floor(i / 8);
    const shift = BigInt((i % 8) * 8);
    state[lane] ^= BigInt(block[i]) << shift;
  }
  keccakF1600(state);
}

export function keccak256Bytes(input) {
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  const state = new Array(25).fill(0n);

  let offset = 0;
  while (offset + RATE_BYTES <= bytes.length) {
    absorbBlock(state, bytes.subarray(offset, offset + RATE_BYTES));
    offset += RATE_BYTES;
  }

  const finalBlock = new Uint8Array(RATE_BYTES);
  finalBlock.set(bytes.subarray(offset));
  finalBlock[bytes.length - offset] ^= 0x01; // Keccak domain separation.
  finalBlock[RATE_BYTES - 1] ^= 0x80;
  absorbBlock(state, finalBlock);

  const output = new Uint8Array(32);
  for (let i = 0; i < output.length; i += 1) {
    const lane = Math.floor(i / 8);
    const shift = BigInt((i % 8) * 8);
    output[i] = Number((state[lane] >> shift) & 0xffn);
  }
  return output;
}

export function bytesToHex(bytes) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function keccak256Hex(input) {
  return bytesToHex(keccak256Bytes(input));
}

const SELECTOR_MASK = (1n << 250n) - 1n;

export function selectorFromName(name) {
  const digest = BigInt(`0x${keccak256Hex(name)}`);
  return `0x${(digest & SELECTOR_MASK).toString(16)}`;
}
