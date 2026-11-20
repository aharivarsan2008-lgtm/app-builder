import { useAppState } from "@/lib/store";
import { LOCALE, translate, type Lang, type StrKey } from "@/lib/i18n";
import { DEFAULT_TIMEZONE } from "@/lib/schedule";

export function useLang(): Lang {
  return useAppState()?.profile.language ?? "en";
}

const LONG_DATE: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" };

export function useT() {
  const state = useAppState();
  const lang: Lang = state?.profile.language ?? "en";
  const timeZone = state?.profile.timezone ?? DEFAULT_TIMEZONE;
  const t = (key: StrKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const locale = LOCALE[lang];
  /** An instant, shown on the user's (India) clock. */
  const fmtTime = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone });
  /** A wall-clock "HH:mm" value. */
  const fmtHm = (hm: string) => {
    const [h, m] = hm.split(":").map(Number);
    return new Date(Date.UTC(2000, 0, 1, h ?? 0, m ?? 0)).toLocaleTimeString(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
  };
  /** An instant's date, on the user's clock. */
  const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = LONG_DATE) => d.toLocaleDateString(locale, { ...opts, timeZone });
  /** A calendar date "yyyy-mm-dd". */
  const fmtDateKey = (key: string, opts: Intl.DateTimeFormatOptions = LONG_DATE) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12)).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  };
  const weekdayShort = (i: number) => fmtDateKey(`2023-01-0${1 + i}`, { weekday: "short" });
  return { t, lang, locale, timeZone, fmtTime, fmtHm, fmtDate, fmtDateKey, weekdayShort };
}
