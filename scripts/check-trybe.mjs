// check-trybe.mjs (BRO-224): runs trybe-pixel.js in a sandbox (fake page, fake pixel, fake server; nothing leaves
// this machine) and pins what it does. The site has no build step; run by hand before pushing:  node scripts/check-trybe.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
const src = readFileSync(new URL("../trybe-pixel.js", import.meta.url), "utf8");
let failed = 0;
const pin = (label, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); if (!ok) failed++; };
const PLAIN = "sms:+16155386888&body=" + encodeURIComponent("Hey bro, I'm in");

async function run({ config, vid = "vid-1234-abcd", answer = { ok: true, ref: "k3m9q2xp" }, fetchFails = false }) {
  const appended = [], posts = [];
  const links = [PLAIN, "sms:+16155386888", "/about"].map((h) => ({ h, getAttribute: () => null, setAttribute: null }));
  for (const l of links) { l.getAttribute = () => l.h; l.setAttribute = (_k, v) => { l.h = v; }; }
  const el = () => { const a = {}; return { attrs: a, setAttribute: (k, v) => { a[k] = v; } }; };
  const w = {
    TRYBE_CONFIG: config,
    fetch: async (url, init) => {
      posts.push({ url, init });
      if (fetchFails) throw new Error("offline");
      return { ok: answer !== null, json: async () => answer };
    },
  };
  const notes = [{ hidden: true }, { hidden: true }];
  const d = {
    createElement: () => el(),
    head: { appendChild: (s) => { appended.push(s); w.trybe = { getVisitorId: () => vid }; } },
    querySelectorAll: (sel) => (sel === "[data-ref-note]" ? notes : links.filter((l) => l.h.startsWith("sms:"))),
  };
  const timers = [];
  vm.runInNewContext(src, { window: w, document: d, setTimeout: (f) => timers.push(f), encodeURIComponent, JSON });
  for (let i = 0; i < 50 && timers.length; i++) timers.shift()();
  await new Promise((r) => setTimeout(r, 10));
  return { appended, posts, links: links.map((l) => l.h), w, notesShown: notes.every((n) => !n.hidden), notesHidden: notes.every((n) => n.hidden) };
}

const none = await run({ config: { pixelCode: "", storeId: "" } });
pin("no pixel code or Store ID: no snippet, no request", none.appended.length === 0 && none.posts.length === 0);
const half = await run({ config: { pixelCode: "px_abc", storeId: "" } });
pin("a pixel code without a Store ID: no snippet", half.appended.length === 0);
const ok = await run({ config: { pixelCode: "px_abc", storeId: "store1" } });
const s = ok.appended[0]?.attrs ?? {};
pin("Trybe's snippet: our tracking domain, platform CUSTOM, auto tracking off",
  ok.appended[0]?.src === "https://track.textsfrombro.com/pixel.js" && s["data-platform"] === "CUSTOM" && s["data-auto-tracking"] === "false" && s["data-pixel-code"] === "px_abc" && s["data-store-id"] === "store1");
pin("the portal's _trybe: custom domain and Trybe's service URL", JSON.stringify(ok.w._trybe) === JSON.stringify({ pixelCode: "px_abc", storeId: "store1", platform: "CUSTOM", autoTracking: "false", customDomain: "track.textsfrombro.com", serviceUrl: "https://prod-trybe-platform-6mi3j.ondigitalocean.app/attribution" }));
// The live config is the portal's (Dec 7, 2026); the cookie Privacy names is ugc_vid_<storeId>.
const live = {}; vm.runInNewContext(readFileSync(new URL("../trybe-config.js", import.meta.url), "utf8"), { window: live });
pin("trybe-config.js: the portal's pixel code and Store ID", live.TRYBE_CONFIG?.pixelCode === "px_d751232a0b8b" && live.TRYBE_CONFIG?.storeId === "026992ca-1819-41f7-859c-04bb88256b8b");
pin("the VID goes to our visit endpoint only, as {vid}", ok.posts.length === 1 && ok.posts[0].url === "/api/trybe/visit" && ok.posts[0].init.body === JSON.stringify({ vid: "vid-1234-abcd" }));
pin("the opt-in link now prefills the ref", ok.links[0] === PLAIN + encodeURIComponent(" (ref k3m9q2xp)"));
pin("other links untouched", ok.links[1] === "sms:+16155386888" && ok.links[2] === "/about");
pin("links built later read the suffix", ok.w.BRO_OPT_IN_SUFFIX === " (ref k3m9q2xp)");
pin("C: with a ref on the link, the short-code note shows", ok.notesShown);
pin("C: no pixel config: the note stays hidden", none.notesHidden);
const down = await run({ config: { pixelCode: "px_abc", storeId: "store1" }, fetchFails: true });
pin("server unreachable: the plain link stays", down.links[0] === PLAIN);
const bad = await run({ config: { pixelCode: "px_abc", storeId: "store1" }, answer: { ok: true, ref: "GOCOUGS26" } });
pin("an answer that isn't a ref: the plain link stays", bad.links[0] === PLAIN);
pin("C: server unreachable: the note stays hidden", down.notesHidden);
pin("C: a bad answer: the note stays hidden", bad.notesHidden);
const novid = await run({ config: { pixelCode: "px_abc", storeId: "store1" }, vid: null });
pin("no visitor id: no request, the plain link stays, no note", novid.posts.length === 0 && novid.links[0] === PLAIN && novid.notesHidden);
console.log(failed ? `${failed} failed` : "all pins pass");
process.exit(failed ? 1 : 0);
