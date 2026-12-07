/* Trybe creator tracking config (BRO-224). Fill both from the Trybe Brand Portal (Integrations > Universal Pixel)
   once the Universal Pixel is enabled and track.textsfrombro.com is verified. While either is empty the site loads
   NO Trybe snippet at all. Neither value is a secret (both ship in the page), but the Orders API key (sk_...) is,
   and never belongs on this site. */
window.TRYBE_CONFIG = {
  pixelCode: "",  // starts px_
  storeId: ""
};
