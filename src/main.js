import { T } from "./text.js";
import { iso, parse, addDays, dayStatus, LEVELS } from "./logic.js";
import * as store from "./store.js";
import { Capacitor } from "@capacitor/core";
import * as profile from "./profile.js";
import { planReminders } from "./reminders.js";

const app = document.getElementById("app"), sheet = document.getElementById("sheet");
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const today = () => iso(new Date());

let user, data, tab = "today", date = today(), month = today().slice(0, 7), booted = false, update = null, updateShown = false, synced = false, slide = 0, seen = today();

const applyTheme = () => document.documentElement.dataset.theme = pref("vowlit-theme") || "auto";
const toast = msg => { const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 3500); };
const fail = e => { console.error(e); toast("Something went wrong: " + (e?.code || e?.message || e)); };
const logo = `<div class="logo"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="flame" d="M50 8C62 27 76 39 76 58a26 26 0 0 1-52 0C24 45 33 37 39 28c2 9 5 13 10 15C45 30 46 19 50 8Z"/><path class="tick" d="M37 62l9 9 18-19"/></svg></div>`;

function render() {
  if (!booted) return;
  if (!pref("vowlit-intro")) return intro();
  if (user === undefined) return;
  if (!user) return login();
  if (!data) { app.innerHTML = `<div class="center">${logo}<p>Loading your vows…</p></div>`; return; }
  const view = { today: dayView, cal: calendar, more }[tab]();
  app.innerHTML = `<main>${view}</main><nav>${Object.entries(T.tabs).map(([k, v]) =>
    `<button data-act="tab" data-v="${k}" class="${tab === k ? "on" : ""}">${{ today: "✅", cal: "📅", more: "👤" }[k]}<span>${v}</span></button>`).join("")}</nav>`;
  popups();
}

function popups() {
  if (sheet.open) return;
  if (profile.hasNews()) profile.whatsNew(sheet);
  else if (update && !updateShown) { updateShown = true; profile.updatePopup(sheet, update); }
}

function intro() {
  if (slide < T.slides.length) {
    const [icon, title, body] = T.slides[slide];
    app.innerHTML = `<div class="center"><div class="page"><div class="big">${icon}</div><h2>${title}</h2><p>${body}</p></div>
      <div class="dots">${T.slides.map((_, i) => `<i class="${i === slide ? "on" : ""}"></i>`).join("")}</div>
      <button class="primary" data-act="next">${T.next}</button><button class="link" data-act="skip">${T.skip}</button></div>`;
  } else {
    app.innerHTML = `<div class="center"><div class="page">${logo}<p>${T.challenge}</p><h1>${T.ask}</h1></div>
      <button class="primary" data-act="begin">${T.begin}</button></div>`;
  }
}

const login = () => app.innerHTML = `<div class="center">${logo}<h1>${T.name}</h1><p>${T.signInNote}</p>
  <form class="card" data-form="auth" style="width:100%;text-align:left;display:grid;gap:6px">
    <label>${T.username}<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100" required></label>
    <label>${T.password}<input name="password" type="password" autocomplete="current-password" minlength="6" required></label>
    <label><input type="checkbox" data-act="show"> ${T.show}</label>
    <button class="primary" value="login">${T.logIn}</button><button value="create">${T.create}</button>
    <button type="button" class="link" data-act="forgot">${T.forgot}</button>
  </form><small>${T.or}</small>
  <button class="wide" data-act="google">${T.google}</button>
  <button class="wide" data-act="guest">${T.guest}</button><small>${T.guestNote}</small></div>`;

const AUTH_ERRORS = {
  "auth/invalid-credential": "Wrong username or password.",
  "auth/email-already-in-use": "That username is taken. Try another, or log in.",
  "auth/weak-password": "Use at least 6 characters for the password.",
  "auth/invalid-email": "That email address is not valid.",
  "auth/operation-not-allowed": "Turn on Email/Password in Firebase > Authentication.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes.",
  "auth/network-request-failed": "No internet connection."
};
const authFail = e => AUTH_ERRORS[e?.code] ? toast(AUTH_ERRORS[e.code]) : fail(e);

const list = () => Object.entries(data.resolutions).map(([id, r]) => ({ ...r, id }));

