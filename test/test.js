// Runs Code.gs against a simulated Google and simulated blockchains. No install needed: node test/test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const addr = b => "0x" + b.repeat(20), hex = n => "0x" + n.toString(16), pad = a => "0x" + "0".repeat(24) + a.slice(2);
const ME = addr("a1"), OTHER = addr("11"), SWAP = addr("22"), COIN = addr("c1"), COIN2 = addr("c2"), JUNK = addr("bb");
const CONFIRM = {bsc: 8, ethereum: 2, base: 30}, WETH = /0xbb4c|0xc02a|0x4200/;

// ---- the simulated world
let clock = Date.UTC(2030, 0, 1, 12, 0), props, triggers, mails, quota, head, logs, coinState, blocks, down, priceDown, requests, urls;
function reset() {
  props = {}; triggers = []; mails = []; quota = 100; logs = []; blocks = {}; down = []; priceDown = false; requests = 0; urls = [];
  head = {bsc: 10000, ethereum: 5000, base: 20000};
  coinState = {bsc: [[0, 10n ** 18n, 5]], ethereum: [[0, 0n, 0]], base: [[0, 10n ** 18n, 1]]};
}
let id = 0;
function transfer(chain, block, from, to, amount, coin, tx) {
  logs.push({chain, address: coin || COIN, topics: [TRANSFER, pad(from), pad(to)], blockNumber: hex(block), logIndex: hex(++id),
    data: "0x" + (BigInt(Math.round(amount * 1e6)) * 10n ** 12n).toString(16).padStart(64, "0"),
    blockTimestamp: hex(Math.floor(clock / 1000)), transactionHash: tx || "0x" + id.toString(16).padStart(12, "0") + "0".repeat(52)});
}
function text(s) {
  const b = Buffer.from(s);
  return "0x" + "20".padStart(64, "0") + b.length.toString(16).padStart(64, "0") + b.toString("hex").padEnd(64, "0");
}
function answer(url, q) {
  const chain = /bsc|bnb/.test(url) ? "bsc" : /base/.test(url) ? "base" : "ethereum", p = q.params;
  const ok = result => ({id: q.id, result}), no = message => ({id: q.id, error: {message}});
  const at = n => coinState[chain].filter(x => x[0] <= n).pop();
  switch (q.method) {
    case "eth_blockNumber": return ok(hex(head[chain] + CONFIRM[chain]));
    case "eth_getBalance": return ok(hex(p[0] === ME ? at(parseInt(p[1]))[1] : 0n));
    case "eth_getTransactionCount": return ok(hex(at(parseInt(p[1]))[2]));
    case "eth_getBlockByNumber": return ok({timestamp: hex(Math.floor(clock / 1000)), transactions: blocks[parseInt(p[0])] || []});
    case "eth_getTransactionReceipt": return ok({status: "0x1", gasUsed: hex(21000), effectiveGasPrice: hex(1e9)});
    case "eth_call":
      assert(p[0].to !== JUNK, "junk coins must never be asked for their name");
      return ok({"0x313ce567": "0x12", "0x95d89b41": text("GOOD"), "0x06fdde03": text("Good\n Coin")}[p[0].data]);
  }
  const from = parseInt(p[0].fromBlock), to = parseInt(p[0].toBlock);
  if (!p[0].address && /publicnode/.test(url)) return no("Please specify an address");
  if (/mykey/.test(url) && to - from + 1 > 100) return no("limited to 100 blocks");
  return ok(logs.filter(l => l.chain === chain && parseInt(l.blockNumber) >= from && parseInt(l.blockNumber) <= to &&
    (!p[0].address || p[0].address.includes(l.address)) &&
    p[0].topics.every((f, i) => f == null || (Array.isArray(f) ? f.includes(l.topics[i]) : f === l.topics[i]))));
}
const reply = (code, o) => ({getResponseCode: () => code, getContentText: () => JSON.stringify(o)});
function fetch(q) {
  requests++; urls.push(q.url);
  if (down.some(d => q.url.includes(d))) throw new Error("Address unavailable: " + q.url);
  if (q.url.includes("binance.com")) return reply(200, {data: []});
  if (q.url.includes("coingecko")) {
    if (priceDown) return reply(429, {status: {error_code: 429}});
    const a = q.url.match(/addresses=(0x\w+)/)[1];
    return reply(200, a === JUNK ? {} : {[a]: {usd: WETH.test(a) ? 600 : 1}});
  }
  // junk with a faked price in a big pool must still be ignored
  if (q.url.includes("dexscreener")) return reply(200, q.url.includes(JUNK) ? [{baseToken: {address: JUNK}, priceUsd: "9", liquidity: {usd: 9e6}}] : []);
  const b = JSON.parse(q.payload);
  return reply(200, b.map(x => answer(q.url, x)).reverse());
}

