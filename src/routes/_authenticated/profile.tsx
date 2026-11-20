import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ChevronRight, Languages, LogOut, PhoneCall, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/carecall/app-shell";
import { Card, SectionTitle } from "@/components/carecall/bits";
import { Field, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import { LANGS } from "@/lib/i18n";
import { useActions, useAppState, type Profile } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile & test call — CareCall India" },
      { name: "description", content: "Your name, phone number, language and a test reminder call." },
      { property: "og:title", content: "Profile & test call — CareCall India" },
      { property: "og:description", content: "Update your details and try a CareCall reminder call." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const state = useAppState();
  const { t } = useT();
  return (
    <AppShell title={t("profile")}>{state && <ProfileBody profile={state.profile} />}</AppShell>
  );
}

function ProfileBody({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const lang = LANGS.find((l) => l.code === profile.language);
  const actions = useActions();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await actions.saveProfile({ name: name.trim(), phone: phone.trim() });
    if (ok !== null) toast.success(t("profileSaved"));
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: {}, replace: true });
  };

  return (
    <>
      <Card className="bg-call text-call-foreground">
        <PhoneCall className="size-10 text-accent" aria-hidden />
        <h2 className="mt-3 text-2xl font-bold">{t("testCallTitle")}</h2>
        <p className="mt-1 text-lg text-call-muted">{t("testCallBody")}</p>
        <Button asChild variant="accent" size="lg" className="mt-5">
          <Link to="/call" search={{}}>
            {t("startTestCall")}
          </Link>
        </Button>
      </Card>

      <SectionTitle>{t("editProfile")}</SectionTitle>
      <form onSubmit={save} className="space-y-5">
        <Field label={t("yourName")}>
          {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
        </Field>
        <Field label={t("phoneNumber")} hint={t("phoneHint")}>
          {(id, d) => (
            <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="text-xl tracking-wide" />
          )}
        </Field>
        <Button type="submit" size="lg">
          {t("saveProfile")}
        </Button>
      </form>

      <Link to="/language" className="mt-6 flex min-h-20 items-center gap-4 rounded-3xl border bg-card px-5 shadow-card">
        <Languages className="size-8 text-primary" aria-hidden />
        <span className="flex-1">
          <span className="block text-base text-muted-foreground">{t("language")}</span>
          <span className="block text-xl font-bold">{lang?.native}</span>
        </span>
        <ChevronRight className="size-7 text-muted-foreground" aria-hidden />
      </Link>

      <div className="mt-8 flex gap-3 rounded-3xl bg-primary-soft p-5">
        <ShieldCheck className="size-8 shrink-0 text-primary" aria-hidden />
        <div className="space-y-2 text-base">
          <p className="font-bold">{t("disclaimer")}</p>
          <p className="text-muted-foreground">{t("demoNote")}</p>
        </div>
      </div>

      <Button
        variant="ghost"
        className="mt-6 w-full text-muted-foreground"
        onClick={signOut}
      >
        <LogOut aria-hidden /> {t("signOut")}
      </Button>
    </>
  );
}
