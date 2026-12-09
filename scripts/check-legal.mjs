// check-legal.mjs (BRO-052, BRO-224, BRO-229): pins for the Google Calendar and Trybe text in privacy.html and terms.html.
// The site has no build step; run by hand before pushing a legal edit:  node scripts/check-legal.mjs
import { readFileSync } from "node:fs";
const page = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const privacy = page("privacy.html"), terms = page("terms.html");
let failed = 0;
const pin = (label, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); if (!ok) failed++; };

const gcal = privacy.indexOf("<h2>Google Calendar</h2>"), providers = privacy.indexOf("<h2>Service providers</h2>"), ads = privacy.indexOf("<h2>Advertising on our website</h2>");
pin("privacy: the Google Calendar h2 sits after Advertising and before Service providers", ads !== -1 && gcal > ads && providers > gcal);
const section = privacy.slice(gcal, providers);
pin("privacy: the Limited Use sentence verbatim, with its link",
  section.includes(`<p>Texts From Bro's use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>`));
pin('privacy: "without asking you first"', section.includes("without asking you first"));
pin('privacy: "ask Bro by text"', section.includes("ask Bro by text"));
pin('privacy: "deleted within an hour after it starts"', section.includes("deleted within an hour after it starts"));
pin("privacy: Information we collect points at the section",
  privacy.includes(`of your payment card from our payment processor. If you connect Google Calendar, we also collect the calendar information described under "Google Calendar".</p>`));
const calTerms = /<p>If you connect Google Calendar,[^<]*<\/p>/.exec(terms)?.[0] ?? "";
pin('terms: the Service paragraph names "Google Calendar is a trademark of Google LLC"', calTerms.includes("Google Calendar is a trademark of Google LLC."));
pin("terms: it sits after \"These are off by default.\" and before the US/Canada paragraph",
  terms.indexOf("These are off by default.</p>") < terms.indexOf(calTerms) && terms.indexOf(calTerms) < terms.indexOf("The service is offered only to users with a United States or Canadian mobile number"));
const added = section + calTerms + 'If you connect Google Calendar, we also collect the calendar information described under "Google Calendar".';
pin("no em or en dashes in the new text", !/[–—]/.test(added));
// BRO-224 Trybe + BRO-229 timing match (Legal: creator-repost-and-commission.md section 7, then trybe-timing-match.md
// Addendum edits 1 to 3 verbatim: the three Trybe paragraphs, the cookie summary line, the opt-out line). No short code.
const TRYBE_PS = [
  `<p>Our home page and about page also run a tracker from Trybe, the platform we use to work with the creators who make videos about Bro and to pay them a commission when a person they brought becomes a customer. The tracker sets a cookie on our site (named ugc_vid_…, kept for up to 7 days) and sends Trybe the pages you view, which creator's link brought you, and standard device and browser information such as your IP address and browser type.</p>`,
  `<p>On those two pages our own site code also saves, in your browser's local storage for up to 7 days, the campaign tags in the link you followed (such as the source, medium and campaign, or a creator's name) and the name of the website that referred you (the site name only, not the full address). We never save the tracking IDs that ad platforms add to links. When you tap a button that opens your Messages app, our site records the time of the tap, the visitor ID that Trybe's tracker gave your browser and these saved tags, and sends them to us. If a new person's first text to us arrives within 3 minutes after a tap, we match that text to the earliest tap not yet matched. We match by timing only, so when several people text us around the same time, a sign-up can be matched to someone else's tap, and the wrong creator or ad can be credited. We keep the matched campaign tags with your account for as long as you have one, only to count how many people each ad or creator brought us, and we delete them if you delete your account. If no text follows a tap, we delete the tap and its tags within 7 days.</p>`,
  `<p>If you start a free trial after a matched tap, we tell Trybe that a sign-up happened, sending a random order number, the plan price, the time, and the visitor ID from the matched tap. We never send Trybe your phone number, name, email address, messages or reminders, and our own site code does not send them the tags it saves. (Their trackers do see the address of the page you open, which includes any tags in the link you followed.) If you cancel or never become a paying customer, we tell Trybe to reverse the creator's credit, sending only the random order number, a random refund number and the amount. We keep a record of each order we report (the order number, amount, dates and result) linked to your account for 30 days after we report it, then we remove the link and keep the record for our accounting. We delete the stored visitor ID and the tap time once the sign-up is reported, or after 7 days if it isn't. Trybe uses this information to credit and pay the creator and handles it under its own privacy policy.</p>`,
];
const TRYBE_P = TRYBE_PS.join("\n  ");
const advert = privacy.slice(ads, gcal);
pin("privacy: Legal's Addendum Trybe paragraphs verbatim, under Advertising on our website", advert.includes(TRYBE_P));
pin("privacy: it follows the Meta paragraph and precedes the opt-out paragraph",
  advert.indexOf("never receives your phone number, your messages or your reminders.</p>") < advert.indexOf(TRYBE_P) && advert.indexOf(TRYBE_P) < advert.indexOf("<p>To limit this"));
