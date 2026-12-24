/**
 * On-Chain Email Alerter
 * Emails you when the wallets you follow move coins on Ethereum, BNB Chain or Base.
 * Runs every minute inside your own Google account. Free, no server, no computer left on.
 *
 * QUICK START
 *   1. Fill in EMAIL and WALLETS below, then save (Ctrl+S or Cmd+S).
 *   2. Pick "start" in the box next to Debug, press Run and allow the permissions.
 *   3. You get an email that says the alerter is ON. Done.
 *
 * You can run these from the same box: start, stop, status, testEmail
 * Full guide: README.md
 */

// ================================================================ 1. YOUR EMAIL
// Alerts are sent TO this address, FROM the Google account that runs this script.
var EMAIL = "PUT_YOUR_EMAIL_HERE";

// ================================================================ 2. WALLETS TO WATCH
// Copy a { ... } block to add another alert. Keep the comma between blocks.
//   name       what you want to see in the email
//   address    one wallet "0x..." or several ["0x...", "0x..."]
//   chains     any of "ethereum", "bsc" (BNB Chain), "base"
//   coins      "all" = every listed coin plus plain ETH / BNB, junk coins ignored
//              or only the coins you choose, by contract address: ["0x...", "0x..."]
//   minUsd     ignore transfers worth less than this many dollars
//   direction  "both", "in" (received) or "out" (sent)
var WALLETS = [
  {
    name: "My first wallet",
    address: "PUT_A_WALLET_ADDRESS_HERE",
    chains: ["ethereum", "bsc", "base"],
    coins: "all",
    minUsd: 100,
    direction: "both"
  }
];

// ================================================================ 3. OPTIONAL
// Names for other wallets, so emails show "Exchange hot wallet" and not a short address.
var LABELS = {
  // "0x0000000000000000000000000000000000000001": "Exchange hot wallet",
};

// The sender name shown in your inbox.
var SENDER_NAME = "Wallet Alert";

// Your own free API key goes in Project Settings > Script Properties, NOT in this file.
// Names: RPC_ETHEREUM, RPC_BSC, RPC_BASE. See "Add your own free API key" in README.md.

// ================================================================ You do not need to change anything below
function start() {
  config_(); // stops here with a clear message if a setting is wrong
  stop();
  ScriptApp.newTrigger("tick").timeBased().everyMinutes(1).create();
  tick();
  var s = status();
  MailApp.sendEmail({to: EMAIL, name: SENDER_NAME, subject: "On-chain alerter is ON",
    body: "It now runs every minute in Google's cloud, even when your computer is off.\n\n" + s});
}

function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "tick") ScriptApp.deleteTrigger(t);
  });
  console.log("Stopped. Run start to switch it on again.");
}

function testEmail() {
  config_();
  var a = "0x" + "1".repeat(40), b = "0x" + "2".repeat(40);
  var m = mail_([{k: "t", r: "Test", c: "ethereum", h: "", s: Math.round(Date.now() / 1000), f: a, t: b, fn: "Sample wallet A",
    tn: "Sample wallet B", a: "1,000", p: "$1,000.00", y: "SAMPLE", n: "Sample Coin"}]);
  m.subject = "[TEST] " + m.subject;
  MailApp.sendEmail(m);
  console.log("Test email sent to " + EMAIL + ". Look in Spam too.");
}

function status() {
  var W = config_(), S = PropertiesService.getScriptProperties().getProperties();
  var on = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "tick"; });
  var problems = Object.keys(S).filter(function (k) { return k.indexOf("err:") === 0 && S[k]; })
    .map(function (k) { return "  " + k.slice(4) + " - " + S[k]; });
  var text = ["Alerter: " + (on ? "ON" : "OFF (run start)"),
    "Last check: " + (S.last ? Math.round((Date.now() - S.last) / 1000) + " seconds ago" : "never"),
    "Average check: " + (S.avg || "?") + " seconds (3 or less fits Google's free limit)",
    "Web requests today: " + (S.fcount || 0) + " of 20000"];
  if (S.quotaUntil > Date.now()) text.push("PAUSED: Google's daily limit was reached. It tries again by itself.");
  text.push("", "Watching:");
  W.rules.forEach(function (r) {
    text.push("  " + r.name + " | " + CHAINS[r.chain].name + " | " + (r.token || "every listed coin") + " | " +
      r.addrs.length + " wallet(s) | min $" + r.usd);
  });
  text.push("", "Your own API keys: " + (Object.keys(CHAINS).filter(function (c) { return S["RPC_" + c.toUpperCase()]; })
    .map(function (c) { return CHAINS[c].name; }).join(", ") || "none, using free public sources"));
  text.push("", "Problems: " + (problems.length ? "\n" + problems.join("\n") : "none"));
  text = text.join("\n");
  console.log(text);
  return text;
}

