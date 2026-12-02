"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });
import {
  Heart, Lock, LockOpen, Mail, MailOpen, Pencil, PenLine, Send, Trash, X,
} from "lucide-react";
import ConfirmDelete from "@/components/ConfirmDelete";
import { Page } from "@/components/Motion";
import PageHero from "@/components/PageHero";
import PhotoGarland from "@/components/PhotoGarland";
import Avatar from "@/components/Avatar";
import { PAGE_HEROES } from "@/lib/photos";
import VoiceButton, { appendVoice } from "@/components/VoiceButton";
import { supabase } from "@/lib/supabase";
import { runQuery, useTable } from "@/lib/db";
import { usePeople } from "@/lib/people";
import { otherSlot } from "@/lib/identity";
import { letterUnlocked, unlockHint } from "@/lib/letters";
import { useNow } from "@/lib/program";
import { MOODS, moodByKey, moodInfo, moodKeyFor, timeAgo } from "@/lib/moods";
import { heartConfetti } from "@/lib/confetti";
import { useToast } from "@/lib/toast";

export default function LettersPage() {
  const { me, mePerson, partner } = usePeople();
  const { rows: letters, refresh } = useTable("letters");
  const { rows: moods } = useTable("moods", { order: "updated_at" });
  // undefined = closed · null = new letter · letter object = editing it
  const [formLetter, setFormLetter] = useState(undefined);
  const [opening, setOpening] = useState(null);
  const toast = useToast();
  const now = useNow(30_000);

  const myMood = me && moods.find((m) => m.slot === me.slot)?.mood;
  const mySlot = me?.slot || "a";
  const writerOf = (l) => (l.written_by === mySlot ? mePerson : partner);
  // time order, not created order: sealed letters by unlock moment (soonest
  // first, mood-locked last), the wall by when it was actually read
  const byUnlockTime = (a, b) =>
    new Date(a.unlock_at || a.unlock_date || "9999") - new Date(b.unlock_at || b.unlock_date || "9999");
  const unopened = letters
    .filter((l) => l.written_by === otherSlot(mySlot) && !l.opened)
    .sort(byUnlockTime);
  const wall = letters
    .filter((l) => l.opened)
    .sort((a, b) => new Date(b.opened_at || 0) - new Date(a.opened_at || 0));
  const byMe = letters
    .filter((l) => l.written_by === mySlot && !l.opened)
    .sort(byUnlockTime);

  const openLetter = async (l) => {
    if (l.opened) {
      setOpening(l);
      return;
    }
    setOpening(l);
    heartConfetti();
    if (supabase) {
      await runQuery(
        supabase
          .from("letters")
          .update({ opened: true, opened_at: new Date().toISOString() })
          .eq("id", l.id),
        toast
      );
      refresh();
    }
  };

  const removeLetter = async (id) => {
    if (!supabase) return false;
    const ok = await runQuery(supabase.from("letters").delete().eq("id", id), toast);
    if (ok) refresh();
    return ok;
  };

  return (
    <Page className="pt-8">
      <PageHero {...PAGE_HEROES.letters} title="Love Letters" />

      <PhotoGarland
        className="mt-2"
        photos={["/assets/us-3.jpeg", "/assets/us-8.jpeg", "/assets/us-15.jpeg", "/assets/us-20.jpeg"]}
      />

      <div className="mt-6 text-center">
        <button className="btn-love" onClick={() => setFormLetter(null)} disabled={!me}>
          <PenLine size={15} /> Write a letter
        </button>
      </div>

      {/* incoming */}
      <div className="mt-10">
        <h2 className="font-bold text-wine text-lg flex items-center gap-2">
          <Mail size={18} className="text-rose-deep" /> For you 💌
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <AnimatePresence initial={false}>
            {unopened.map((l) => {
              const unlocked = letterUnlocked(l, myMood, now);
              return (
                <motion.div
                  key={l.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={`card p-5 relative ${unlocked ? "ring-2 ring-rose-deep/40" : ""}`}
                >
                  {unlocked ? (
                    <button onClick={() => openLetter(l)} className="w-full text-center">
                      <motion.div
                        animate={{ scale: [1, 1.08, 1], rotate: [0, -3, 3, 0] }}
                        transition={{ repeat: Infinity, duration: 2.2 }}
                        className="text-5xl"
                      >
                        💌
                      </motion.div>
                      <h3 className="mt-3 font-bold text-wine">{l.title}</h3>
                      <p className="mt-1 text-[11px] opacity-60">
                        from {partner?.name || "your love"} {partner?.emoji || ""}
                      </p>
                      <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-linear-to-r from-rose to-rose-deep text-on-accent text-sm font-bold">
                        <LockOpen size={14} /> It&apos;s time — open me
                      </div>
                      <p className="mt-2 text-xs opacity-60">{unlockHint(l, moodByKey, now)}</p>
                    </button>
                  ) : (
                    <div className="text-center">
                      <div className="relative w-fit mx-auto">
                        <Avatar slot={l.written_by} size={52} className="opacity-80" />
                        <span className="absolute -bottom-1 -right-1 text-xl">✉️</span>
                      </div>
                      <h3 className="mt-3 font-bold text-wine">{l.title}</h3>
                      <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blush text-wine/60 text-sm font-semibold">
                        <Lock size={13} /> Sealed with a kiss
                      </div>
                      <p className="mt-2 text-xs opacity-60">{unlockHint(l, moodByKey, now)}</p>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
          {!unopened.length && (
            <p className="text-sm opacity-50 py-6 sm:col-span-2 text-center">
              No letters waiting yet — maybe ask them to write you one? 🥺
            </p>
          )}
        </div>
      </div>

      {/* memory wall — every opened letter (both ways) hung on a string */}
      {wall.length > 0 && (
        <div className="mt-10">
          <h2 className="font-bold text-wine text-lg flex items-center gap-2">
            <MailOpen size={18} className="text-rose-deep" /> On our memory wall 🧺
          </h2>
          <div className="card mt-4 px-4 pt-1 pb-6 overflow-x-auto">
            <div className="relative min-w-max">
              {/* the twine */}
              <div className="h-0.5 bg-amber-900/30 rounded-full" />
              <div className="flex items-start justify-center gap-6 sm:gap-10 px-2">
                {wall.map((l, i) => (
                  <HangingLetter
                    key={l.id}
                    letter={l}
                    writer={writerOf(l)}
                    rotate={[-5, 4, -3, 6, -4, 3][i % 6]}
                    string={14 + (i % 3) * 10}
                    onOpen={() => setOpening(l)}
                  />
                ))}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs opacity-50 text-center">
            every opened letter hangs here — newest first · tap one to read it again
          </p>
        </div>
      )}

      {/* outgoing */}
      {byMe.length > 0 && (
        <div className="mt-10">
          <h2 className="font-bold text-wine text-lg flex items-center gap-2">
            <Send size={18} className="text-rose-deep" /> Written by you ✍️
          </h2>
          <div className="mt-4 space-y-2">
            {byMe.map((l) => (
              <div key={l.id} className="card p-4 flex items-center gap-3">
                <span className="text-2xl"></span>
                <div className="flex-1">
                  <div className="font-semibold text-wine text-sm">{l.title}</div>
                  <div className="text-xs opacity-60">
                    for {partner?.name || "them"} {partner?.emoji || ""} · {unlockHint(l, moodByKey, now)}
                  </div>
                </div>
                <button
                  onClick={() => setFormLetter(l)}
                  title="Edit & reschedule"
                  className="text-rose/60 hover:text-rose-deep transition-colors"
                >
                  <Pencil size={14} />
                </button>
                <ConfirmDelete
                  onConfirm={() => removeLetter(l.id)}
                  label={l.title}
                  className="text-rose/50 hover:text-rose-deep"
                >
                  <Trash size={14} />
                </ConfirmDelete>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* reading modal */}
      <AnimatePresence>
        {opening && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-(--overlay) p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpening(null)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.85, rotateX: -15 }}
              animate={{ scale: 1, rotateX: 0 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              className="card w-full max-w-md p-8 relative"
            >
              <button
                onClick={() => setOpening(null)}
                className="absolute top-4 right-4 text-rose-deep/60 hover:text-rose-deep"
              >
                <X size={18} />
              </button>
              <div className="text-4xl text-center">💌</div>
              <h3 className="mt-3 font-romantic text-3xl text-wine text-center">{opening.title}</h3>
              <div className="mt-4 max-h-80 overflow-y-auto">
                <p className="text-sm whitespace-pre-wrap leading-relaxed font-serif italic">
                  {opening.body}
                </p>
              </div>
              <p className="mt-4 text-sm text-rose-deep text-center font-semibold">
                — with all my love, {writerOf(opening)?.name || "your love"}{" "}
                {writerOf(opening)?.emoji || "💗"}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {formLetter !== undefined && (
          <LetterForm
            letter={formLetter}
            onClose={() => setFormLetter(undefined)}
            refresh={refresh}
            me={me}
          />
        )}
      </AnimatePresence>
    </Page>
  );
}

// a little letter pegged to the twine — sways gently, tap to re-read
function HangingLetter({ letter, writer, rotate = 0, string = 14, onOpen }) {
  return (
    <motion.button
      onClick={onOpen}
      initial={{ rotate }}
      animate={{ rotate: [rotate - 1.4, rotate + 1.4, rotate - 1.4] }}
      transition={{ duration: 4 + (letter.id % 3), repeat: Infinity, ease: "easeInOut" }}
      style={{ transformOrigin: "top center" }}
      className="w-24 sm:w-28 cursor-pointer"
      title={letter.title}
    >
      <div className="mx-auto w-px bg-amber-900/30" style={{ height: string }} />
      <div className="relative">
        {/* clothespin */}
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-2.5 h-5 rounded-sm bg-amber-700/80 shadow-sm z-10" />
        <div className="bg-[#f7ecd7] rounded-md shadow-md ring-1 ring-amber-900/15 p-2 pt-3 text-center">
          <div className="text-2xl">💝</div>
          <p className="mt-1 text-[10px] font-bold text-wine leading-tight line-clamp-2">
            {letter.title}
          </p>
          <p className="mt-1 text-[8px] text-wine/60 truncate">
            from {writer?.name || "them"} {writer?.emoji || ""}
          </p>
          <p className="text-[8px] text-wine/40">
            read {letter.opened_at ? timeAgo(letter.opened_at) : ""}
          </p>
        </div>
      </div>
    </motion.button>
  );
}

// local YYYY-MM-DD / HH:MM parts for the date+time pickers
const localParts = (ts) => {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return {
    day: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    time: `${p(d.getHours())}:${p(d.getMinutes())}`,
  };
};

function LetterForm({ onClose, refresh, me, letter }) {
  const editing = Boolean(letter);
  const [title, setTitle] = useState(letter?.title || "");
  const [body, setBody] = useState(letter?.body || "");
  const [unlockType, setUnlockType] = useState(letter?.unlock_type || "mood");
  const [mood, setMood] = useState(letter?.unlock_mood || "missing");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [day, setDay] = useState(
    letter?.unlock_at ? localParts(letter.unlock_at).day : letter?.unlock_date || ""
  );
  const [time, setTime] = useState(
    letter?.unlock_at ? localParts(letter.unlock_at).time : ""
  );
  const toast = useToast();

  // lock page scroll while the mood picker is open
  useEffect(() => {
    if (!pickerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [pickerOpen]);

  const valid =
    title.trim() && body.trim() && (unlockType === "mood" ? mood : day && time);
  const moodInfoPicked = moodInfo(mood);

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || !supabase) return;
    const payload = {
      title: title.trim(),
      body: body.trim(),
      unlock_type: unlockType,
      unlock_mood: unlockType === "mood" ? mood : "missing",
      unlock_date: null,
      unlock_at: unlockType === "date" ? new Date(`${day}T${time}`).toISOString() : null,
    };
    const q = editing
      ? supabase.from("letters").update(payload).eq("id", letter.id)
      : supabase.from("letters").insert({ ...payload, written_by: me.slot });
    const ok = await runQuery(
      q,
      toast,
      editing ? "Letter updated & resealed 💋" : "Letter sealed with a kiss 💋"
    );
    if (ok) {
      refresh();
      onClose();
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-(--overlay) p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
        className="card w-full max-w-lg p-6 sm:p-7 max-h-[90vh] overflow-y-auto relative"
      >
        {/* wax-seal header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-linear-to-br from-rose to-rose-deep text-on-accent flex items-center justify-center text-lg shadow-md shrink-0">
              💌
            </div>
            <div>
              <h3 className="font-romantic text-2xl text-wine leading-tight">
                {editing ? "Edit the letter" : "Write a letter"}
              </h3>
              <p className="text-xs opacity-60">
                {editing
                  ? "change the words or reschedule the moment — still sealed"
                  : "sealed until the right moment finds them"}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-rose-deep/60 hover:text-rose-deep">
            <X size={18} />
          </button>
        </div>

        {/* title */}
        <label className="mt-6 block">
          <span className="text-xs font-bold uppercase tracking-wide text-wine/70">Title</span>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              autoFocus
              className="input-love flex-1"
              placeholder="Open when you miss me…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <VoiceButton onResult={(t) => setTitle((v) => appendVoice(v, t))} />
          </div>
        </label>

        {/* body */}
        <label className="mt-4 block">
          <span className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-wine/70">
            Your letter
            <VoiceButton onResult={(t) => setBody((v) => appendVoice(v, t))} />
          </span>
          <textarea
            className="input-love mt-1.5 h-36 resize-none font-serif italic"
            placeholder="Pour your heart out… they'll read this exactly when they need it."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>

        {/* unlock choice */}
        <div className="mt-5">
          <span className="text-xs font-bold uppercase tracking-wide text-wine/70">
            When should it open?
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setUnlockType("mood")}
              className={`rounded-2xl border-2 p-3 text-left transition-all ${
                unlockType === "mood"
                  ? "border-rose-deep bg-blush text-wine shadow-sm"
                  : "border-line opacity-70 hover:opacity-100"
              }`}
            >
              <span className="text-xl">🥺</span>
              <span className="block mt-1 text-sm font-bold">When they feel…</span>
              <span className="block text-[11px] opacity-60">unlocks on their mood</span>
            </button>
            <button
              type="button"
              onClick={() => setUnlockType("date")}
              className={`rounded-2xl border-2 p-3 text-left transition-all ${
                unlockType === "date"
                  ? "border-rose-deep bg-blush text-wine shadow-sm"
                  : "border-line opacity-70 hover:opacity-100"
              }`}
            >
              <span className="text-xl">📅</span>
              <span className="block mt-1 text-sm font-bold">At a moment</span>
              <span className="block text-[11px] opacity-60">unlocks on a date &amp; time</span>
            </button>
          </div>
        </div>

        {unlockType === "mood" ? (
          <div className="mt-3">
            {/* same picker the home page uses */}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className={`w-full flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all ${
                moodInfoPicked
                  ? "border-rose-deep/60 bg-blush/60 hover:bg-blush"
                  : "border-dashed border-line hover:border-rose"
              }`}
            >
              <span className="text-3xl shrink-0">{moodInfoPicked?.emoji || "💭"}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-wine truncate">
                  {moodInfoPicked
                    ? `Opens when they feel ${moodInfoPicked.label || "this"}`
                    : "Tap to pick the mood"}
                </span>
                <span className="block text-[11px] opacity-60">
                  the letter waits for that exact feeling
                </span>
              </span>
              <span className="text-xs font-semibold text-rose-deep shrink-0">
                {moodInfoPicked ? "Change" : "Pick"}
              </span>
            </button>

            {pickerOpen && (
              <div
                className="fixed inset-0 z-60 flex items-center justify-center bg-(--overlay) p-4"
                onClick={() => setPickerOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  className="card w-full max-w-sm overflow-hidden overscroll-contain shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-line">
                    <span className="text-sm font-bold text-wine">
                      Pick the mood{moodInfoPicked ? ` · now ${moodInfoPicked.emoji}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(false)}
                      className="text-rose-deep/60 hover:text-rose-deep transition-colors"
                      aria-label="Close emoji picker"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="px-4 pt-3 grid grid-cols-5 gap-1.5">
                    {MOODS.map((m) => (
                      <button
                        type="button"
                        key={m.key}
                        onClick={() => { setMood(m.key); setPickerOpen(false); }}
                        title={m.label}
                        className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl border-2 text-xl transition-all ${
                          mood === m.key
                            ? "border-rose-deep bg-blush"
                            : "border-transparent hover:border-rose/50 hover:bg-blush/50"
                        }`}
                      >
                        {m.emoji}
                        <span className="text-[9px] font-semibold opacity-70 leading-none">
                          {m.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="mx-4 mt-2 mb-1 flex items-center gap-2 text-[11px] font-semibold opacity-50">
                    <span className="flex-1 border-t border-line" /> or pick anything
                    <span className="flex-1 border-t border-line" />
                  </div>
                  <EmojiPicker
                    onEmojiClick={(d) => { setMood(moodKeyFor(d.emoji)); setPickerOpen(false); }}
                    lazyLoadEmojis
                    width="100%"
                    height={440}
                    searchPlaceHolder="Search moods…"
                  />
                </motion.div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-line p-4 bg-blush/40">
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="text-xs font-bold uppercase tracking-wide text-wine/70">Date</span>
                <input
                  type="date"
                  className="input-love mt-1.5"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                />
              </label>
              <label>
                <span className="text-xs font-bold uppercase tracking-wide text-wine/70">Time</span>
                <input
                  type="time"
                  className="input-love mt-1.5"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
            </div>
            <p className="mt-2.5 text-xs opacity-60">
              it stays sealed until this exact moment — then it unlocks itself ✨
            </p>
          </div>
        )}

        <button className="btn-love w-full justify-center mt-6" disabled={!valid}>
          <Heart size={15} className="fill-current" />
          {editing ? " Save & reseal" : " Seal it with a kiss"}
        </button>
      </motion.form>
    </motion.div>
  );
}
