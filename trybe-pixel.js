/* Trybe creator tracking (BRO-224) and the tap match (BRO-229). Loaded on the home and about pages ONLY (never Terms,
   Privacy, login, /go or the app; Legal, creator-repost-and-commission.md sections 4 and 7, trybe-timing-match.md and
   its Addendum). Privacy describes all of it under "Advertising on our website"; that text goes live with this, never after.

   1. Trybe's own snippet (platform CUSTOM, auto tracking off, our tracking domain and Trybe's service URL), only when
      trybe-config.js has the pixel code and Store ID. Once the pixel answers, its visitor id (VID) is kept for the tap.
   2. Source labels: the landing link's campaign tags (allowlist below) and the referrer's host name (never the full
      address, never our own host), cleaned to letters, digits and -_. up to 64 characters (anything else is dropped),
      kept in localStorage for 7 days. A landing with any label replaces the saved set (last non-empty wins). Never a
      click id (fbclid, ttclid, gclid...), never sent to Meta or Trybe.
   3. A tap on ANY sms: link sends one beacon to our server: the VID (when the pixel gave one) and the saved labels.
      The server records the tap time. The link itself is untouched: the first text is the plain "Hey bro, I'm in".
      Meta's events are meta-pixel.js's and don't change; nothing here calls Meta. */
(function(w, d){
  var page = (w.location && w.location.pathname || "/").replace(/\.html$/, "").replace(/\/index$/, "/");
  if(page !== "/" && page !== "/about") return;

  var c = w.TRYBE_CONFIG || {};
  var vid = null;
  if(c.pixelCode && c.storeId){
    // Trybe's portal snippet verbatim (Dec 7, 2026), with the pixel code and Store ID read from trybe-config.js.
    (function(w,d,p,s,u,pl,at) {
      w._trybe = w._trybe || { pixelCode: p, storeId: s, platform: pl, autoTracking: at, customDomain: "track.textsfrombro.com", serviceUrl: "https://prod-trybe-platform-6mi3j.ondigitalocean.app/attribution" };
      var script = d.createElement('script');
      script.src = u + '/pixel.js';
      script.async = true;
      script.setAttribute('data-pixel-code', p);
      script.setAttribute('data-store-id', s);
      script.setAttribute('data-platform', pl);
      script.setAttribute('data-auto-tracking', at);
      d.head.appendChild(script);
    })(w, d, c.pixelCode, c.storeId, "https://track.textsfrombro.com", "CUSTOM", "false");

    // The pixel loads async: ask for the visitor id until it answers (up to about 10 seconds).
    var keep = function(v){ if(typeof v === "string" && /^[A-Za-z0-9_.:-]{8,128}$/.test(v)) vid = v; };
    var tries = 0;
    (function wait(){
      var v = null;
      try { v = w.trybe && typeof w.trybe.getVisitorId === "function" ? w.trybe.getVisitorId() : null; } catch(e) {}
      if(v && typeof v.then === "function"){ v.then(keep, function(){}); return; }
      if(v){ keep(v); return; }
      if(++tries < 40) setTimeout(wait, 250);
    })();
  }

  // Source labels (Legal's Addendum): these keys only, `trybe` being Trybe's own link param.
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "c", "trybe"];
  var OK = /^[A-Za-z0-9._-]{1,64}$/;
  var OWN = /(^|\.)textsfrombro\.com$/i;
  var STORE = "bro_src";
  var TTL = 7 * 24 * 60 * 60 * 1000;
  function landing(){
    var out = {}, n = 0, q = null;
    try { q = new URLSearchParams(w.location.search); } catch(e) {}
    for(var i = 0; q && i < KEYS.length; i++){
      var v = q.get(KEYS[i]);
      if(v && OK.test(v)){ out[KEYS[i]] = v; n++; }
    }
    var host = "";
    try { host = d.referrer ? new URL(d.referrer).hostname : ""; } catch(e) {}
    if(host && !OWN.test(host) && OK.test(host)){ out.ref_host = host; n++; }
    return n ? out : null;
  }
  function saved(){
    try {
      var s = JSON.parse(w.localStorage.getItem(STORE) || "null");
      if(s && s.labels && typeof s.at === "number" && Date.now() - s.at < TTL) return s.labels;
      w.localStorage.removeItem(STORE);
    } catch(e) {}
    return null;
  }
  var labels = landing();
  if(labels){
    try { w.localStorage.setItem(STORE, JSON.stringify({ labels: labels, at: Date.now() })); } catch(e) {}
  } else {
    labels = saved();
  }

  // The tap: one beacon per tap on any sms: link, in the capture phase (before Messages opens). Sign up never waits on it.
  d.addEventListener("click", function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[href^="sms:"]') : null;
    if(!a) return;
    var body = JSON.stringify(vid ? { vid: vid, labels: labels || {} } : { labels: labels || {} });
    try {
      if(w.navigator.sendBeacon && w.navigator.sendBeacon("/api/trybe/tap", body)) return;
    } catch(err) {}
    try {
      if(w.fetch) w.fetch("/api/trybe/tap", { method: "POST", headers: { "Content-Type": "text/plain" }, credentials: "omit", keepalive: true, body: body }).catch(function(){});
    } catch(err) {}
  }, true);
})(window, document);