// Turns the settings above into rules, or explains what is wrong with them.
function config_() {
  var bad = [], labels = {}, rules = [], addr = /^0x[0-9a-f]{40}$/;
  function clean(a) { return String(a).trim().toLowerCase(); }
  function list(x) { return Array.isArray(x) ? x : [x]; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(EMAIL)) bad.push("EMAIL: put your email address between the quotes.");
  if (!Array.isArray(WALLETS) || !WALLETS.length) bad.push("WALLETS: add at least one wallet.");
  else WALLETS.forEach(function (w, i) {
    if (!w) return; // an extra comma
    var at = "WALLETS, alert " + (i + 1) + (w.name ? " (" + w.name + ")" : "") + ": ";
    var addrs = list(w.address).map(clean), all = w.coins === undefined || w.coins === "all";
    var coins = all ? [null] : list(w.coins).map(clean), chains = list(w.chains || Object.keys(CHAINS)).map(clean);
    var dir = clean(w.direction || "both"), min = Number(w.minUsd || 0);
    addrs.forEach(function (a) {
      if (!addr.test(a)) bad.push(at + "\"" + a + "\" is not a wallet address. It must be 0x and 40 characters.");
      else labels[a] = String(w.name || "Watched wallet");
    });
    if (!all) coins.forEach(function (a) {
      if (!addr.test(a)) bad.push(at + "coins must be \"all\" or contract addresses (0x and 40 characters), not \"" + a + "\".");
    });
    if (!coins.length) bad.push(at + "coins is empty. Use \"all\" or add contract addresses.");
    chains.forEach(function (c) {
      if (!CHAINS.hasOwnProperty(c)) bad.push(at + "unknown chain \"" + c + "\". Use " + Object.keys(CHAINS).join(", ") + ".");
    });
    if (["both", "in", "out"].indexOf(dir) < 0) bad.push(at + "direction must be both, in or out.");
    if (!(min >= 0)) bad.push(at + "minUsd must be a number, for example 100.");
    chains.forEach(function (c) { coins.forEach(function (t) {
      rules.push({name: String(w.name || "Watched wallet"), chain: c, token: t, addrs: addrs, dir: dir, usd: min});
    }); });
  });
  Object.keys(LABELS).forEach(function (a) {
    if (!addr.test(clean(a))) bad.push("LABELS: \"" + a + "\" is not a wallet address.");
    labels[clean(a)] = String(LABELS[a]);
  });
  if (bad.length) throw new Error("Please fix your settings:\n- " + bad.join("\n- "));
  return {labels: labels, rules: rules};
}

var TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
var ZERO = "0x" + "0".repeat(40);
// The networks. To add one, see "Add another network" in README.md.
//   sec = seconds per block, confirm = blocks to wait, overlap = blocks read twice so nothing is missed
//   main = data sources for chosen coins, any = sources that also allow "every coin" searches
//   max = most blocks per search, back = how many blocks back a source can still answer
var CHAINS = {
  bsc: {name: "BNB Chain", id: "56", scan: "BscScan", url: "https://bscscan.com", gecko: "binance-smart-chain",
    dex: "bsc", sec: 0.45, confirm: 8, overlap: 40, coin: "BNB", wrapped: "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c",
    main: [{u: "https://bsc-rpc.publicnode.com", max: 5000, back: 1e6}, {u: "https://rpc-bsc.48.club", max: 230, back: 230},
      {u: "https://1rpc.io/bnb", max: 49, back: 1e6}],
    any: [{u: "https://rpc-bsc.blockmachine.io", max: 5000, back: 9500}, {u: "https://bsc.api.pocket.network", max: 900, back: 1e6},
      {u: "https://bsc.rpc.sentio.xyz", max: 99, back: 1e6}, {u: "https://rpc-bsc.48.club", max: 230, back: 230},
      {u: "https://public-bsc.nownodes.io", max: 900, back: 1e6}, {u: "https://1rpc.io/bnb", max: 49, back: 1e6}]},
  ethereum: {name: "Ethereum", id: "1", scan: "Etherscan", url: "https://etherscan.io", gecko: "ethereum",
    dex: "ethereum", sec: 12, confirm: 2, overlap: 4, coin: "ETH", wrapped: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
    main: [{u: "https://ethereum-rpc.publicnode.com", max: 900, back: 1e6}, {u: "https://rpc.mevblocker.io", max: 900, back: 1e6}],
    any: [{u: "https://rpc.mevblocker.io", max: 900, back: 1e6}, {u: "https://rpc.flashbots.net", max: 900, back: 1e6},
      {u: "https://rpc-eth.blockmachine.io", max: 99, back: 9500}]},
  base: {name: "Base", id: "8453", scan: "BaseScan", url: "https://basescan.org", gecko: "base",
    dex: "base", sec: 0.2, confirm: 30, overlap: 60, coin: "ETH", wrapped: "0x4200000000000000000000000000000000000006",
    main: [{u: "https://base-rpc.publicnode.com", max: 5000, back: 1e6}, {u: "https://rpc-base.blockmachine.io", max: 5000, back: 9500}],
    any: [{u: "https://rpc-base.blockmachine.io", max: 5000, back: 9500}, {u: "https://rpc.nodeflare.app/base/public", max: 5000, back: 1e6},
      {u: "https://base.public.blockpi.network/v1/rpc/public", max: 900, back: 1e6}, {u: "https://mainnet.base.org", max: 900, back: 1e6}]}
};
var LATER = "left for the next check, to stay inside Google's daily limit";
var MIN = 60000, NONE = BigInt(0);

// ---------------------------------------------------------------- network
function hex_(n) { return "0x" + n.toString(16); }
function pad_(a) { return "0x" + "0".repeat(24) + a.slice(2); }