pin("privacy: the opt-out sentence", advert.includes("block or clear cookies and site data for textsfrombro.com and facebook.com in your browser. You can still sign up if you block them; the creator just may not be credited.</p>"));
pin("privacy: Information we collect names local storage and the Trybe tracker", privacy.includes(`our own site code saves the campaign tags in your link in your browser's local storage, and the Meta Pixel and the Trybe tracker collect the information described under "Advertising on our website".</p>`));
pin("privacy: the Do Not Track paragraph names Meta and Trybe", privacy.includes(`<p>Do Not Track: our site doesn't change how it works when your browser sends a Do Not Track or Global Privacy Control signal. We don't track you across other websites ourselves. The only other companies that collect information about your activity through our site are Meta, through the Meta Pixel, and Trybe, through the tracker described under "Advertising on our website".</p>`));
pin("privacy: last updated is no longer December 6", /Last updated: December (?!6,)/.test(privacy));
pin("no em or en dashes in the Trybe text", !/[–—]/.test(TRYBE_P));
pin("privacy: Legal's 7(a2) refund sentence (tell, random refund number), the old \"ask\" sentence gone",
  privacy.includes("If you cancel or never become a paying customer, we tell Trybe to reverse the creator's credit, sending only the random order number, a random refund number and the amount.")
  && !privacy.includes("we ask Trybe to reverse the creator's credit, sending only the random order number and the amount."));
// The tracker loads on home and about ONLY.
const pages = ["index.html", "about.html", "privacy.html", "terms.html"];
for (const f of pages) {
  const html = page(f), want = f === "index.html" || f === "about.html";
  pin(`${f}: Trybe tracker ${want ? "loads" : "never loads"}`, html.includes('<script src="/trybe-pixel.js"></script>') === want && /jointrybe|track\.textsfrombro/.test(html) === false);
}
pin("privacy: the order sentence names the time and the matched tap's visitor ID", privacy.includes("sending a random order number, the plan price, the time, and the visitor ID from the matched tap.") && !privacy.includes("your visit code"));
pin("privacy: 3 minutes, earliest unmatched tap, timing can credit the wrong creator", privacy.includes("arrives within 3 minutes after a tap, we match that text to the earliest tap not yet matched.") && privacy.includes("the wrong creator or ad can be credited."));
pin("privacy: our site code never sends Trybe or Meta the saved tags (their trackers see the page address); visitor ID and tap time deleted at report or 7 days; unmatched taps within 7 days",
  privacy.includes("and our own site code does not send them the tags it saves. (Their trackers do see the address of the page you open, which includes any tags in the link you followed.)") && !privacy.includes("we don't send Trybe or Meta the campaign tags.") && privacy.includes("We delete the stored visitor ID and the tap time once the sign-up is reported, or after 7 days if it isn't.") && privacy.includes("If no text follows a tap, we delete the tap and its tags within 7 days.") && !privacy.includes("until the order is settled"));
const about = page("about.html"), index = page("index.html");
for (const [f, html] of [["privacy.html", privacy], ["about.html", about], ["index.html", index]]) {
  pin(`${f}: no short code, no ref note`, !/short code/i.test(html) && !html.includes("data-ref-note") && !html.includes("refNote") && !html.includes("BRO_OPT_IN_SUFFIX"));
}
pin("home + about: the plain prefill, the Messages line kept", index.includes(`encodeURIComponent("Hey bro, I'm in")`) && about.includes("Opens your Messages app"));
console.log(failed ? `${failed} failed` : "all pins pass");
process.exit(failed ? 1 : 0);