// ---- the simulated Google
class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } }
const store = {
  getProperties: () => ({...props}), getProperty: k => props[k] ?? null, deleteProperty: k => delete props[k],
  setProperty: (k, v) => { props[k] = String(v); },
  setProperties: o => { for (const k in o) { assert(typeof o[k] === "string", k); assert(Buffer.byteLength(k + o[k]) < 9000, k + " is too big"); props[k] = o[k]; } }
};
function load(settings) {
  const cache = {};
  const g = {
    console: {log() {}}, Date: FakeDate, PropertiesService: {getScriptProperties: () => store},
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
    CacheService: {getScriptCache: () => ({get: k => cache[k] && cache[k][1] > clock ? cache[k][0] : null, put: (k, v, s) => { cache[k] = [v, clock + s * 1000]; }})},
    ScriptApp: {getProjectTriggers: () => triggers.slice(), deleteTrigger: t => { triggers = triggers.filter(x => x !== t); },
      newTrigger: f => ({timeBased: () => ({everyMinutes: () => ({create: () => triggers.push({getHandlerFunction: () => f})})})})},
    MailApp: {sendEmail: m => { quota--; mails.push(m); }, getRemainingDailyQuota: () => quota},
    UrlFetchApp: {fetchAll: a => a.map(fetch), fetch: (u, q) => fetch(q)}
  };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "Code.gs"), "utf8"), g);
  Object.assign(g, {EMAIL: "me@example.com"}, settings);
  return g;
}
const all = {name: "Whale", address: ME, chains: ["bsc", "ethereum", "base"], coins: "all", minUsd: 1};
let g;
function minutes(n) { // let time pass and return the new emails
  const before = mails.length;
  for (let i = 0; i < n; i++) { clock += 60000; head.bsc += 133; head.ethereum += 5; head.base += 300; g.tick(); }
  return mails.slice(before);
}
const subjects = m => m.map(x => x.subject);
function begin(wallets, extra) { reset(); g = load({WALLETS: wallets, ...extra}); g.start(); mails = []; }
const tests = {
  "the file as downloaded explains what to fill in"() {
    reset();
    const raw = load({EMAIL: "PUT_YOUR_EMAIL_HERE"});
    assert.throws(() => raw.start(), /EMAIL: put your email[\s\S]*is not a wallet address/);
    assert.equal(triggers.length, 0);
  },
  "wrong settings are named one by one"() {
    reset();
    g = load({WALLETS: [{name: "X", address: ME, chains: ["solana"], coins: ["USDT"], direction: "up", minUsd: "lots"}]});
    assert.throws(() => g.start(), /unknown chain "solana"/); assert.throws(() => g.start(), /not "usdt"/);
    assert.throws(() => g.start(), /direction must be/); assert.throws(() => g.start(), /minUsd must be/);
  },
  "start, status, stop and the test email"() {
    reset(); g = load({WALLETS: [all]}); g.start(); g.start();
    assert.equal(triggers.length, 1);
    assert(/alerter is ON/.test(mails[0].subject) && /Problems: none/.test(mails[0].body), mails[0].body);
    g.testEmail(); assert(/^\[TEST\]/.test(mails.pop().subject));
    assert(/Alerter: ON/.test(g.status())); g.stop(); assert(/Alerter: OFF/.test(g.status()));
  },
  "a quiet day stays inside Google's limits"() {
    begin([all]); requests = 0;
    assert.deepEqual(minutes(60), []);
    assert(requests * 24 < 14000, "requests a day: " + requests * 24);
  },
  "one email per transfer on every chain, no repeats"() {
    begin([all]);
    for (const c of ["bsc", "ethereum", "base"]) transfer(c, head[c] + 3, OTHER, ME, 500);
    const m = minutes(3);
    assert.equal(m.length, 3, subjects(m).join());
    assert(m.some(x => /Network: Base/.test(x.body) && /basescan\.org\/tx\//.test(x.body)));
    assert.equal(m[0].subject, "Whale: 500 GOOD ($500.00): 0x1111...1111 -> Whale (0xa1a)");
    assert.deepEqual(minutes(5), []);
  },
  "small transfers, junk coins and other directions are ignored"() {
    begin([{...all, minUsd: 100, direction: "out"}]);
    transfer("bsc", head.bsc + 5, ME, OTHER, 50); transfer("bsc", head.bsc + 5, OTHER, ME, 900);
    transfer("bsc", head.bsc + 5, ME, OTHER, 5000, JUNK); transfer("bsc", head.bsc + 5, ME, OTHER, 200);
    assert.deepEqual(subjects(minutes(2)), ["Whale: 200 GOOD ($200.00): Whale (0xa1a) -> 0x1111...1111"]);
  },
  "chosen coins only, several wallets, labels"() {
    const second = addr("a2");
    begin([{name: "Team", address: [ME, second], chains: ["ethereum"], coins: [COIN2]}], {LABELS: {[OTHER.toUpperCase().replace("0X", "0x")]: "Exchange"}});
    transfer("ethereum", head.ethereum + 1, second, OTHER, 5, COIN); transfer("ethereum", head.ethereum + 1, second, OTHER, 7, COIN2);
    assert.deepEqual(subjects(minutes(2)), ["Team: 7 GOOD ($7.00): Team (0xa2a) -> Exchange (0x111)"]);
  },
  "both sides of a swap come in one email"() {
    begin([all]);
    const tx = "0x" + "7".repeat(64);
    transfer("bsc", head.bsc + 5, ME, SWAP, 50, COIN, tx); transfer("bsc", head.bsc + 5, SWAP, ME, 25, COIN2, tx);
    assert.deepEqual(subjects(minutes(2)), ["Whale: OUT 50 GOOD ($50.00) + IN 25 GOOD ($25.00)"]);
  },
  "plain BNB is seen, gas alone is not"() {
    begin([all]);
    const gas = 21000n * 10n ** 9n, b = head.bsc + 70;
    blocks[b] = [{from: ME, to: OTHER, hash: "0x" + "5".repeat(64), value: hex(5n * 10n ** 17n), gasPrice: "0x1"}];
    coinState.bsc.push([b, 10n ** 18n - 5n * 10n ** 17n - gas, 6]);
    assert.deepEqual(subjects(minutes(2)), ["Whale: 0.5 BNB ($300.00): Whale (0xa1a) -> 0x1111...1111"]);
    const c = head.bsc + 20;
    blocks[c] = [{from: ME, to: SWAP, hash: "0x" + "6".repeat(64), value: "0x0", gasPrice: "0x1"}];
    coinState.bsc.push([c, 5n * 10n ** 17n - 2n * gas, 7]);
    assert.deepEqual(minutes(2), []);
  },
  "many new coins at once: every one arrives"() {
    begin([all]);
    for (let i = 0; i < 30; i++) transfer("bsc", head.bsc + 5, OTHER, ME, 100, "0x" + (0xd000 + i).toString(16).padStart(40, "0"));
    const m = minutes(15), n = m.reduce((a, x) => a + (x.body.match(/^Value:/gm) || []).length, 0);
    assert.equal(n, 30); assert(!Object.keys(props).some(k => /^wait:/.test(k)));
  },
  "price source down: wait, then deliver"() {
    begin([all]); priceDown = true; transfer("bsc", head.bsc + 5, OTHER, ME, 70);
    assert.deepEqual(minutes(5), []); priceDown = false;
    assert.equal(minutes(2).length, 1);
  },
  "every source down for an hour: one warning, nothing lost"() {
    begin([all]);
    down = ["blockmachine", "nownodes", "pocket", "48.club", "sentio", "1rpc", "publicnode", "mevblocker", "flashbots", "nodeflare", "blockpi", "base.org"];
    transfer("bsc", head.bsc + 30, OTHER, ME, 62);
    const m = minutes(60);
    assert(m.length >= 1 && m.length <= 2 && m.every(x => /cannot see/.test(x.subject)), subjects(m).join());
    down = [];
    const back = subjects(minutes(20));
    assert(back.some(x => /62 GOOD/.test(x)) && back.some(x => /working again/.test(x)) && !back.some(x => /skipped/.test(x)), back.join());
  },
  "your own API key is asked first, stays secret, and has a fallback"() {
    begin([all]);
    for (const c of ["BSC", "ETHEREUM", "BASE"]) props["RPC_" + c] = "https://" + c.toLowerCase() + ".mykey.example/SECRET123";
    urls = []; transfer("base", head.base + 5, OTHER, ME, 40);
    assert.equal(minutes(3).length, 1);
    assert(!urls.some(u => /publicnode|blockmachine/.test(u)), "public sources are not needed");
    assert(/Your own API keys: BNB Chain, Ethereum, Base/.test(g.status()));
    down = ["mykey"]; transfer("bsc", head.bsc + 5, OTHER, ME, 41);
    assert.equal(minutes(4).length, 1, "falls back to public sources");
    down = ["example", "http"]; const m = minutes(30);
    assert(m.length >= 1); assert(!JSON.stringify(m).includes("SECRET123") && !g.status().includes("SECRET123"), "the key must never be shown");
  },
  "Google's daily limit: one email, rest, then go on"() {
    begin([all]);
    const real = g.UrlFetchApp.fetchAll; let tries = 0;
    g.UrlFetchApp.fetchAll = a => { tries += a.length; throw new Error("Service invoked too many times for one day: urlfetch."); };
    const m = minutes(30);
    assert.deepEqual(subjects(m), ["Alerter paused: Google's daily limit reached"]); assert(tries < 10, "tries: " + tries);
    g.UrlFetchApp.fetchAll = real; transfer("bsc", head.bsc + 5, OTHER, ME, 80);
    assert(subjects(minutes(45)).some(x => /80 GOOD/.test(x)));
  },
  "a burst is one email"() {
    begin([all]);
    for (let i = 0; i < 9; i++) transfer("bsc", head.bsc + 5, OTHER, ME, 10 + i);
    assert.deepEqual(subjects(minutes(2)), ["Whale: 9 transfers"]);
  },
  "removing a wallet forgets it"() {
    begin([all, {...all, name: "Old", address: OTHER}]);
    assert(Object.keys(props).some(k => k.endsWith(OTHER)));
    g.WALLETS = [all]; minutes(3);
    assert(!Object.keys(props).some(k => k.endsWith(OTHER)));
  }
};
for (const name in tests) { tests[name](); console.log("ok  " + name); }
console.log("\nAll " + Object.keys(tests).length + " tests passed");