// Your own API key is asked first, then the public sources.
// shortcut: 100 blocks per search, the free limit of several providers; raise it if your plan allows more
function sources_(S, c, kind) {
  var own = String(S["RPC_" + c.toUpperCase()] || "").trim();
  return (/^https:\/\/\S+$/.test(own) ? [{u: own, max: 100, back: 1e6}] : []).concat(CHAINS[c][kind]);
}

// Google allows 20,000 web requests a day: about 13 a minute. Each check stays well under that.
var FETCH = {n: 0, cap: 14, quota: false};
function fetchAll_(reqs) {
  if (!reqs.length) return [];
  if (FETCH.quota || FETCH.n + reqs.length > FETCH.cap) {
    return reqs.map(function () { return {err: LATER}; });
  }
  FETCH.n += reqs.length;
  reqs.forEach(function (r) { r.muteHttpExceptions = true; });
  var res;
  try {
    res = UrlFetchApp.fetchAll(reqs);
  } catch (e) { // one dead site fails the whole group, so ask one by one, unless the daily limit is the reason
    var spare = FETCH.cap - FETCH.n, quota = /too many times/i.test(String(e));
    res = reqs.map(function (r) {
      if (quota || spare-- <= 0) return e;
      FETCH.n++;
      try { return UrlFetchApp.fetch(r.url, r); } catch (x) { return x; }
    });
  }
  return res.map(function (r) {
    if (!r.getResponseCode) {
      if (/too many times/i.test(String(r))) FETCH.quota = true;
      return {err: String(r).replace(/https?:\/\/\S+/g, "(address hidden)").slice(0, 120)}; // a URL can hold your API key
    }
    var t = r.getContentText(), j;
    try { j = JSON.parse(t); } catch (e) { return {err: "HTTP " + r.getResponseCode()}; }
    return {code: r.getResponseCode(), json: j};
  });
}

// jobs: [{u, calls: [[method, params]]}]. Gives {ok: [results]} or {err}. With soft, a failed call is {error}.
function rpc_(jobs) {
  var res = fetchAll_(jobs.map(function (j) {
    return {url: j.u, method: "post", contentType: "application/json", payload: JSON.stringify(j.calls.map(function (c, i) {
      return {jsonrpc: "2.0", id: i + 1, method: c[0], params: c[1]};
    }))};
  }));
  return res.map(function (r, k) {
    var host = jobs[k].u.split("/")[2] + ": ";
    if (r.err) return {err: host + r.err};
    if (!Array.isArray(r.json)) return {err: host + String((r.json.error || {}).message || "HTTP " + r.code).slice(0, 120)};
    var ok = [], err = "";
    r.json.forEach(function (x) {
      if (x.error || x.result === undefined || x.result === null) {
        var m = String((x.error || {}).message || "empty answer").slice(0, 120);
        if (jobs[k].soft) ok[x.id - 1] = {error: m}; else err = m;
      } else ok[x.id - 1] = x.result;
    });
    for (var i = 0; i < jobs[k].calls.length && !err; i++) if (ok[i] === undefined) err = "missing answer";
    return err ? {err: host + err} : {ok: ok};
  });
}

// ---------------------------------------------------------------- the check that runs every minute
function tick() {
  var W = config_(), lock = LockService.getScriptLock();
  if (!lock.tryLock(100)) return;
  var t0 = Date.now(), P = PropertiesService.getScriptProperties();
  try {
    var S = P.getProperties();
    // Google gives 90 minutes of running time a day. Spend 75 evenly so it never runs dry at night.
    var credit = Math.min(600, Number(S.credit || 300) + (t0 - Number(S.last || t0)) / 1000 * 75 / 1440);
    if (credit < 0) { P.setProperties({credit: String(credit - 0.5), last: String(t0)}); return; }
    var N = {last: String(t0)}, del = [], day = new Date(t0).toISOString().slice(0, 10);
    if (t0 < Number(S.quotaUntil || 0)) { P.setProperty("last", String(t0)); return; }
    // Keep pace with Google's 20,000 a day: up to 24 now, less if today's spending runs ahead
    var spent = S.fday === day ? Number(S.fcount || 0) : 0, mins = (t0 % 864e5) / MIN;
    FETCH = {n: 0, cap: Math.max(4, Math.min(24, Math.round(13 * mins + 1000 - spent))), quota: false};
    check_(W, S, N, del);
    N.fday = day;
    N.fcount = String((S.fday === day ? Number(S.fcount || 0) : 0) + FETCH.n);
    if (FETCH.quota) { // Google's daily limit is used up: rest for an hour instead of failing every minute
      N.quotaUntil = String(t0 + 60 * MIN);
      if (S.quotaDay !== day) {
        N.quotaDay = day;
        MailApp.sendEmail({to: EMAIL, name: SENDER_NAME, subject: "Alerter paused: Google's daily limit reached",
          body: "Google refused more web requests today. The alerter tries again every hour and catches up on missed blocks when it can."});
      }
    }
    var used = (Date.now() - t0) / 1000 + 0.4;
    N.credit = String(credit - used);
    N.avg = (Number(S.avg || used) * 0.9 + used * 0.1).toFixed(2);
    P.setProperties(N); // positions, seen list and new emails are saved together
    del.forEach(function (k) { P.deleteProperty(k); });
    sendMail_(P, S, N);
  } finally {
    lock.releaseLock();
  }
}

