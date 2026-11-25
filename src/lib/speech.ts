import { LANGS, translate, type Lang } from "./i18n";
import type { Voice } from "./store";

/** The full sentence spoken on a call: intro, reminder message, press-1 instruction. */
export function callScript(message: string, lang: Lang): string {
  return `${translate(lang, "speechIntro")} ${message}. ${translate(lang, "speechOutro")}`;
}

/** Speak the full call script in the reminder's own language and voice. */
export function speakCallScript(message: string, lang: Lang, voice: Voice) {
  return speak(callScript(message, lang), lang, voice);
}

/** Read the reminder message aloud with the browser's voice (demo of the call audio). */
export function speak(text: string, lang: Lang, voice: Voice) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const code = LANGS.find((l) => l.code === lang)?.speech ?? "en-IN";
  const u = new SpeechSynthesisUtterance(text);
  u.lang = code;
  u.rate = voice === "slow" ? 0.7 : 0.88;
  u.pitch = voice === "male" ? 0.8 : 1.05;
  const match = synth.getVoices().find((v) => v.lang.replace("_", "-").startsWith(code.slice(0, 2)));
  if (match) u.voice = match;
  synth.speak(u);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
