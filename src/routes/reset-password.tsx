import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — CareCall India" },
      { name: "description", content: "Choose a new password for your CareCall India account." },
      { property: "og:title", content: "Set a new password — CareCall India" },
      { property: "og:description", content: "Choose a new password for your CareCall India account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const { t } = useT();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError(t("passwordHint"));
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(t("authFailed"));
      return;
    }
    toast.success(t("passwordUpdated"));
    navigate({ to: "/home", replace: true });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pb-10 pt-12 sm:border-x">
      <p className="text-lg font-bold text-primary">{t("appName")}</p>
      <h1 className="mt-2 text-4xl font-bold">{t("newPassword")}</h1>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field label={t("newPassword")} hint={t("passwordHint")} error={error}>
          {(id, d) => (
            <TextInput id={id} aria-describedby={d} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        <Button type="submit" size="lg" disabled={busy}>
          {t("setPassword")}
        </Button>
      </form>
    </main>
  );
}