function queries_(rules) { // the fewest searches that cover every rule
  var out = [];
  function add(list, make) {
    var t = {}, a = {};
    list.forEach(function (r) { t[r.token || ""] = 1; r.addrs.forEach(function (x) { a[pad_(x)] = 1; }); });
    t = Object.keys(t);
    if (!t.length) return;
    if (t[0] === "") { out.push({topics: make(Object.keys(a))}); return; }
    for (var i = 0; i < t.length; i += 10) out.push({address: t.slice(i, i + 10), topics: make(Object.keys(a))});
  }
  add(rules.filter(function (r) { return r.dir !== "in"; }), function (a) { return [TRANSFER, a]; });
  add(rules.filter(function (r) { return r.dir !== "out"; }), function (a) { return [TRANSFER, null, a]; });
  return out;
}

function check_(W, S, N, del) {
  var now = Date.now();
  var seen = JSON.parse(S.seen || "[]").filter(function (x) { return x[1] > now / MIN - 60; }), known = {};
  seen.forEach(function (x) { known[x[0]] = 1; });
  var cands = [], mails = [], feeds = [];
  Object.keys(S).forEach(function (k) { if (k.indexOf("wait:") === 0) cands.push(JSON.parse(S[k])); });

  Object.keys(CHAINS).forEach(function (c) {
    // To save Google's daily running time, only BNB Chain is checked every minute
    if (c !== "bsc" && now - Number(S["at:" + c] || 0) < 1.6 * MIN) return;
    N["at:" + c] = String(now);
    var mine = W.rules.filter(function (r) { return r.chain === c; });
    [["coins", mine.filter(function (r) { return r.token; })], ["any", mine.filter(function (r) { return !r.token; })],
      ["plain", mine.filter(function (r) { return !r.token; })]].forEach(function (f) {
      var id = c + ":" + f[0];
      if (f[1].length) {
        feeds.push({id: id, chain: c, kind: f[0], rules: f[1], src: sources_(S, c, f[0] === "any" ? "any" : "main")});
        if (f[0] === "plain") Object.keys(S).forEach(function (k) { // forget wallets you removed
          if (k.indexOf("bal:" + id + ":") === 0 && !f[1].some(function (r) { return r.addrs.indexOf(k.split(":").pop()) >= 0; })) del.push(k);
        });
      } else { // nothing watched here: forget the position so a later entry starts from now
        Object.keys(S).forEach(function (k) {
          if (k === "cur:" + id || k === "ok:" + id || k === "err:" + id || k === "blind:" + id ||
              k.indexOf("bal:" + id + ":") === 0) del.push(k);
        });
      }
    });
  });

  // Newest block of each chain
  var heads = {}, dead = {}, headSrc = {}, preferred = new Date(now).getMinutes() < 2; // once an hour, back to the preferred source
  var chains = Object.keys(CHAINS).filter(function (c) { return feeds.some(function (f) { return f.chain === c; }); });
  chains.forEach(function (c) { headSrc[c] = preferred ? 0 : Number(S["src:" + c + ":head"] || 0); });
  for (var t = 0; t < 3; t++) {
    var miss = chains.filter(function (c) { return !heads[c]; });
    var jobs = miss.map(function (c) {
      var src = sources_(S, c, "main");
      return {u: src[headSrc[c] % src.length].u, calls: [["eth_blockNumber", []]]};
    });
    rpc_(jobs).forEach(function (r, i) {
      var c = miss[i];
      if (r.ok) heads[c] = parseInt(r.ok[0], 16) - CHAINS[c].confirm;
      else {
        if (r.err.indexOf(LATER) < 0) { dead[jobs[i].u] = 1; headSrc[c]++; } // do not ask it again in this check
        feeds.forEach(function (f) { if (f.chain === c) f.err = r.err; });
      }
      N["src:" + c + ":head"] = String(headSrc[c] % 100);
    });
  }
  var todo = feeds.filter(function (f) { return heads[f.chain]; });

  function plan(f) { // what to ask, from the source this feed is on now
    for (var z = 0; z < f.src.length && dead[f.src[f.n % f.src.length].u]; z++) f.n++;
    var C = CHAINS[f.chain], H = heads[f.chain], s = f.src[f.n % f.src.length], calls = [["eth_blockNumber", []]];
    if (f.kind === "plain") {
      f.wallets = [];
      f.rules.forEach(function (r) { r.addrs.forEach(function (a) { if (f.wallets.indexOf(a) < 0) f.wallets.push(a); }); });
      f.wallets.forEach(function (a) {
        calls.push(["eth_getBalance", [a, hex_(H)]], ["eth_getTransactionCount", [a, hex_(H)]]);
      });
      f.to = H;
    } else {
      var cur = S["cur:" + f.id], q = queries_(f.rules);
      f.from = cur === undefined ? H : Number(cur) + 1 - C.overlap;
      if (H - f.from >= s.back) { f.err = s.u.split("/")[2] + ": does not go back far enough"; return null; }
      f.to = f.from - 1;
      var most = S["err:" + f.id] ? 2 : Math.max(8, Math.min(20, Math.ceil(2000 / s.max)));
      for (var k = 0; k < most && f.to < H; k++) {
        var a = f.to + 1, b = Math.min(a + s.max - 1, H);
        q.forEach(function (x) { calls.push(["eth_getLogs", [Object.assign({}, x, {fromBlock: hex_(a), toBlock: hex_(b)})]]); });
        f.to = b;
      }
    }
    return {u: s.u, calls: calls};
  }

  todo.forEach(function (f) {
    f.n = preferred ? 0 : Number(S["src:" + f.id] || 0);
    var limit = Math.round(6 * 3600 / CHAINS[f.chain].sec), cur = Number(S["cur:" + f.id]), H = heads[f.chain];
    var stuck = f.kind === "any" && now - Math.max(Number(S["ok:" + f.id] || now), Number(S["skip:" + f.id] || 0)) > 120 * MIN;
    if (S["cur:" + f.id] !== undefined && (H - cur > limit || stuck)) {
      var to = stuck ? H - 50 : H - limit;
      S["cur:" + f.id] = N["cur:" + f.id] = String(to);
      N["skip:" + f.id] = String(now);
      mails.push(note_("Alerter skipped a gap", CHAINS[f.chain].name + " blocks " + (cur + 1) + " to " + to +
        " could not be checked, so transfers in them were not alerted."));
    }
  });
  for (t = 0; t < 2 && todo.length; t++) {
    var asked = [], again = [];
    jobs = [];
    todo.forEach(function (f) { var j = plan(f); if (j) { jobs.push(j); asked.push(f); } else again.push(f); });
    rpc_(jobs).forEach(function (r, i) {
      var f = asked[i];
      if (r.ok && parseInt(r.ok[0], 16) < f.to) r = {err: jobs[i].u.split("/")[2] + ": is behind"};
      if (r.ok) f.res = r.ok.slice(1); else { f.err = r.err; again.push(f); }
    });
    again.forEach(function (f) { f.n++; });
    todo = again;
  }

  var blind = [], back = [];
  feeds.forEach(function (f) {
    if (f.res) {
      try {
        if (f.kind === "plain") plain_(f, heads[f.chain], S, N, cands); else {
          f.res.forEach(function (logs) { logs.forEach(function (x) {
            if (x.removed || x.topics.length !== 3 || x.data.length < 66) return;
            cands.push({c: f.chain, k: x.address.toLowerCase(), f: "0x" + x.topics[1].slice(-40).toLowerCase(),
              t: "0x" + x.topics[2].slice(-40).toLowerCase(), v: x.data.slice(0, 66), b: parseInt(x.blockNumber, 16),
              s: x.blockTimestamp ? parseInt(x.blockTimestamp, 16) : 0, h: x.transactionHash,
              u: f.chain[0] + x.transactionHash.slice(2, 14) + parseInt(x.logIndex, 16)});
          }); });
          N["cur:" + f.id] = String(f.to);
        }
        f.err = "";
        N["src:" + f.id] = String(f.n % f.src.length);
        N["ok:" + f.id] = String(now);
      } catch (e) { f.err = String(e.message || e); }
    }
    if ((S["err:" + f.id] || "") !== (f.err || "")) N["err:" + f.id] = f.err || "";
    if (f.err) {
      if (f.n !== undefined) N["src:" + f.id] = String(f.n % f.src.length); // next time go on with the next sources
      console.log(f.id + " " + f.err);
      if (!S["ok:" + f.id]) N["ok:" + f.id] = String(now);
      else if (now - S["ok:" + f.id] > 15 * MIN && !S["blind:" + f.id]) {
        N["blind:" + f.id] = "1";
        blind.push(CHAINS[f.chain].name + " (" + f.kind + "): " + f.err);
      }
    } else if (S["blind:" + f.id]) {
      del.push("blind:" + f.id);
      back.push(CHAINS[f.chain].name + " (" + f.kind + ") is back.");
    }
  });
  if (blind.length) mails.push(note_("Alerter cannot see some transfers right now",
    "Every data source has failed for 15 minutes. It keeps trying and catches up when one returns.\n\n" + blind.join("\n")));
  if (back.length) mails.push(note_("Alerter is working again", back.join("\n")));

  // Keep only transfers that match a rule and were not handled before
  var fresh = {};
  cands = cands.filter(function (x) {
    x.rules = W.rules.filter(function (r) {
      return r.chain === x.c && (r.token ? r.token === x.k : true) && (x.plain ? !r.token : true) &&
        ((r.dir !== "in" && r.addrs.indexOf(x.f) >= 0) || (r.dir !== "out" && r.addrs.indexOf(x.t) >= 0));
    });
    x.chosen = x.rules.some(function (r) { return r.token; }) || x.plain || x.k === CHAINS[x.c].wrapped;
    if (fresh[x.u] || (known[x.u] && !x.w)) return false;
    fresh[x.u] = 1;
    if (!x.w && x.rules.length) seen.push([x.u, Math.round(now / MIN)]);
    if (x.w && !x.rules.length) del.push("wait:" + x.u);
    return x.rules.length && BigInt(x.v) > NONE;
  });
  N.seen = JSON.stringify(seen.slice(-320));
  decide_(cands, S, N, del, mails, W, now);
  var n = Number(S.mailno || 0);
  mails.forEach(function (m) { N["mail:" + String(++n).padStart(9, "0")] = JSON.stringify(m); });
  if (mails.length) N.mailno = String(n);
}

