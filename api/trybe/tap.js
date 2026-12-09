// BRO-230: the tap goes to the app through this function, not a plain rewrite. Vercel sets x-real-ip to the visitor's
// address (a visitor can't forge it); the function passes it on with the site's key (TRYBE_TAP_PROXY_SECRET, a Vercel
// env var), so the app can cap taps per address and refuse anything that didn't come through here. The address is
// only passed on, never kept; the body (the visitor ID and the saved tags) goes on unchanged.
const APP_TAP = "https://app.textsfrombro.com/api/trybe/tap";
const MAX_BODY = 2048;

function readBody(req) {
  return new Promise((resolve) => {
    const parts = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size <= MAX_BODY) parts.push(c);
    });
    req.on("end", () => resolve(size <= MAX_BODY ? Buffer.concat(parts).toString("utf8") : null));
    req.on("error", () => resolve(null));
  });
}

function visitorIp(req) {
  const real = String(req.headers["x-real-ip"] || "").trim();
  if (real) return real;
  return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
}

module.exports = async function tap(req, res) {
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method !== "POST") { res.statusCode = 405; res.setHeader("allow", "POST"); return res.end(); }
  const body = await readBody(req);
  if (body === null) { res.statusCode = 413; return res.end(); }
  const ip = visitorIp(req);
  const headers = { "content-type": "text/plain", origin: String(req.headers.origin || ""), "x-bro-tap-ip": ip, "x-vercel-forwarded-for": ip };
  if (process.env.TRYBE_TAP_PROXY_SECRET) headers["x-bro-tap-proxy"] = process.env.TRYBE_TAP_PROXY_SECRET;
  try {
    const r = await fetch(APP_TAP, { method: "POST", headers, body, redirect: "manual", signal: AbortSignal.timeout(5000) });
    res.statusCode = r.status;
  } catch {
    res.statusCode = 502;
  }
  res.end();
};
