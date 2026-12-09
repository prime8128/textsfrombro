// check-trybe.mjs (BRO-224, BRO-229): runs trybe-pixel.js in a sandbox (fake page, fake pixel, fake storage, fake
// server; nothing leaves this machine) and pins what it does. The site has no build step; run by hand before pushing:
//   node scripts/check-trybe.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
const src = readFileSync(new URL("../trybe-pixel.js", import.meta.url), "utf8");
let failed = 0;
const pin = (label, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); if (!ok) failed++; };
const PLAIN = "sms:+16155386888&body=" + encodeURIComponent("Hey bro, I'm in");
const DAY = 24 * 60 * 60 * 1000;

function run({ config = { pixelCode: "px_abc", storeId: "store1" }, vid = "vid-1234-abcd", path = "/", search = "", referrer = "", store = new Map(), now = Date.now(), beacon = true }) {
  const appended = [], beacons = [], fetches = [];
  const links = [PLAIN, "sms:+16155386888", "/about"].map((h) => ({ h, getAttribute: () => null, setAttribute: null }));
  for (const l of links) { l.getAttribute = () => l.h; l.setAttribute = (_k, v) => { l.h = v; }; }
  const el = () => { const a = {}; return { attrs: a, setAttribute: (k, v) => { a[k] = v; } }; };
  let click = null;
  const w = {
    TRYBE_CONFIG: config,
    location: { pathname: path, search },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    navigator: { sendBeacon: beacon ? (url, body) => { beacons.push({ url, body }); return true; } : undefined },
    fetch: async (url, init) => { fetches.push({ url, init }); return { ok: true }; },
  };
  const d = {
    referrer,
    createElement: () => el(),
    head: { appendChild: (s) => { appended.push(s); w.trybe = { getVisitorId: () => vid }; } },
    addEventListener: (type, fn, capture) => { if (type === "click" && capture === true) click = fn; },
  };
  const timers = [];
  const RealDate = Date;
  const FakeDate = class extends RealDate { static now() { return now; } };
  vm.runInNewContext(src, { window: w, document: d, setTimeout: (f) => timers.push(f), URLSearchParams, URL, JSON, Date: FakeDate });
  for (let i = 0; i < 50 && timers.length; i++) timers.shift()();
  const tap = (href) => click && click({ target: { closest: (sel) => (sel === 'a[href^="sms:"]' && href.startsWith("sms:") ? { href } : null) } });
  return { appended, beacons, fetches, links: links.map((l) => l.h), w, store, tap, hasClick: !!click };
}
const body = (r, i = 0) => JSON.parse(r.beacons[i]?.body ?? r.fetches[i]?.init?.body ?? "null");

const none = run({ config: { pixelCode: "", storeId: "" } });
pin("no pixel code or Store ID: no snippet", none.appended.length === 0);
const half = run({ config: { pixelCode: "px_abc", storeId: "" } });
pin("a pixel code without a Store ID: no snippet", half.appended.length === 0);
const ok = run({});
const s = ok.appended[0]?.attrs ?? {};
pin("Trybe's snippet: our tracking domain, platform CUSTOM, auto tracking off",
  ok.appended[0]?.src === "https://track.textsfrombro.com/pixel.js" && s["data-platform"] === "CUSTOM" && s["data-auto-tracking"] === "false" && s["data-pixel-code"] === "px_abc" && s["data-store-id"] === "store1");
pin("the portal's _trybe: custom domain and Trybe's service URL", JSON.stringify(ok.w._trybe) === JSON.stringify({ pixelCode: "px_abc", storeId: "store1", platform: "CUSTOM", autoTracking: "false", customDomain: "track.textsfrombro.com", serviceUrl: "https://prod-trybe-platform-6mi3j.ondigitalocean.app/attribution" }));
// The live config is the portal's (Dec 7, 2026); the cookie Privacy names is ugc_vid_<storeId>.
const live = {}; vm.runInNewContext(readFileSync(new URL("../trybe-config.js", import.meta.url), "utf8"), { window: live });
pin("trybe-config.js: the portal's pixel code and Store ID", live.TRYBE_CONFIG?.pixelCode === "px_d751232a0b8b" && live.TRYBE_CONFIG?.storeId === "026992ca-1819-41f7-859c-04bb88256b8b");