// ---------------------------------------------------------------- plain BNB / ETH (leaves no transfer log)
function plain_(f, H, S, N, cands) {
  var C = CHAINS[f.chain], u = f.src[f.n % f.src.length].u;
  f.wallets.forEach(function (a, i) {
    var key = "bal:" + f.id + ":" + a, end = [BigInt(f.res[2 * i]), parseInt(f.res[2 * i + 1], 16)];
    var old = S[key] && JSON.parse(S[key]);
    if (old && H <= old[0]) return;
    if (old && (BigInt(old[1]) !== end[0] || old[2] !== end[1])) {
      var begin = [BigInt(old[1]), old[2]];
      if ((H - old[0]) * C.sec > 300) {
        var d = end[0] - begin[0];
        if (d) cands.push({plain: 1, sum: 1, c: f.chain, k: "plain", f: d < NONE ? a : "", t: d < NONE ? "" : a,
          v: hex_(d < NONE ? -d : d), b: H, s: Math.round(Date.now() / 1000), h: "", u: f.chain[0] + "sum" + H + a.slice(2, 8)});
      } else {
        changes_(u, a, old[0], H, begin, end).forEach(function (x) { block_(u, f.chain, a, x[0], x[2][0] - x[1][0], cands); });
      }
    }
    N[key] = JSON.stringify([H, String(end[0]), end[1]]);
  });
}

