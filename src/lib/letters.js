import { todayStr } from "./dates";

// A letter unlocks for its recipient when their current mood matches the
// letter's unlock_mood, or when its unlock moment arrives (unlock_at, or the
// older date-only unlock_date). Once opened it stays open forever.
export function letterUnlocked(letter, myMoodKey, now = new Date()) {
  if (letter.opened) return true;
  if (letter.unlock_type === "date") {
    if (letter.unlock_at) return new Date(letter.unlock_at) <= now;
    return letter.unlock_date && letter.unlock_date <= todayStr();
  }
  return myMoodKey != null && myMoodKey === letter.unlock_mood;
}

const fmtWhen = (ts) =>
  new Date(ts).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });

export function unlockHint(letter, moodByKey, now = new Date()) {
  if (letter.unlock_type === "date") {
    const ts = letter.unlock_at || letter.unlock_date;
    if (!ts) return "Opens on a special day";
    const ms = new Date(ts) - now;
    if (ms > 0) {
      const h = Math.floor(ms / 3_600_000);
      const m = Math.ceil((ms % 3_600_000) / 60_000);
      const d = Math.floor(h / 24);
      const inLabel = d > 0 ? `${d}d ${h % 24}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
      return `Opens ${fmtWhen(ts)} — in ${inLabel}`;
    }
    return `Opens ${fmtWhen(ts)}`;
  }
  const m = moodByKey(letter.unlock_mood);
  return `Opens when you feel ${m?.emoji || ""} ${m?.label || letter.unlock_mood}`;
}