function dayView() {
  const day = data.days[date] || {}, now = today(), yest = addDays(now, -1);
  const s = dayStatus(list(), day, date, now);
  const editable = date === now || date === yest;
  const [quote, who] = T.quotes[Math.floor(parse(now).getTime() / 864e5) % T.quotes.length];
  const y = dayStatus(list(), data.days[yest], yest, now);
  const open = y.paused ? 0 : y.due.filter(r => !data.days[yest]?.done?.[r.id] && !data.days[yest]?.reasons?.[r.id]).length;
  const label = date === now ? "Today" : date === yest ? "Yesterday" : parse(date).toLocaleDateString("en-IN", { weekday: "short" });
  const pct = s.pct ?? 0;

  return `<header><div><h1>${label}</h1><small>${parse(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</small></div>
    <div class="ring" style="--p:${pct}">${s.paused ? "⏸️" : s.due.length ? pct + "%" : "–"}</div></header>
  <blockquote>“${quote}”<cite>${who}</cite></blockquote>
  ${date === now && open ? `<button class="banner" data-act="goto" data-v="${yest}">⏰ ${open} task(s) from yesterday need a tick or a reason</button>` : ""}
  ${date !== now ? `<button class="link" data-act="goto" data-v="${now}">← Back to today</button>` : ""}
  ${s.paused ? `<section class="card dark"><h3>Pause day</h3><p>${esc(day.pause.reason)}</p>${date >= yest ? `<button data-act="resume">Resume this day</button>` : ""}</section>`
    : s.due.map(r => task(r.id, r, day, editable)).join("") || `<p class="empty">${synced ? "No vows for this day." : "Syncing your vows…"}</p>`}
  ${!editable && !s.paused && date < yest ? `<p class="empty">Only today and yesterday can be changed.</p>` : ""}
  ${day.extra || (synced && (date === now || date === yest)) ? extras(day) : ""}
  <div class="row"><button class="primary" data-act="add">+ Add resolution</button>
  ${!s.paused && date >= yest ? `<button data-act="pause">⏸️ Pause day</button>` : ""}</div>`;
}

function task(id, r, day, editable) {
  const done = !!day.done?.[id], log = day.logs?.[id] || {}, reason = day.reasons?.[id];
  const meta = [r.kind === "avoid" ? "Avoid" : r.kind === "time" ? "At " + r.time : "Do",
    log.steps && log.steps + " steps", log.km && log.km + " km", log.exercise, log.reps && log.reps + " reps", log.note].filter(Boolean).join(" · ");
  return `<section class="card ${done ? "done" : ""}">
    <div class="line"><div class="grow"><h3>${esc(r.title)}</h3><small>${esc(meta)}</small>${reason && !done ? `<small class="why">Missed: ${esc(reason)}</small>` : ""}</div>
    <button class="link" data-act="edit" data-id="${id}" aria-label="Edit ${esc(r.title)}">✎</button>
    <button class="link" data-act="delete" data-id="${id}" aria-label="Delete ${esc(r.title)}">🗑</button></div>
    ${editable ? `<div class="chips"><button class="${done ? "on" : "primary"}" data-act="tick" data-id="${id}" aria-pressed="${done}">${done ? "✓ Done (tap to undo)" : "Mark done"}</button>
    <button data-act="log" data-id="${id}">${r.log && r.log !== "note" ? "Add log" : "Add note"} (optional)</button>
    ${done ? "" : `<button data-act="reason" data-id="${id}">Couldn't do it</button>`}</div>` : done ? `<small>✓ Done</small>` : ""}</section>`;
}

function extras(day) {
  const x = day.extra || {};
  const shown = [x.weight && "Weight: " + x.weight + " kg", x.food && "Food: " + x.food, x.note && "Note: " + x.note].filter(Boolean);
  return `<section class="card"><h3>Extras (optional)</h3>${shown.map(t => `<small>${esc(t)}</small>`).join("") || `<small>Weight, food control and notes. They do not change your score.</small>`}
    <div class="chips"><button data-act="extra">${shown.length ? "Edit" : "+ Add"}</button></div></section>`;
}

function extraForm() {
  const x = data.days[date]?.extra || {};
  dialog("Extras (all optional)", `
    <label>Weight (kg)<input type="number" name="weight" min="1" max="400" step="0.1" value="${esc(x.weight)}"></label>
    <label>Food control<input name="food" maxlength="200" value="${esc(x.food)}" placeholder="What I ate or avoided"></label>
    <label>Note<input name="note" maxlength="300" value="${esc(x.note)}"></label>`, "extra");
}

