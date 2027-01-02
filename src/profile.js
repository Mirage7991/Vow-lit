import { VERSION, CHANGES } from "./changelog.js";

const REPO = "Mirage7991/Vow-lit";
const APPS_URL = "https://raw.githubusercontent.com/Mirage7991/my-apps/refs/heads/main/apps.json";
export const BUILD = typeof __BUILD__ === "undefined" ? 0 : __BUILD__;

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = u => /^https:\/\//i.test(u || "") ? u : "";
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

const SAFETY = [
  "Without an account, your data stays on this device only. Uninstalling or clearing app data erases it.",
  "With an account, your data is stored in Google Firebase. Security rules stop other users from reading it.",
  "The developer manages that database and can technically see what is stored there. Do not write passwords or private secrets in notes.",
  "Your password is handled by Firebase. Vowlit does not store it.",
  "Vowlit shows no ads."
];
const FAQ = [
  ["How do I use it on another phone?", "Log in with the same username or Google account. Data saved without an account does not move by itself."],
  ["I forgot my password.", "Reset works only if you signed up with an email address."],
  ["Why can't I change an old day?", "Only today and yesterday can be edited, to keep the record honest."],
  ["What does a Pause day do?", "It turns the date black and leaves it out of your score."],
  ["Reminders come late or not at all.", "Allow notifications and remove battery limits for Vowlit. Open the app at least once a month."],
  ["How do I update?", "Tap Download when the update notice appears, then open the file. Install over the old app."]
];

let apps = [];
try { apps = JSON.parse(pref("vowlit-apps")) || []; } catch {}
export function loadApps(done) {
  fetch(APPS_URL, { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(list => {
    if (!Array.isArray(list)) return;
    apps = list; pref("vowlit-apps", JSON.stringify(list)); done();
  }).catch(e => console.warn("App list not loaded", e));
}

function appTiles() {
  const others = apps.filter(a => a?.name && safeUrl(a.url) && a.name.replace(/\s/g, "").toLowerCase() !== "vowlit");
  if (!others.length) return `<small>The list needs an internet connection.</small>`;
  return `<div class="apps">${others.map(a => `<a href="${esc(a.url)}" target="_blank" rel="noopener">
    ${safeUrl(a.icon) ? `<img src="${esc(a.icon)}" alt="">` : `<i>${esc(a.name.trim()[0].toUpperCase())}</i>`}<span>${esc(a.name)}</span></a>`).join("")}</div>`;
}

let open = new Set();
document.addEventListener("toggle", e => { const k = e.target.dataset?.key; if (k) e.target.open ? open.add(k) : open.delete(k); }, true);
const fold = (key, title, body) => `<details class="card" data-key="${key}" ${open.has(key) ? "open" : ""}><summary>${title}</summary>${body}</details>`;

export const profileSections = () => `
  <section class="card"><h3>Explore my other apps</h3>${appTiles()}</section>
  ${fold("safety", "🛡️ Safety of the app", `<ul>${SAFETY.map(s => `<li>${s}</li>`).join("")}</ul>`)}
  ${fold("faq", "❓ FAQ", FAQ.map(([q, a]) => `<p><b>${q}</b><br>${a}</p>`).join(""))}
  <section class="card"><h3>💬 Feedback</h3><small>Tell me what to fix or add.</small><div class="chips"><button data-act="feedback">Write feedback</button></div></section>
  <section class="card"><h3>About</h3><p>Vowlit ${VERSION}${BUILD ? ` (build ${BUILD})` : ""}. Small vows. Lit every day.<br>Created by DVS.</p>
    <div class="chips"><button data-act="whatsnew">What's new</button><button data-act="checkupdate">Check for updates</button></div></section>`;

function popup(sheet, title, body) {
  sheet.innerHTML = `<h2>${title}</h2>${body}<div class="row"><button data-act="close">Close</button></div>`;
  sheet.showModal();
}

export function whatsNew(sheet) {
  pref("vowlit-seen", VERSION);
  popup(sheet, `What's new in ${VERSION}`, Object.entries(CHANGES).map(([t, list]) => `<h3>${t}</h3><ul>${list.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join(""));
}
export const hasNews = () => pref("vowlit-seen") !== VERSION;
export const markSeen = () => pref("vowlit-seen", VERSION);

// Returns the newer release, or null when this build is the latest.
export async function findUpdate() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: "no-store" });
  if (!res.ok) throw new Error("Update check failed (" + res.status + ")");
  const release = await res.json();
  const number = Number(/^v(\d+)/.exec(release.tag_name)?.[1]);
  const url = safeUrl(release.assets?.find(a => a.name.endsWith(".apk"))?.browser_download_url);
  return number > BUILD && url ? { url, notes: release.body || "" } : null;
}
export const updatePopup = (sheet, u) => popup(sheet, "Update available 🎉",
  `<p class="notes">${esc(u.notes)}</p><a class="primary download" href="${esc(u.url)}" target="_blank" rel="noopener">Download</a>
   <small>Open the file after it downloads and install it over this app. Do not uninstall first.</small>`);
