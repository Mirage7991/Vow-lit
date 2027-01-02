import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { initializeApp } from "firebase/app";
import { initializeAuth, indexedDBLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithCredential,
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut as fbSignOut } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, collection, doc, setDoc, addDoc, deleteDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { firebaseConfig } from "./firebase-config.js";

export const configured = !firebaseConfig.apiKey.startsWith("PASTE");
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
// Guest mode keeps everything on this device only.
export const cloud = configured && read("vowlit-guest") !== "1";
export function setGuest(on) {
  try { on ? localStorage.setItem("vowlit-guest", "1") : localStorage.removeItem("vowlit-guest"); } catch {}
  location.reload();
}
const empty = () => ({ resolutions: {}, days: {}, settings: {} });
let data = empty(), listener = () => {}, auth, db, uid, unsubs = [];

const merge = (a = {}, b) => {
  for (const [k, v] of Object.entries(b))
    a[k] = v && typeof v === "object" && !Array.isArray(v) ? merge(a[k] || {}, v) : v;
  return a;
};

export function init(onUser, onData, onError) {
  listener = onData;
  if (!cloud) {
    try { data = JSON.parse(localStorage.getItem("vowlit-data")) || empty(); } catch { data = empty(); }
    onUser({ displayName: "Guest" }); onData(data, true);
    return;
  }
  const app = initializeApp(firebaseConfig);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence,
    popupRedirectResolver: Capacitor.isNativePlatform() ? undefined : browserPopupRedirectResolver });
  db = initializeFirestore(app, { localCache: persistentLocalCache(),
    // Android WebViews can stall on Firestore's default connection.
    ...(Capacitor.isNativePlatform() ? { experimentalForceLongPolling: true } : {}) });
  onAuthStateChanged(auth, user => {
    unsubs.forEach(u => u()); unsubs = []; data = empty(); uid = user?.uid;
    onUser(user);
    if (!user) return;
    // Show the last copy at once; the server's data replaces it when it arrives.
    const key = "vowlit-cache-" + uid, cached = read(key), ready = new Set();
    let shown = false;
    const show = () => {
      const synced = ready.size === 3;
      shown = true;
      if (synced) try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
      listener(data, synced);
    };
    if (cached) try { data = JSON.parse(cached); show(); } catch {}
    const timer = setTimeout(() => { if (!shown) show(); }, 2000);
    unsubs.push(() => clearTimeout(timer));
    const watch = (name, apply) => unsubs.push(onSnapshot(name === "settings" ? doc(db, "users", uid, "meta", "settings") : collection(db, "users", uid, name),
      snap => { apply(snap); ready.add(name); if (shown || ready.size === 3) show(); }, onError));
    watch("resolutions", s => data.resolutions = Object.fromEntries(s.docs.map(d => [d.id, d.data()])));
    watch("days", s => data.days = Object.fromEntries(s.docs.map(d => [d.id, d.data()])));
    watch("settings", s => data.settings = s.data() || {});
  });
}

// Firebase signs in with an email, so a plain username gets a private made-up domain.
const DOMAIN = "@vowlit.local";
const toEmail = name => name.includes("@") ? name : name + DOMAIN;
export const displayName = user => (user.displayName || user.email || "").replace(DOMAIN, "");

export const signIn = (name, password) => signInWithEmailAndPassword(auth, toEmail(name), password);
export const register = (name, password) => createUserWithEmailAndPassword(auth, toEmail(name), password);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export async function signInGoogle() {
  if (!Capacitor.isNativePlatform()) return signInWithPopup(auth, new GoogleAuthProvider());
  const res = await FirebaseAuthentication.signInWithGoogle();
  return signInWithCredential(auth, GoogleAuthProvider.credential(res.credential?.idToken));
}
export async function signOut() {
  if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => {});
  try { localStorage.removeItem("vowlit-cache-" + uid); } catch {}
  await fbSignOut(auth);
}

// Data saved in guest mode, offered for copying after a login.
export function guestData() {
  try { const d = JSON.parse(read("vowlit-data")); return d && Object.keys(d.resolutions || {}).length ? d : null; } catch { return null; }
}
export function copyGuestData(onError) {
  const d = guestData(); if (!d) return;
  for (const [id, r] of Object.entries(d.resolutions)) save("resolutions", id, r, onError);
  for (const [id, day] of Object.entries(d.days || {})) save("days", id, day, onError);
  if (Object.keys(d.settings || {}).length) save("settings", null, d.settings, onError);
}

export function removeResolution(id, onError = console.error) {
  if (cloud) { deleteDoc(doc(db, "users", uid, "resolutions", id)).catch(onError); return; }
  delete data.resolutions[id];
  try { localStorage.setItem("vowlit-data", JSON.stringify(data)); } catch (e) { onError(e); }
  listener(data, true);
}

// kind: "resolutions" | "days" | "settings"
export function save(kind, id, patch, onError = console.error) {
  if (cloud) {
    const ref = kind === "settings" ? doc(db, "users", uid, "meta", "settings") : doc(db, "users", uid, kind, id);
    setDoc(ref, patch, { merge: true }).catch(onError); // not awaited, so it also works offline
    return;
  }
  if (kind === "settings") merge(data.settings, patch);
  else data[kind][id] = merge(data[kind][id], patch);
  try { localStorage.setItem("vowlit-data", JSON.stringify(data)); } catch (e) { onError(e); }
  listener(data, true);
}

export const sendFeedback = (type, message, build) => addDoc(collection(db, "feedback"),
  { uid, name: displayName(auth.currentUser), type, message, build, at: serverTimestamp() });
