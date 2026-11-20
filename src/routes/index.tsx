import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Phone } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { actions, useAppState } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CareCall India — Welcome" },
      {
        name: "description",
        content: "Set up phone-call reminders for medicine, insulin, tasks and appointments.",
      },
      { property: "og:title", content: "CareCall India — Welcome" },
      { property: "og:description", content: "We call you. You press 1. Nothing is missed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

const PHONE_RE = /^\+?[0-9 ]{10,16}$/;

function Welcome() {
  const state = useAppState();
  const navigate = useNavigate();
  const { t } = useT();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (state?.profile.onboarded) navigate({ to: "/home", replace: true });
  }, [state?.profile.onboarded, navigate]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = phone.trim();
    if (!PHONE_RE.test(clean) || clean.replace(/\D/g, "").length < 10) {
      setError("Please enter a 10-digit mobile number.");
      return;
    }
    actions.saveProfile({ name: name.trim(), phone: clean });
    navigate({ to: "/language" });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pb-10 pt-12 sm:border-x">
      <div className="relative mb-8 flex size-24 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-full bg-primary animate-ring-pulse" />
        <span className="relative flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Phone className="size-11 animate-ring-shake" aria-hidden />
        </span>
      </div>
      <p className="text-lg font-bold text-primary">{t("appName")}</p>
      <h1 className="mt-2 text-4xl font-bold leading-tight">{t("tagline")}</h1>
      <p className="mt-4 text-xl text-muted-foreground">{t("welcomeBody")}</p>

      <form onSubmit={submit} className="mt-10 space-y-6" noValidate>
        <Field label={t("yourName")}>
          {(id) => (
            <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Lakshmi" />
          )}
        </Field>
        <Field label={t("phoneNumber")} hint={t("phoneHint")} error={error}>
          {(id, d) => (
            <TextInput
              id={id}
              aria-describedby={d}
              aria-invalid={!!error}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setError(undefined);
              }}
              className="text-2xl tracking-wide"
            />
          )}
        </Field>
        <Button type="submit" size="lg">
          {t("continue")}
        </Button>
      </form>
    </main>
  );
}
