# Let an AI help you

Copy a prompt into ChatGPT, Claude, Gemini or another assistant, and fill in the parts in `[ ]`.

**Before you paste anything:**

- Never give an AI, or anyone, a **private key, seed phrase, password or API key**. This project never needs the first three.
- Check every address in the answer against your own. An AI can invent an address that looks right.
- Remove your email first if you do not want to share it.

## 1. Write my settings

```
I use the "On-Chain Email Alerter", a Google Apps Script file called Code.gs.
Write only the WALLETS block for me, ready to paste, in exactly this format:

var WALLETS = [
  {
    name: "My first wallet",
    address: "0x...",
    chains: ["ethereum", "bsc", "base"],
    coins: "all",
    minUsd: 100,
    direction: "both"
  }
];

Rules:
- address: one wallet in quotes, or several like ["0x...", "0x..."].
- chains: only "ethereum", "bsc" (BNB Chain) and "base" exist.
- coins: "all", or a list of coin contract addresses like ["0x..."]. Never coin names.
  A coin has a different contract address on each chain, so make one alert per chain when I choose coins.
- minUsd: a number without quotes. direction: "both", "in" or "out".
- Use only the addresses I give you. If one is missing, ask me. Do not guess an address.

What I want to watch, in my own words:
[For example: wallet 0x... on BNB Chain, everything above $500. Wallet 0x... on Ethereum, only when it sends coin 0x...]
```

## 2. Guide me through the setup

```
Guide me through setting up the "On-Chain Email Alerter" from this guide: [paste the text of README.md, or its link]
I have never used Google Apps Script. Give me one step at a time and wait until I say "done".
Never ask me for a password, private key, seed phrase or API key.
```

## 3. Explain an error

```
I use the "On-Chain Email Alerter" (Google Apps Script, Code.gs).
I ran the function: [start / status / testEmail]
This is what the log says:
[paste the log]

These are my settings:
[paste the WALLETS block]

Tell me in simple words what is wrong and give me the corrected settings block.
Change only the settings at the top, not the code below them.
```

## 4. Add another network

```
Here is Code.gs of the "On-Chain Email Alerter": [paste the file as you downloaded it, without your email and wallets]
Add the network [for example Polygon] to CHAINS by following the comments above it.
- Look up the current values, do not rely on memory: chain id, block explorer, CoinGecko platform id, DexScreener
  chain name, wrapped coin contract, and the real average seconds per block.
- Find at least two free RPC sources that allow eth_getLogs, and one that allows it without a contract address.
  Tell me how to test each one before I use it.
- Set confirm to about 5 to 10 seconds of blocks, and overlap to about 15 seconds of blocks.
- Change nothing else, keep ES5 syntax (var, function), and list what you could not verify.
```

## 5. Change how it works

```
Here is Code.gs of the "On-Chain Email Alerter" and its test file test/test.js: [paste both, without your email and wallets]
I want this change: [describe it]
Make the smallest change that does it, add a test for it to test/test.js, and explain it in simple words.
Keep these limits: 20,000 web requests, 90 minutes of running time and about 100 emails a day, 9 KB per saved property.
```