function need_(r) { if (r.err) throw new Error(r.err); return r.ok; }

function changes_(u, a, lo, hi, x, y) { // blocks in (lo, hi] where the balance or nonce changes
  if (x[0] === y[0] && x[1] === y[1]) return [];
  if (hi - lo === 1) return [[hi, x, y]];
  var at = [], step = Math.max(1, Math.ceil((hi - lo) / 12)), calls = [];
  for (var n = lo + step; n < hi; n += step) at.push(n);
  at.forEach(function (n) { calls.push(["eth_getBalance", [a, hex_(n)]], ["eth_getTransactionCount", [a, hex_(n)]]); });
  var r = need_(rpc_([{u: u, calls: calls}])[0]), out = [], p = lo, px = x;
  at.forEach(function (n, i) {
    var s = [BigInt(r[2 * i]), parseInt(r[2 * i + 1], 16)];
    out = out.concat(changes_(u, a, p, n, px, s));
    p = n; px = s;
  });
  return out.concat(changes_(u, a, p, hi, px, y));
}

function block_(u, c, a, n, delta, cands) {
  var b = need_(rpc_([{u: u, calls: [["eth_getBlockByNumber", [hex_(n), true]]]}])[0])[0], own = "";
  var txs = b.transactions.filter(function (t) { return t.from.toLowerCase() === a || (t.to || "").toLowerCase() === a; });
  var rec = txs.length ? need_(rpc_([{u: u, calls: txs.map(function (t) { return ["eth_getTransactionReceipt", [t.hash]]; })}])[0]) : [];
  function add(from, to, v, h, kind) {
    if (v > NONE) cands.push({plain: 1, c: c, k: "plain", f: from, t: to, v: hex_(v), b: n, s: parseInt(b.timestamp, 16), h: h,
      u: c[0] + "p" + kind + (h ? h.slice(2, 14) : n) + a.slice(2, 6)});
  }
  txs.forEach(function (t, i) {
    var v = parseInt(rec[i].status, 16) ? BigInt(t.value) : NONE, from = t.from.toLowerCase(), to = (t.to || ZERO).toLowerCase();
    if (from === a) {
      own = t.hash;
      delta += BigInt(rec[i].gasUsed) * BigInt(rec[i].effectiveGasPrice || t.gasPrice) + BigInt(rec[i].l1Fee || 0) + v;
    }
    if (to === a) delta -= v;
    add(from, to, v, t.hash, "d");
  });
  add("", a, delta, own, "s"); // what is left came from a contract, for example a swap
}