function calendar() {
  const first = parse(month + "-01"), count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const all = list();
  let cells = "<i></i>".repeat(first.getDay());
  for (let n = 1; n <= count; n++) {
    const d = `${month}-${String(n).padStart(2, "0")}`, s = dayStatus(all, data.days[d], d, today());
    cells += `<button class="cell ${s.cls} ${d === today() ? "now" : ""}" data-act="goto" data-v="${d}"><b>${n}</b><span>${s.emoji}</span><small>${s.pct === null || s.paused ? "" : s.pct + "%"}</small></button>`;
  }
  return `<header><button data-act="month" data-v="-1" aria-label="Previous month">‹</button><h1>${first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h1><button data-act="month" data-v="1" aria-label="Next month">›</button></header>
    <div class="grid">${["S","M","T","W","T","F","S"].map(d => `<em>${d}</em>`).join("")}${cells}</div>
    <div class="legend">${LEVELS.map(([min, e, c], i) => `<span class="${c}">${e} ${i === 0 ? "100" : min + "–" + (LEVELS[i-1][0] - 1)}%</span>`).join("")}<span class="paused">⏸️ Pause</span></div>`;
}

function more() {
  const { wake = "06:00", sleep = "21:30" } = data.settings, theme = pref("vowlit-theme") || "auto";
  return `${update ? `<button class="banner" data-act="showupdate">⬇️ Update available. Tap to download.</button>` : ""}<header><div><h1>Profile</h1><small>${esc(store.cloud ? store.displayName(user) : user.displayName)}</small></div></header>
  <form class="card" data-form="times"><h3>Reminders (Android app)</h3>
    <label>Morning: fill yesterday<input type="time" name="wake" value="${wake}" required></label>
    <label>Night: tick today<input type="time" name="sleep" value="${sleep}" required></label><button class="primary">Save times</button></form>
  <section class="card"><h3>Theme</h3><div class="chips">${["auto","light","dark"].map(t => `<button data-act="theme" data-v="${t}" class="${t === theme ? "on" : ""}">${t}</button>`).join("")}</div></section>
  ${store.cloud && store.guestData() && pref("vowlit-copied") !== user.uid ? `<section class="card"><h3>Device data found</h3><p>Copy what you saved without an account into this one?</p><div class="chips"><button data-act="copy">Copy now</button></div></section>` : ""}
  ${profile.profileSections()}
  ${store.cloud ? `<button data-act="signout">Sign out</button>` : `<p class="empty">${T.guestNote}</p>${store.configured ? `<button class="wide" data-act="account">Log in or create account</button>` : ""}`}`;
}

const dialog = (title, body, name, id = "", action = "Save") => {
  sheet.innerHTML = `<form data-form="${name}" data-id="${id}"><h2>${title}</h2>${body}
    <div class="row"><button type="button" data-act="close">Cancel</button><button class="primary">${action}</button></div></form>`;
  sheet.showModal();
};
const opt = (list, value) => list.map(([v, t]) => `<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`).join("");

function resolutionForm(id) {
  const r = data.resolutions[id] || { title: "", kind: "do", repeat: "daily", n: 10, days: [], log: "note", time: "06:00", start: date < today() ? today() : date };
  dialog(id ? "Edit resolution" : "New resolution", `
    <label>What is your vow?<input name="title" maxlength="60" required value="${esc(r.title)}" placeholder="No sugar"></label>
    <label>Type<select name="kind">${opt([["do","Do it"],["avoid","Avoid it"],["time","At a fixed time"]], r.kind)}</select></label>
    <label data-if="kind=time">Time<input type="time" name="time" value="${r.time || "06:00"}"></label>
    <label>Repeat<select name="repeat">${opt([["daily","Every day"],["alternate","Alternate days"],["every","Every N days"],["weekdays","Chosen weekdays"]], r.repeat)}</select></label>
    <label data-if="repeat=every">Every how many days?<input type="number" name="n" min="2" max="365" value="${r.n || 10}"></label>
    <fieldset data-if="repeat=weekdays">${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d, i) => `<label class="day"><input type="checkbox" name="days" value="${i}" ${r.days?.includes(i) ? "checked" : ""}>${d}</label>`).join("")}</fieldset>
    <label>What to log<select name="log">${opt([["note","Note only"],["walk","Walking: steps and km"],["distance","Running or cycling: km"],["exercise","Exercise: type and reps"]], r.log)}</select></label>
    <label>Start date<input type="date" name="start" value="${r.start}" required></label>
    ${id ? `<button type="button" class="link danger" data-act="remove" data-id="${id}">Stop from today (past days are kept)</button>
    <button type="button" class="link danger" data-act="delete" data-id="${id}">Delete permanently</button>` : ""}`, "resolution", id);
  showIf();
}
function showIf() {
  sheet.querySelectorAll("[data-if]").forEach(el => { const [k, v] = el.dataset.if.split("="); el.hidden = sheet.querySelector(`[name=${k}]`).value !== v; });
}

