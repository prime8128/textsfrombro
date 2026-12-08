/* Trybe creator tracking config (BRO-224). Both values are the Trybe Brand Portal's (Integrations > Store card >
   "Non-Shopify store", Dec 7, 2026; bro-app docs/streams/marketing/trybe-pixel-orders-api.md "OUR REAL SNIPPET").
   Emptying either turns the tracker off: the site then loads NO Trybe snippet at all. Neither value is a secret (both ship in the page), but the Orders API key (sk_...) is,
   and never belongs on this site. */
window.TRYBE_CONFIG = {
  pixelCode: "px_d751232a0b8b",
  storeId: "026992ca-1819-41f7-859c-04bb88256b8b"
};