// ---------------------------------------------------------------- is the coin real, and what is it worth
function decide_(cands, S, N, del, mails, W, now) {
  if (!cands.length) return;
  var cache = CacheService.getScriptCache(), T = {};
  cands.forEach(function (x) {
    x.tk = x.c + ":" + (x.plain ? CHAINS[x.c].wrapped : x.k);
    T[x.tk] = T[x.tk] || {c: x.c, a: x.tk.split(":")[1], chosen: false, plain: x.plain};
    if (x.chosen) T[x.tk].chosen = true;
  });
  var keys = Object.keys(T).filter(function (k) {
    T[k].junk = !T[k].chosen && cache.get("junk:" + k) === "1";
    return !T[k].junk;
  }), reqs = [], fast = [];
  keys = keys.filter(function (k) { // coins you chose, priced in the last 3 minutes
    var p = T[k].chosen ? Number(cache.get("price:" + k) || 0) : 0;
    if (!p) return true;
    T[k].asked = true; T[k].price = p; T[k].listed = true;
    fast.push(k);
    return false;
  }).slice(0, Math.max(0, Math.floor((FETCH.cap - FETCH.n - 1) / 3))); // up to 3 requests a coin; the others wait for the next check
  if (keys.length) reqs.push({url: "https://www.binance.com/bapi/defi/v1/public/wallet-direct/buw/wallet/cex/alpha/all/token/list"});
  keys.forEach(function (k) {
    var t = T[k], C = CHAINS[t.c];
    reqs.push({url: "https://api.coingecko.com/api/v3/simple/token_price/" + C.gecko + "?contract_addresses=" + t.a + "&vs_currencies=usd"},
      {url: "https://api.dexscreener.com/tokens/v1/" + C.dex + "/" + t.a});
  });
  var res = fetchAll_(reqs), alpha = {}, alphaOk = false;
  if (res.length && res[0].json && Array.isArray(res[0].json.data)) {
    alphaOk = true;
    res[0].json.data.forEach(function (x) { alpha[x.chainId + ":" + String(x.contractAddress).toLowerCase()] = Number(x.price) || 0; });
  }
  keys.forEach(function (k, i) {
    var t = T[k], g = res[1 + 2 * i], d = res[2 + 2 * i], al = CHAINS[t.c].id + ":" + t.a;
    var gOk = g.code === 200 && g.json && !g.json.status && !g.json.error, row = gOk ? g.json[t.a] : null, dex = 0;
    if (d.code === 200 && Array.isArray(d.json)) {
      var best = 50000; // tiny pools show wrong prices
      d.json.forEach(function (p) {
        var q = (p.liquidity || {}).usd || 0;
        if (p.baseToken && p.baseToken.address.toLowerCase() === t.a && p.priceUsd && q >= best) { best = q; dex = Number(p.priceUsd); }
      });
    }
    t.asked = true;
    t.price = alpha[al] || (row && row.usd) || dex || 0;
    t.listed = t.chosen || al in alpha || !!row;
    t.unsure = !t.listed && !(gOk && alphaOk);
    if (t.price) cache.put("price:" + k, String(t.price), 180);
    if (!t.listed && !t.unsure) { t.junk = true; cache.put("junk:" + k, "1", 21600); }
  });

  // Name and decimals of coins not met before
  var jobs = [], names = [];
  keys.concat(fast).forEach(function (k) {
    var t = T[k];
    if (t.plain) return;
    if (S["coin:" + k]) { t.info = JSON.parse(S["coin:" + k]); return; }
    if (t.junk) return;
    names.push(k);
    var src = sources_(S, t.c, "main"), k2 = "src:" + t.c + ":head"; // the source that answered last
    jobs.push({soft: true, u: src[Number(N[k2] || S[k2] || 0) % src.length].u, calls: ["0x313ce567", "0x95d89b41", "0x06fdde03"].map(function (d) {
      return ["eth_call", [{to: t.a, data: d}, "latest"]];
    })});
  });
  rpc_(jobs).forEach(function (r, i) {
    var t = T[names[i]];
    if (r.err) return;
    var d = r.ok[0];
    if (d.error || d === "0x") { if (!d.error || /revert/i.test(d.error)) t.junk = !t.chosen; return; }
    t.info = {d: Number(BigInt(d)), s: text_(r.ok[1]) || short_(t.a), n: text_(r.ok[2]) || short_(t.a)};
    if (t.info.d > 36) { t.junk = true; return; }
    N["coin:" + names[i]] = JSON.stringify(t.info);
  });

  cands.forEach(function (x) {
    var t = T[x.tk], first = x.w || now, late = now - first > 20 * MIN, key = "wait:" + x.u;
    if (!t.junk && (!t.asked || (!x.plain && !t.info) || (t.unsure && !late))) { // ask again next minute
      var y = {};
      ["c", "k", "f", "t", "v", "b", "s", "h", "u", "plain", "sum"].forEach(function (p) { if (x[p]) y[p] = x[p]; });
      y.w = first;
      if (now - first < 24 * 60 * MIN) { if (!x.w) N[key] = JSON.stringify(y); return; }
    }
    if (x.w) del.push(key);
    if (t.junk || (!x.plain && !t.info)) return;
    var C = CHAINS[x.c], dec = x.plain ? 18 : t.info.d, v = BigInt(x.v), amount = Number(v) / Math.pow(10, dec);
    var usd = t.price ? amount * t.price : null;
    if (t.unsure && usd === null) return;
    var r = x.rules.filter(function (r) { return usd === null || usd >= r.usd; })[0];
    if (!r) return;
    var out = r.addrs.indexOf(x.f) >= 0, into = r.addrs.indexOf(x.t) >= 0;
    mails.push({k: "t", r: r.name, d: out && into ? "" : out ? "OUT" : "IN", c: x.c, h: x.h, b: x.b, s: x.s, f: x.f, t: x.t,
      fn: who_(x.f, W, x), tn: who_(x.t, W, x), a: units_(v, dec), p: usd === null ? "" : "$" + money_(usd),
      y: x.plain ? C.coin : t.info.s, n: (x.plain ? C.coin : t.info.n) + (t.unsure ? " [could not check if this coin is real]" : "")});
  });
}

