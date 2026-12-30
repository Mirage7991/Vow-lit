import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { addDays, isDue, parse, iso } from "./logic.js";

let timer;
// Plans the next 30 days again after every change, leaving out pause days.
export function planReminders(data) {
  if (!Capacitor.isNativePlatform()) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") return;
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel(pending);

    const list = Object.values(data.resolutions), today = iso(new Date()), now = new Date();
    const { wake = "06:00", sleep = "21:30" } = data.settings;
    const notifications = [];
    const add = (id, date, time, title, body) => {
      const at = parse(date); at.setHours(...time.split(":").map(Number), 0, 0);
      if (at > now) notifications.push({ id, title, body, schedule: { at, allowWhileIdle: true } });
    };
    const active = date => !data.days[date]?.pause && list.some(r => isDue(r, date));
    for (let i = 0; i < 30; i++) {
      const date = addDays(today, i);
      if (active(addDays(date, -1))) add(i * 2 + 1, date, wake, "Good morning ☀️", "Did you complete yesterday's tasks? Fill them in.");
      if (active(date)) add(i * 2 + 2, date, sleep, "Before you sleep 🌙", "Tick today's vows.");
    }
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  }, 800);
}
