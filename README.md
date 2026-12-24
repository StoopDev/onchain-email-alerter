# On-Chain Email Alerter

Get an email when a crypto wallet you follow moves coins.

It is one file that runs every minute **inside your own Google account**. It is free, there is no server to rent, and your computer can be off.

| | |
|---|---|
| **Cost** | Free |
| **Networks** | Ethereum, BNB Chain, Base |
| **You need** | A Google account and about 10 minutes |
| **You do not need** | Coding skills, a server, a paid API, or to connect a wallet |

It only **reads** public blockchain data. It never asks for a private key or seed phrase, and it cannot move funds.

## What an alert looks like

```
Subject: My first wallet: 25,000 USDC ($25,000.00): 0x1111...1111 -> My first wallet (0xabc)

From:    0x1111...1111
To:      My first wallet (0xabc)
Value:   25,000 USD Coin ($25,000.00)
Network: Ethereum
Time:    2026-12-24 01:15:23 UTC

View on Etherscan
```

## What it does

- Follows as many wallets as Google's free limits allow, grouped into named alerts.
- Watches every listed coin, or only the coins you choose.
- Includes plain ETH and BNB, not only tokens.
- Ignores junk coins that strangers send to wallets.
- Has a minimum dollar value and an in / out / both filter for each alert.
- Puts both sides of a swap in one email, and a burst of transfers in one email.
- Switches between several data sources, and tells you if it cannot see a network.
- Paces itself to stay inside Google's free daily limits.

---

## Set it up

### 1. Create the script

1. Sign in to the Google account that should **send** the alerts.
2. Open **https://script.google.com** and click **New project**.
3. Click **Untitled project** at the top and name it, for example `Wallet alerts`.
4. Open [`Code.gs`](Code.gs) in this repository and click **Copy raw file** (the two squares icon).
5. In the Google editor, click inside the code, select everything (`Ctrl+A`, or `Cmd+A` on a Mac) and paste.

### 2. Add your email and wallets

At the top of the file, change these two parts.

**Your email.** Keep the quotes:

```js
var EMAIL = "you@example.com";
```

**The wallets you want to watch.** Replace the example:

```js
var WALLETS = [
  {
    name: "My first wallet",
    address: "PUT_A_WALLET_ADDRESS_HERE",   // 0x and 40 characters
    chains: ["ethereum", "bsc", "base"],
    coins: "all",
    minUsd: 100,
    direction: "both"
  }
];
```

Then save with `Ctrl+S` or `Cmd+S`.

### 3. Switch it on

1. In the box next to **Debug**, choose **start**.
2. Click **Run**.
3. Google asks for permission: **Review permissions** → choose your account → **Advanced** → **Go to Wallet alerts (unsafe)** → **Allow**. If you see boxes to tick, tick them all.

Google shows the "unsafe" warning for every personal script that it has not reviewed. Here the script is your own copy. It asks to:

| Permission | Why |
|---|---|
| Send email as you | To send the alerts |
| Connect to an external service | To read blockchain data and prices |
| Run when you are not present | To check every minute |

You should now get an email called **On-chain alerter is ON**. If a setting is wrong, the log at the bottom says exactly which one.

### 4. Keep alerts out of Spam

The first emails often land in Spam. In Gmail:

1. Open the email in **Spam** and click **Report not spam**.
2. Open it again, click **⋮** → **Filter messages like these** → **Create filter**.
3. Tick **Never send it to Spam**. You can also tick **Apply the label** and make one called `Wallet Alerts`.

To check, choose **testEmail** in the box next to Debug and click **Run**.

---

## Settings

| Setting | What to write | Example |
|---|---|---|
| `name` | The name shown in your emails | `"Whale 1"` |
| `address` | One wallet, or several in `[ ]` | `"0x..."` or `["0x...", "0x..."]` |
| `chains` | Any of `"ethereum"`, `"bsc"`, `"base"` | `["bsc"]` |
| `coins` | `"all"`, or coin contract addresses in `[ ]` | `["0x..."]` |
| `minUsd` | Smallest transfer you care about, in dollars | `1000` |
| `direction` | `"both"`, `"in"` (received) or `"out"` (sent) | `"out"` |

**Several alerts** are separated by a comma:

```js
var WALLETS = [
  {
    name: "Whale 1",
    address: "0x...",
    chains: ["ethereum", "base"],
    coins: "all",
    minUsd: 5000,
    direction: "both"
  },
  {
    name: "Team wallets selling",
    address: ["0x...", "0x..."],
    chains: ["bsc"],
    coins: ["0x..."],        // only this coin
    minUsd: 1000,
    direction: "out"
  }
];
```

**`"all"` means every listed coin:** coins listed on CoinGecko or Binance Alpha, plus plain ETH and BNB. To follow a coin that is not listed yet, add its contract address to `coins`.

**A coin's contract address** is on its CoinGecko page, or on Etherscan, BscScan or BaseScan. The same coin has a different address on each network, so make one alert per network when you choose coins. Copy the address from a source you trust, because fake coins copy real names.

**Names for other wallets** (optional) make emails easier to read:

```js
var LABELS = {
  "0x...": "Exchange hot wallet",
};
```

