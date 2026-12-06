# Multicall Safety Lens

Multicall Safety Lens is an offline, dependency-free proof of concept that
decodes Starknet account multicall calldata and explains it in plain English
or Bahasa Indonesia.

Starknet accounts can bundle several contract calls into one atomic
transaction. That is convenient, but a new user may see only a wallet prompt
and a list of felt252 values. This tool breaks the bundle back into individual
calls, recognises common token entrypoints, and flags patterns such as
unlimited approvals, approval-for-all, contract upgrades, `transfer_from`,
and unknown functions.

## What works today

- Decodes the current self-contained Starknet call encoding.
- Decodes the legacy Cairo 0 call-array encoding.
- Computes Starknet selectors locally as the low 250 bits of
  `keccak256(entrypoint_name)`.
- Recognises `transfer`, `approve`, `transfer_from` / `transferFrom`,
  `increase_allowance`, `decrease_allowance`, `set_approval_for_all` /
  `setApprovalForAll`, `upgrade`, and `replace_class`.
- Explains decoded calls in English and Bahasa Indonesia.
- Assigns a low, medium, or high risk level with explicit reasons.
- Runs as a Node library, a CLI, and a static browser demo.
- Uses no network access, wallet, private key, seed phrase, API key, or
  personal data. Fixtures use synthetic addresses.

## Run the tests

Requires Node.js 20 or newer. There are no dependencies to install.

```bash
npm test
```

## Run the CLI demo

Indonesian:

```bash
npm run demo
```

English:

```bash
npm run demo:en
```

Explain another RPC transaction object or bare calldata array:

```bash
node src/cli.js path/to/transaction.json --lang id
node src/cli.js path/to/transaction.json --lang en --json
```

The input JSON may be:

1. a Starknet RPC transaction object with a `calldata` field; or
2. a bare array of felt252 values representing account execute calldata.

## Run the browser demo

Serve the project root with any static file server, then open
`/public/index.html`. For example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000/public/index.html`.

The page decodes locally in the browser and sends nothing anywhere.

## Library usage

```js
import { explainTransaction } from "./src/explainer.js";

const result = explainTransaction(transaction, { lang: "id" });
console.log(result.summary);
console.log(result.riskLevel, result.risks);
```

## Current limits

This is a proof of concept, not a wallet security guarantee.

- It does not fetch a transaction by hash yet.
- It does not resolve token symbols, decimals, contract names, or ABIs yet.
- Unknown functions are reported as unknown rather than guessed.
- Amounts are shown in token base units.
- A low risk result means only that this small rule set found no known
  high-risk pattern. It does not prove that a transaction is safe.

## AI-assisted development

Development is AI-assisted. The maintainer remains responsible for reviewing,
testing, documenting, and maintaining the code.

## Licence

MIT. See [LICENSE](./LICENSE).
