import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChoiceGroup, Field, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { supabase } from "@/integrations/supabase/client";

interface AuthSearch {
  mode?: "signin" | "signup";
  redirect?: string;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): AuthSearch => {
    const out: AuthSearch = {};
    if (s["mode"] === "signin" || s["mode"] === "signup") out.mode = s["mode"];
    if (typeof s["redirect"] === "string") out.redirect = s["redirect"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Sign in — CareCall India" },
      { name: "description", content: "Sign in or create a CareCall India account with your email or phone number." },
      { property: "og:title", content: "Sign in — CareCall India" },
      { property: "og:description", content: "Phone-call reminders for elders, saved safely to your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

/** Only same-site paths are allowed as a return address. */
function safeRedirect(r: string | undefined): string {
  if (!r) return "/home";
  try {
    const u = new URL(r, window.location.origin);
    return u.origin === window.location.origin ? u.pathname + u.search : "/home";
  } catch {
    return "/home";
  }
}

const toE164 = (p: string) => {
  const digits = p.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
};

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { t } = useT();
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signin");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const done = () => navigate({ to: safeRedirect(search.redirect), replace: true });

  const submitEmail = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!email.trim() || password.length < 8 || (mode === "signup" && !name.trim())) {
      setError(t("required"));
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: name.trim(), phone_number: phone.trim() === "+91" ? "" : phone.trim() },
        },
      });
      setBusy(false);
      if (err) {
        const msg = err.message.toLowerCase();
        setError(
          msg.includes("registered")
            ? t("emailTaken")
            : err.code === "weak_password" || msg.includes("weak")
              ? t("weakPassword")
              : t("authFailed"),
        );
        return;
      }
      if (data.session) navigate({ to: "/language", replace: true });
      else setError(t("authFailed"));
      return;
    }
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(t("authFailed"));
      return;
    }
    done();
  };

  const sendCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    const num = toE164(phone);
    if (num.replace(/\D/g, "").length < 11 || (mode === "signup" && !name.trim())) {
      setError(t("required"));
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithOtp({
      phone: num,
      options: { data: { full_name: name.trim(), phone_number: phone.trim() } },
    });
    setBusy(false);
    if (err) {
      setError(err.message.toLowerCase().includes("provider") || err.message.toLowerCase().includes("unsupported") ? t("phoneNotReady") : t("authFailed"));
      return;
    }
    setCodeSentTo(num);
  };

  const verifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!codeSentTo) return;
    setBusy(true);
    const { error: err } = await supabase.auth.verifyOtp({ phone: codeSentTo, token: code.trim(), type: "sms" });
    setBusy(false);
    if (err) {
      setError(t("authFailed"));
      return;
    }
    done();
  };

  const forgot = async () => {
    if (!email.trim()) {
      setError(t("email"));
      return;
    }
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (err) setError(t("authFailed"));
    else toast.success(t("resetSent"));
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pb-10 pt-10 sm:border-x">
      <p className="text-lg font-bold text-primary">{t("appName")}</p>
      <h1 className="mt-2 text-4xl font-bold leading-tight">{mode === "signup" ? t("createAccount") : t("signIn")}</h1>

      <div className="mt-8">
        <ChoiceGroup
          legend={t("signInMethod")}
          name="method"
          value={method}
          onChange={(m) => {
            setMethod(m);
            setError(undefined);
            setCodeSentTo(null);
          }}
          choices={[
            { value: "email", label: t("useEmail") },
            { value: "phone", label: t("usePhone") },
          ]}
        />
      </div>

      {method === "email" ? (
        <form onSubmit={submitEmail} className="mt-6 space-y-5" noValidate>
          {mode === "signup" && (
            <>
              <Field label={t("yourName")}>
                {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
              </Field>
              <Field label={t("phoneNumber")} hint={t("phoneHint")}>
                {(id, d) => (
                  <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="text-xl tracking-wide" />
                )}
              </Field>
            </>
          )}
          <Field label={t("email")}>
            {(id) => <TextInput id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label={t("password")} hint={mode === "signup" ? t("passwordHint") : undefined} error={error}>
            {(id, d) => (
              <TextInput
                id={id}
                aria-describedby={d}
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" size="lg" disabled={busy}>
            {mode === "signup" ? t("createAccount") : t("signIn")}
          </Button>
          {mode === "signin" && (
            <Button type="button" variant="link" className="w-full" onClick={forgot}>
              {t("forgotPassword")}
            </Button>
          )}
        </form>
      ) : !codeSentTo ? (
        <form onSubmit={sendCode} className="mt-6 space-y-5" noValidate>
          {mode === "signup" && (
            <Field label={t("yourName")}>
              {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
            </Field>
          )}
          <Field label={t("phoneNumber")} hint={t("phoneHint")} error={error}>
            {(id, d) => (
              <TextInput id={id} aria-describedby={d} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="text-2xl tracking-wide" />
            )}
          </Field>
          <Button type="submit" size="lg" disabled={busy}>
            {t("sendCode")}
          </Button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="mt-6 space-y-5" noValidate>
          <p className="text-lg">
            {t("codeSent")} <strong className="tracking-wide">{codeSentTo}</strong>
          </p>
          <Field label={t("enterCode")} error={error}>
            {(id, d) => (
              <TextInput id={id} aria-describedby={d} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} className="text-3xl tracking-[0.4em]" />
            )}
          </Field>
          <Button type="submit" size="lg" disabled={busy || code.trim().length < 6}>
            {t("verify")}
          </Button>
          <Button type="button" variant="link" className="w-full" onClick={() => setCodeSentTo(null)}>
            {t("changeNumber")}
          </Button>
        </form>
      )}

      <Button
        type="button"
        variant="soft"
        size="lg"
        className="mt-8"
        onClick={() => {
          setMode(mode === "signup" ? "signin" : "signup");
          setError(undefined);
        }}
      >
        {mode === "signup" ? t("haveAccount") : t("noAccount")}
      </Button>
    </main>
  );
}