## Everyday use

| I want to | Do this |
|---|---|
| Add, change or remove a wallet | Edit the top of the file and save. It is used from the next check. Run **status** to be sure there is no mistake. |
| See if it is working | Run **status** and read the log |
| Send a test email | Run **testEmail** |
| Switch it off | Run **stop** |
| Switch it on again | Run **start** |
| Remove it completely | Run **stop**, then delete the project |

New alerts start from now. Old transfers are not sent.

---

## Add your own free API key (recommended)

The script works without a key, using free public data sources. Those are shared by many people and are sometimes busy. Your own free key makes it more reliable, and leaves the public sources free for others. If your key stops working or runs out, the script goes back to the public sources by itself.

1. Make a free account with an RPC provider and create an endpoint for the network you want. The free plan must allow **at least 100 blocks per `eth_getLogs` request**. In December 2026, **Chainstack** (100 blocks) and **Ankr** (3,000 blocks, with a free key) did. The free plans of Alchemy (10 blocks) and QuickNode (5 blocks) were too small. Plans change, so check first.
2. Copy the **HTTPS URL** of the endpoint. It contains your key.
3. In the Google editor, click **Project Settings** (the gear) → **Script Properties** → **Add script property**.
4. Add one line for each network you have a key for, then save:

| Property | Value |
|---|---|
| `RPC_ETHEREUM` | your Ethereum HTTPS URL |
| `RPC_BSC` | your BNB Chain HTTPS URL |
| `RPC_BASE` | your Base HTTPS URL |

Run **status**. It lists the networks that use your key and never shows the key.

**Never put a key in `Code.gs`,** and never paste it into a chat, an issue or a screenshot.

---

## Honest limits

- **Speed:** BNB Chain is checked every minute, Ethereum and Base every 2 minutes. Expect an alert about 1 to 3 minutes after a transfer.
- **Email:** a normal Gmail account can send about 100 emails a day this way. Close to that limit, alerts are grouped every 15 minutes.
- **Google:** a free account gets about 90 minutes of running time and 20,000 web requests a day. The script paces itself. If Google still refuses, you get one email, and it tries again every hour.
- **Busy wallets:** do not follow an exchange hot wallet with `coins: "all"`. Choose a coin or a high `minUsd`.
- **It can miss transfers.** Free sources can be down. It retries and catches up, but after about 2 hours without data it skips ahead and emails you which blocks it skipped.
- **Not covered:** NFTs, Solana, Tron, Bitcoin and other networks. Junk filtering can hide a real coin that is not listed yet.
- **Prices are estimates.** A coin without a price is sent as "no price found", even below your minimum.

Do not use it as your only warning system for money you cannot afford to lose.

## Problems and fixes

| What you see | What to do |
|---|---|
| `Please fix your settings` | The next lines name each mistake. The usual ones are a missing comma, a missing quote, or an address that is not 0x and 40 characters. |
| `SyntaxError` | A quote, comma or bracket is missing near the line it names. |
| No **start** in the box | Save the file first. |
| Access blocked by an administrator | Work and school accounts can forbid scripts. Use a personal Google account. |
| No email at all | Look in Spam, then run **testEmail**. |
| `request limit reached` or `cannot see some transfers` | A public source is busy. It switches by itself. If it happens often, add your own API key. |
| `Alerter paused: Google's daily limit reached` | It continues by itself. Follow fewer wallets if it comes back. |
| Google emails you that the script failed | Run **status** and read the message. Usually a setting was changed by mistake. |

## Let an AI help you

You can set this up without reading any code. [`AI_HELP.md`](AI_HELP.md) has ready prompts for ChatGPT, Claude, Gemini or any other assistant: write your settings, explain an error, or add a network.

## Privacy

- Your email, wallets and keys stay in your own Google account. This project has no server and collects nothing.
- To check a wallet, the script sends its address to the data sources listed in `Code.gs`. Prices come from CoinGecko, DexScreener and Binance.
- Do not share your Google script project or publish your filled-in file. It shows your email and who you follow.

## How it works

```mermaid
flowchart LR
  A[Google timer, every minute] --> B[Read new transfers of your wallets]
  B --> C[Drop junk coins, get prices]
  C --> D[Apply your minimum and direction]
  D --> E[Send the email]
```

It remembers the last block it read on each network, so a late or failed check continues where the last one stopped.

## Add another network

Networks that work like Ethereum (Polygon, Arbitrum, Optimism and similar) can be added to `CHAINS` in `Code.gs`. Copy the `base` block and change every value. You need two or more free sources that allow `eth_getLogs`, and at least one that allows it without a contract address. Set `sec` to the real seconds per block: a wrong value makes the sources refuse. Only the three included networks have been tested.

## For developers

No dependencies. The tests run the real `Code.gs` against a simulated Google and simulated blockchains:

```
node test/test.js
```

Issues and pull requests are welcome. Please never include keys, your email or your wallet list.

## Disclaimer

For information only, not financial advice. Provided as is, without warranty. It is not connected to Google, Binance, CoinGecko or any other company named here. Watch public data responsibly, and do not use it to harass anyone.

## License

[MIT](LICENSE)
