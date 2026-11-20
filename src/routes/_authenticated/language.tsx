import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { AppShell } from "@/components/carecall/app-shell";
import { useT } from "@/components/carecall/use-t";
import { LANGS, translate } from "@/lib/i18n";
import { useActions, useAppState } from "@/lib/store";
import { useState } from "react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/language")({
  head: () => ({
    meta: [
      { title: "Choose language — CareCall India" },
      { name: "description", content: "Choose English, Hindi or Tamil for screens and reminder calls." },
      { property: "og:title", content: "Choose language — CareCall India" },
      { property: "og:description", content: "English, हिन्दी, தமிழ்" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LanguagePage,
});

function LanguagePage() {
  const state = useAppState();
  const navigate = useNavigate();
  const { t } = useT();
  const onboarded = !!state?.profile.onboarded;
  const actions = useActions();
  const [saving, setSaving] = useState(false);

  return (
    <AppShell title={t("language")} back nav={onboarded}>
      <h2 className="text-3xl font-bold">{t("chooseLanguage")}</h2>
      <p className="mt-2 text-lg text-muted-foreground">{t("languageHint")}</p>
      <div role="radiogroup" aria-label={t("chooseLanguage")} className="mt-8 space-y-4">
        {LANGS.map((l) => {
          const selected = onboarded && state?.profile.language === l.code;
          return (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                const ok = await actions.saveProfile({ language: l.code });
                setSaving(false);
                if (ok !== null) navigate({ to: "/home" });
              }}
              className={cn(
                "flex min-h-24 w-full items-center gap-4 rounded-3xl border-2 px-6 text-left transition-colors",
                selected ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-primary",
              )}
            >
              <span className="flex-1">
                <span className="block text-3xl font-bold">{l.native}</span>
                <span className="block text-base text-muted-foreground">
                  {l.english} · {translate(l.code, "tagline")}
                </span>
              </span>
              {selected && (
                <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-7" aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </AppShell>
  );
}
