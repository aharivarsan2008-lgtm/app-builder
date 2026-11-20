import { useAppState } from "@/lib/store";
import { LOCALE, translate, type Lang, type StrKey } from "@/lib/i18n";

export function useLang(): Lang {
  return useAppState()?.profile.language ?? "en";
}

export function useT() {
  const lang = useLang();
  const t = (key: StrKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const locale = LOCALE[lang];
  const fmtTime = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const fmtHm = (hm: string) => {
    const [h, m] = hm.split(":").map(Number);
    const d = new Date();
    d.setHours(h ?? 0, m ?? 0, 0, 0);
    return fmtTime(d);
  };
  const fmtDate = (d: Date, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
    d.toLocaleDateString(locale, opts);
  const weekdayShort = (i: number) => fmtDate(new Date(2023, 0, 1 + i), { weekday: "short" });
  return { t, lang, locale, fmtTime, fmtHm, fmtDate, weekdayShort };
}
