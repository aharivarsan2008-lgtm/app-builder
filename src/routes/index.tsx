import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Phone } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/carecall/use-t";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CareCall India — Welcome" },
      { name: "description", content: "Set up phone-call reminders for medicine, insulin, tasks and appointments." },
      { property: "og:title", content: "CareCall India — Welcome" },
      { property: "og:description", content: "We call you. You press 1. Nothing is missed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const { t } = useT();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
  }, [navigate]);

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
      <div className="mt-auto grid gap-4 pt-10">
        <Button asChild size="lg">
          <Link to="/auth" search={{ mode: "signup" }}>
            {t("createAccount")}
          </Link>
        </Button>
        <Button asChild size="lg" variant="soft">
          <Link to="/auth" search={{ mode: "signin" }}>
            {t("haveAccount")}
          </Link>
        </Button>
      </div>
    </main>
  );
}