function text_(h) {
  if (typeof h !== "string") return "";
  var b = [], i, n;
  for (i = 2; i < h.length; i += 2) b.push(parseInt(h.substr(i, 2), 16));
  if (b.length >= 64) { n = parseInt(h.slice(66, 130), 16); b = b.slice(64, 64 + Math.min(n, 200)); }
  var s = "";
  b.forEach(function (c) { if (c) s += "%" + ("0" + c.toString(16)).slice(-2); });
  try { s = decodeURIComponent(s); } catch (e) { return ""; }
  return s.split("").filter(function (c) { // drop invisible characters
    var n = c.charCodeAt(0);
    return !(n < 32 || (n > 126 && n < 160) || (n > 8202 && n < 8208) || (n > 8231 && n < 8239));
  }).join("").trim().slice(0, 40);
}
function short_(a) { return a.slice(0, 6) + "..." + a.slice(-4); }
function who_(a, W, x) {
  if (!a) return x.sum ? "Unknown (changed while the alerter was catching up)" : "Contract (swap or internal transfer)";
  if (a === ZERO) return "Zero Address (mint/burn)";
  if (W.labels[a]) return W.labels[a] + " (" + a.slice(0, 5) + ")";
  return short_(a);
}
function commas_(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function money_(x) { var p = x.toFixed(2).split("."); return commas_(p[0]) + "." + p[1]; }
function units_(v, d) {
  var s = v.toString().padStart(d + 1, "0"), w = s.slice(0, s.length - d);
  var f = s.slice(s.length - d).slice(0, 6).replace(/0+$/, "");
  return w === "0" && !f ? "<0.000001" : commas_(w) + (f ? "." + f : "");
}

// ---------------------------------------------------------------- email
function note_(title, text) { return {k: "n", title: title, text: text}; }
function esc_(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

function sendMail_(P, S, N) {
  var keys = Object.keys(S).concat(Object.keys(N)).filter(function (k, i, all) {
    return k.indexOf("mail:") === 0 && all.indexOf(k) === i;
  }).sort().slice(0, 80);
  if (!keys.length || Date.now() < Number(S.mailwait || 0)) return;
  var left = MailApp.getRemainingDailyQuota(), groups = {}, order = [], notes = 0;
  if (left < 1) { P.setProperty("mailwait", String(Date.now() + 15 * MIN)); return; }
  keys.forEach(function (k) {
    var m = JSON.parse(N[k] || S[k]), g = m.k === "n" ? k : m.r + "|" + (m.h || k); // both sides of a swap go together
    if (m.k === "n") notes++;
    if (!groups[g]) { groups[g] = []; order.push(g); }
    groups[g].push([k, m]);
  });
  var list = order.map(function (g) { return groups[g]; });
  if (list.length - notes > (left < 20 ? 1 : 2)) { // a burst goes out as one email to save the daily limit
    var moves = list.filter(function (g) { return g[0][1].k === "t"; });
    list = list.filter(function (g) { return g[0][1].k === "n"; }).concat([[].concat.apply([], moves)]);
  }
  list.forEach(function (g) {
    MailApp.sendEmail(mail_(g.map(function (x) { return x[1]; })));
    g.forEach(function (x) { P.deleteProperty(x[0]); });
  });
  if (left - list.length < 20) P.setProperty("mailwait", String(Date.now() + 15 * MIN));
}

function mail_(items) {
  var m = items[0], o = {to: EMAIL, name: SENDER_NAME};
  if (m.k === "n") { o.subject = m.title; o.body = m.text; return o; }
  function usd(i) { return i.p ? " (" + i.p + ")" : ""; }
  var same = items.every(function (i) { return i.r === m.r && i.h === m.h; });
  if (items.length === 1) o.subject = m.r + ": " + m.a + " " + m.y + usd(m) + ": " + m.fn + " -> " + m.tn;
  else if (items.length <= 3 && same) {
    o.subject = m.r + ": " + items.map(function (i) { return i.d + " " + i.a + " " + i.y + usd(i); }).join(" + ");
  } else {
    o.subject = items.map(function (i) { return i.r; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).join(", ") +
      ": " + items.length + " transfers";
  }
  o.subject = o.subject.slice(0, 240);
  var text = [], page = "";
  items.forEach(function (i) {
    var C = CHAINS[i.c], when = new Date(i.s * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC";
    var value = i.a + " " + i.n + (i.p ? " (" + i.p + ")" : " (no price found)"), wallet = i.t || i.f;
    var scan = C.url + (i.h ? "/tx/" + i.h : "/address/" + wallet);
    function link(n, a) { return a ? '<a href="' + C.url + "/address/" + a + '">' + esc_(n) + "</a>" : esc_(n); }
    text.push("From: " + i.fn + "\n      " + i.f + "\nTo: " + i.tn + "\n    " + i.t + "\nValue: " + value + "\nNetwork: " + C.name +
      "\nTime: " + when + "\n\nView on " + C.scan + ": " + scan + "\n");
    [["From", link(i.fn, i.f)], ["To", link(i.tn, i.t)], ["Value", "<b>" + esc_(value) + "</b>"], ["Network", C.name], ["Time", when]]
      .forEach(function (r) { page += '<div style="margin:0 0 6px"><b>' + r[0] + ":</b> " + r[1] + "</div>"; });
    page += '<div style="margin:14px 0 24px"><a href="' + scan +
      '">View on ' + C.scan + "</a></div>";
  });
  o.body = text.join("\n----------\n\n");
  o.htmlBody = '<div style="font:16px/1.5 -apple-system,Arial,sans-serif">' + page + "</div>";
  return o;
}