function logForm(id) {
  const r = data.resolutions[id], log = data.days[date]?.logs?.[id] || {};
  const f = (name, label, type) => `<label>${label}<input name="${name}" type="${type}" ${type === "number" ? 'min="0" step="any"' : 'maxlength="120"'} value="${esc(log[name])}"></label>`;
  const fields = { walk: f("steps","Steps","number") + f("km","Distance (km)","number"), distance: f("km","Distance (km)","number"),
    exercise: f("exercise","Exercise type","text") + f("reps","Reps","number") }[r.log] || "";
  dialog(esc(r.title), fields + f("note","Note","text"), "log", id);
}

function pauseForm() {
  const saved = data.settings.pauseReasons || [];
  dialog("Pause day", `<p>Paused days turn black and are not counted.</p>
    <label>From<input type="date" name="from" value="${date}" min="${addDays(today(), -1)}" required></label>
    <label>To<input type="date" name="to" value="${date}" min="${addDays(today(), -1)}" required></label>
    ${saved.length ? `<div class="chips">${saved.map(x => `<button type="button" data-act="use" data-v="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
    <label>Reason<input name="reason" maxlength="80" required placeholder="Trip, travel, function…"></label>`, "pause");
}

const acts = {
  next: () => { slide++; render(); },
  skip: () => { slide = T.slides.length; render(); },
  begin: () => { pref("vowlit-intro", "1"); profile.markSeen(); render(); },
  show: el => el.form.password.type = el.checked ? "text" : "password",
  forgot: el => {
    const email = el.form.username.value.trim();
    if (!email.includes("@")) return toast("Reset works only for email logins. Type your email above first.");
    store.resetPassword(email).then(() => toast("If that account exists, a reset link has been sent.")).catch(authFail);
  },
  signout: () => store.signOut().catch(fail),
  google: () => store.signInGoogle().catch(authFail),
  guest: () => store.setGuest(true),
  account: () => store.setGuest(false),
  copy: () => { store.copyGuestData(fail); pref("vowlit-copied", user.uid); toast("Copied into your account"); render(); },
  tab: el => { tab = el.dataset.v; if (tab === "today") date = today(); render(); },
  goto: el => { date = el.dataset.v; tab = "today"; render(); },
  month: el => { const d = parse(month + "-01"); d.setMonth(d.getMonth() + Number(el.dataset.v)); month = iso(d).slice(0, 7); render(); },
  theme: el => { pref("vowlit-theme", el.dataset.v); applyTheme(); render(); },
  add: () => resolutionForm(""),
  edit: el => resolutionForm(el.dataset.id),
  remove: el => { if (confirm("Stop this resolution from today?")) { store.save("resolutions", el.dataset.id, { end: today() }, fail); sheet.close(); } },
  tick: el => { const id = el.dataset.id; store.save("days", date, { done: { [id]: !data.days[date]?.done?.[id] } }, fail); },
  log: el => logForm(el.dataset.id),
  extra: extraForm,
  delete: el => {
    const id = el.dataset.id;
    if (!confirm(`Delete "${data.resolutions[id]?.title}" for good? It will also be removed from past days' scores.`)) return;
    if (sheet.open) sheet.close();
    store.removeResolution(id, fail);
  },
  reason: el => { const id = el.dataset.id; dialog("Why was it missed?", `<label>Reason<input name="reason" maxlength="120" required value="${esc(data.days[date]?.reasons?.[id])}"></label>`, "reason", id); },
  pause: pauseForm,
  resume: () => store.save("days", date, { pause: null }, fail),
  use: el => sheet.querySelector("[name=reason]").value = el.dataset.v,
  close: () => sheet.close(),
  whatsnew: () => profile.whatsNew(sheet),
  showupdate: () => profile.updatePopup(sheet, update),
  checkupdate: () => {
    if (!Capacitor.isNativePlatform() || !profile.BUILD) return toast("The webpage is always the latest version.");
    profile.findUpdate().then(u => { update = u; u ? profile.updatePopup(sheet, u) : toast("You have the latest version."); }).catch(fail);
  },
  feedback: () => {
    if (!store.cloud) return toast("Log in to send feedback.");
    dialog("Feedback", `<label>Type<select name="type">${opt([["idea","Idea"],["problem","Problem"],["praise","What I like"]], "idea")}</select></label>
      <label>Message<textarea name="message" rows="5" maxlength="2000" required></textarea></label>`, "feedback", "", "Send");
  }
};

const forms = {
  auth: (f, _, button) => {
    const name = f.get("username").trim().toLowerCase(), password = f.get("password");
    if (!name.includes("@") && !/^[a-z0-9._]{3,20}$/.test(name)) return "Username: 3 to 20 letters, numbers, dot or underscore.";
    (button === "create" ? store.register : store.signIn)(name, password).catch(authFail);
  },
  resolution: (f, id) => {
    const days = f.getAll("days").map(Number);
    if (f.get("repeat") === "weekdays" && !days.length) return "Choose at least one weekday.";
    store.save("resolutions", id || crypto.randomUUID(), { title: f.get("title").trim(), kind: f.get("kind"), time: f.get("time"),
      repeat: f.get("repeat"), n: Number(f.get("n")), days, log: f.get("log"), start: f.get("start") }, fail);
  },
  log: (f, id) => store.save("days", date, { logs: { [id]: Object.fromEntries(f) } }, fail),
  reason: (f, id) => store.save("days", date, { reasons: { [id]: f.get("reason").trim() } }, fail),
  pause: f => {
    const reason = f.get("reason").trim(), from = f.get("from"), to = f.get("to");
    if (to < from || to > addDays(from, 59)) return "Choose an end date within 60 days of the start.";
    for (let d = from; d <= to; d = addDays(d, 1)) store.save("days", d, { pause: { reason } }, fail);
    const old = data.settings.pauseReasons || [];
    store.save("settings", null, { pauseReasons: [reason, ...old.filter(x => x !== reason)].slice(0, 8) }, fail);
  },
  extra: f => store.save("days", date, { extra: Object.fromEntries(f) }, fail),
  feedback: f => {
    const message = f.get("message").trim();
    if (!message) return "Write a message first.";
    store.sendFeedback(f.get("type"), message, profile.BUILD).then(() => toast("Feedback sent. Thank you!")).catch(fail);
  },
  times: f => { store.save("settings", null, { wake: f.get("wake"), sleep: f.get("sleep") }, fail); toast("Reminder times saved"); }
};

document.addEventListener("click", e => { const el = e.target.closest("[data-act]"); if (el) acts[el.dataset.act](el); });
document.addEventListener("change", () => sheet.open && showIf());
document.addEventListener("submit", e => {
  e.preventDefault();
  const form = e.target, error = forms[form.dataset.form](new FormData(form), form.dataset.id, e.submitter?.value);
  if (error) return toast(error);
  if (sheet.open) sheet.close();
});
// If the app was left open overnight, move to the new day.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && seen !== today()) { seen = date = today(); render(); if (data && synced) planReminders(data); }
});

applyTheme();
profile.loadApps(() => { if (tab === "more") render(); });
if (Capacitor.isNativePlatform() && profile.BUILD)
  profile.findUpdate().then(u => { update = u; if (u) render(); }).catch(e => console.warn(e));
app.innerHTML = `<div class="center splash">${logo}<h1>${T.name}</h1><p class="by">${T.by}</p></div>`;
setTimeout(() => { booted = true; render(); }, 1400);
try {
  store.init(u => { user = u || null; data = undefined; if (sheet.open) sheet.close(); render(); },
    (d, done) => { data = d; synced = done; render(); if (done) planReminders(d); }, fail);
} catch (e) { fail(e); }
