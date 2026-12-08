/* Trybe creator tracking (BRO-224). Loaded on the home and about pages ONLY (never Terms, Privacy, login, /go or
   the app; Legal, creator-repost-and-commission.md sections 4 and 7). Privacy describes it under "Advertising on
   our website"; that text goes live with or before this, never after.

   1. No pixel code or Store ID in trybe-config.js: nothing loads.
   2. Trybe's own snippet (platform CUSTOM, auto tracking off, our tracking domain and Trybe's service URL).
   3. Once the pixel has a visitor id, it is posted to our server, which answers with a random ref. The "text Bro"
      links then prefill "Hey bro, I'm in (ref xxxxxxxx)", so the first text connects the visit to the new account.
      Any failure keeps the plain link: sign up always works. The "short code" note under the link shows only then. */
(function(w, d){
  var c = w.TRYBE_CONFIG || {};
  if(!c.pixelCode || !c.storeId) return;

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

  var OPT_IN = encodeURIComponent("Hey bro, I'm in");
  var REF = /^[a-hjkmnp-z2-9]{8}$/;

  // Every sms: link that prefills the plain opt-in line gets the ref; links built later read BRO_OPT_IN_SUFFIX.
  function apply(ref){
    w.BRO_OPT_IN_SUFFIX = " (ref " + ref + ")";
    var links = d.querySelectorAll('a[href^="sms:"]');
    for(var i = 0; i < links.length; i++){
      var h = links[i].getAttribute("href");
      var at = h.indexOf("body=" + OPT_IN);
      if(at !== -1 && at + 5 + OPT_IN.length === h.length) links[i].setAttribute("href", h + encodeURIComponent(w.BRO_OPT_IN_SUFFIX));
    }
    // Legal C: the note under "ready to send." says what the short code is, only once a ref is on the link.
    var notes = d.querySelectorAll("[data-ref-note]");
    for(var j = 0; j < notes.length; j++) notes[j].hidden = false;
  }

  function register(vid){
    if(typeof vid !== "string" || !vid) return;
    if(!w.fetch) return;
    w.fetch("/api/trybe/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify({ vid: vid })
    }).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ if(j && REF.test(j.ref || "")) apply(j.ref); })
      .catch(function(){});
  }

  // The pixel loads async: ask for the visitor id until it answers (up to about 10 seconds).
  var tries = 0;
  (function wait(){
    var vid = null;
    try { vid = w.trybe && typeof w.trybe.getVisitorId === "function" ? w.trybe.getVisitorId() : null; } catch(e) {}
    if(vid && typeof vid.then === "function"){ vid.then(register, function(){}); return; }
    if(vid){ register(vid); return; }
    if(++tries < 40) setTimeout(wait, 250);
  })();
})(window, document);