// BRO-229: no visible code. The links stay plain, nothing is sent before a tap.
pin("the opt-in link stays plain (no ref, no suffix)", ok.links[0] === PLAIN && ok.links[1] === "sms:+16155386888" && ok.links[2] === "/about" && ok.w.BRO_OPT_IN_SUFFIX === undefined);
pin("nothing is sent on page load", ok.beacons.length === 0 && ok.fetches.length === 0);
pin("no ref, short code or note code left", !/BRO_OPT_IN_SUFFIX|data-ref-note|\(ref |\/api\/trybe\/visit/.test(src));
pin("the tap listener is in the capture phase", ok.hasClick);
ok.tap(PLAIN); ok.tap("sms:+16155386888"); ok.tap("/about");
pin("every sms: link tap sends one beacon to /api/trybe/tap; other links none", ok.beacons.length === 2 && ok.beacons.every((b) => b.url === "/api/trybe/tap"));
pin("the beacon carries the VID and labels only", JSON.stringify(body(ok)) === JSON.stringify({ vid: "vid-1234-abcd", labels: {} }));
const novid = run({ vid: null, search: "?utm_source=tiktok" });
novid.tap(PLAIN);
pin("no visitor id: the tap still goes, labels only", JSON.stringify(body(novid)) === JSON.stringify({ labels: { utm_source: "tiktok" } }));
const nopix = run({ config: { pixelCode: "", storeId: "" }, search: "?c=test" });
nopix.tap(PLAIN);
pin("no pixel config: the tap still goes, labels only", JSON.stringify(body(nopix)) === JSON.stringify({ labels: { c: "test" } }));
const fb = run({ beacon: false, search: "?c=test" });
fb.tap(PLAIN);
pin("no sendBeacon: fetch keepalive, text/plain, no credentials", fb.fetches.length === 1 && fb.fetches[0].url === "/api/trybe/tap" && fb.fetches[0].init.keepalive === true && fb.fetches[0].init.credentials === "omit" && fb.fetches[0].init.headers["Content-Type"] === "text/plain" && body(fb).labels.c === "test");

// Labels: the allowlist, cleaned, never a click id, never a full URL.
const lab = run({ search: "?utm_source=test&c=test&fbclid=x&ttclid=y&gclid=z&utm_medium=paid&utm_campaign=dec&utm_content=v1&utm_term=bro&trybe=jake_1&other=q", referrer: "https://www.tiktok.com/@someone/video/123?x=1" });
lab.tap(PLAIN);
pin("allowlisted tags + the referrer host only", JSON.stringify(body(lab).labels) === JSON.stringify({ utm_source: "test", utm_medium: "paid", utm_campaign: "dec", utm_content: "v1", utm_term: "bro", c: "test", trybe: "jake_1", ref_host: "www.tiktok.com" }));
pin("never a click id or full URL in the beacon", !/fbclid|ttclid|gclid|"x"|\/video|https?:/.test(lab.beacons[0].body));
const dirty = run({ search: "?utm_source=" + encodeURIComponent("bad value!") + "&c=" + "a".repeat(65) + "&utm_medium=ok" });
dirty.tap(PLAIN);
pin("a bad value (space, !, 65 chars) is dropped, the rest kept", JSON.stringify(body(dirty).labels) === JSON.stringify({ utm_medium: "ok" }));
const own = run({ referrer: "https://www.textsfrombro.com/about" });
own.tap(PLAIN);
pin("our own host is not a referrer label", JSON.stringify(body(own).labels) === "{}");

// localStorage: 7 days, last non-empty wins.
const store = new Map(), t0 = Date.parse("2026-12-08T12:00:00Z");
run({ store, now: t0, search: "?utm_source=first&c=a" });
pin("labels saved under bro_src with the time", JSON.stringify(JSON.parse(store.get("bro_src"))) === JSON.stringify({ labels: { utm_source: "first", c: "a" }, at: t0 }));
const back = run({ store, now: t0 + 6 * DAY, path: "/about" });
back.tap(PLAIN);
pin("a later plain visit (day 6) uses the saved labels", JSON.stringify(body(back).labels) === JSON.stringify({ utm_source: "first", c: "a" }));
run({ store, now: t0 + DAY, search: "?utm_source=second" });
pin("a landing with labels replaces the saved set (last non-empty wins)", JSON.parse(store.get("bro_src")).labels.utm_source === "second" && JSON.parse(store.get("bro_src")).labels.c === undefined);
const old = run({ store, now: t0 + DAY + 7 * DAY + 1 });
old.tap(PLAIN);
pin("after 7 days the saved labels are gone (removed, not sent)", !store.has("bro_src") && JSON.stringify(body(old).labels) === "{}");

// Home and about only: nothing saved or sent anywhere else.
for (const path of ["/privacy", "/terms", "/login", "/go/abc", "/app"]) {
  const st = new Map(), r = run({ path, store: st, search: "?utm_source=test&c=test" });
  r.tap(PLAIN);
  pin(`${path}: no snippet, nothing saved, no listener, nothing sent`, r.appended.length === 0 && st.size === 0 && !r.hasClick && r.beacons.length === 0 && r.fetches.length === 0);
}
for (const path of ["/", "/index.html", "/about", "/about.html"]) pin(`${path}: runs`, run({ path }).hasClick);
pin("no Meta call in the tracker (labels never go to Meta)", !/fbq|facebook/.test(src));

// BRO-230: /api/trybe/tap is a function, not a rewrite: it passes the visitor's address (from Vercel, never the
// visitor) and the site's key to the app, the body unchanged, and keeps nothing.
{
  const vj = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  pin("vercel.json: no rewrite for /api/trybe/tap (the function serves it)", !vj.rewrites.some((r) => r.source === "/api/trybe/tap"));
  const fsrc = readFileSync(new URL("../api/trybe/tap.js", import.meta.url), "utf8");
  const call = async ({ method = "POST", headers = {}, body = "", env = {}, reply = 200 } = {}) => {
    const sent = [], out = { statusCode: 0, headers: {} };
    const mod = { exports: {} };
    const fetchFake = async (url, init) => { sent.push({ url, init }); if (reply === "down") throw new Error("down"); return { status: reply }; };
    vm.runInNewContext(fsrc, { module: mod, exports: mod.exports, process: { env }, fetch: fetchFake, AbortSignal, Buffer, String });
    const handlers = {};
    const req = { method, headers, on: (ev, f) => { handlers[ev] = f; } };
    const res = { set statusCode(v) { out.statusCode = v; }, get statusCode() { return out.statusCode; }, setHeader: (k, v) => { out.headers[k] = v; }, end: () => {} };
    const done = mod.exports(req, res);
    await Promise.resolve();
    if (handlers.data) { for (let i = 0; i < body.length; i += 1000) handlers.data(Buffer.from(body.slice(i, i + 1000))); handlers.end(); }
    await done;
    return { status: out.statusCode, sent, headers: out.headers };
  };
  const B = JSON.stringify({ vid: "bcf6633a-daca-499d-9598-8465c1911133", labels: { c: "test" } });
  const H = { origin: "https://textsfrombro.com", "x-real-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7, 10.0.0.1" };
  const a = await call({ headers: H, body: B, env: { TRYBE_TAP_PROXY_SECRET: "k" } });
  const h = a.sent[0]?.init?.headers ?? {};
  pin("the function posts the body unchanged to the app's /api/trybe/tap", a.sent.length === 1 && a.sent[0].url === "https://app.textsfrombro.com/api/trybe/tap" && a.sent[0].init.body === B && a.sent[0].init.method === "POST");
  pin("...never following a redirect (the key goes to the app only)", a.sent[0]?.init?.redirect === "manual");
  pin("...with the visitor's address from Vercel, the Origin and the site's key", h["x-bro-tap-ip"] === "203.0.113.7" && h["x-vercel-forwarded-for"] === "203.0.113.7" && h.origin === "https://textsfrombro.com" && h["x-bro-tap-proxy"] === "k");
  pin("...and answers with the app's status", a.status === 200 && (await call({ headers: H, body: B, reply: 403 })).status === 403);
  const nokey = await call({ headers: H, body: B });
  pin("no key set: no key header (the app refuses it once it wants one)", nokey.sent[0] && !("x-bro-tap-proxy" in nokey.sent[0].init.headers));
  const xff = await call({ headers: { origin: H.origin, "x-forwarded-for": "198.51.100.4, 10.0.0.1" }, body: B });
  pin("no x-real-ip: the first x-forwarded-for address", xff.sent[0]?.init.headers["x-bro-tap-ip"] === "198.51.100.4");
  pin("only the address in the headers (no cookie, no user agent passed on)", Object.keys(h).sort().join(",") === "content-type,origin,x-bro-tap-ip,x-bro-tap-proxy,x-vercel-forwarded-for");
  const big = await call({ headers: H, body: "x".repeat(2049) });
  pin("a body over 2 KB: 413, nothing sent", big.status === 413 && big.sent.length === 0);
  pin("OPTIONS 204, GET 405, nothing sent", (await call({ method: "OPTIONS" })).status === 204 && (await call({ method: "GET" })).status === 405);
  pin("the app down: 502", (await call({ headers: H, body: B, reply: "down" })).status === 502);
  pin("the function keeps nothing (no storage, no logging)", !/console\.|writeFile|localStorage|kv|redis/i.test(fsrc));
}
console.log(failed ? `${failed} failed` : "all pins pass");
process.exit(failed ? 1 : 0);
