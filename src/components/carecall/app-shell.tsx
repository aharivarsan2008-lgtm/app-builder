import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, History, House, Pill, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useAppQuery } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "./use-t";

const NAV = [
  { to: "/home", key: "home", icon: House },
  { to: "/medicine", key: "medicine", icon: Pill },
  { to: "/history", key: "navCalls", icon: History },
  { to: "/profile", key: "profile", icon: UserRound },
] as const;

export function AppShell({
  title,
  back,
  nav = true,
  action,
  children,
}: {
  title?: string;
  back?: boolean;
  nav?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  const query = useAppQuery();
  const state = query.data;
  const { t, lang } = useT();
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:border-x">
      {title && (
        <header className="sticky top-0 z-30 flex min-h-18 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
          {back && (
            <button
              type="button"
              onClick={() => router.history.back()}
              className="inline-flex size-13 items-center justify-center rounded-full text-foreground hover:bg-muted"
              aria-label={t("back")}
            >
              <ArrowLeft className="size-7" aria-hidden />
            </button>
          )}
          <h1 className={cn("flex-1 truncate text-2xl font-bold", !back && "pl-2")}>{title}</h1>
          {action}
        </header>
      )}
      <main className={cn("flex-1 px-5 pt-4", nav ? "pb-36" : "pb-10")}>
        {state ? (
          children
        ) : query.isError ? (
          <div role="alert" className="mt-24 space-y-5 text-center">
            <p className="text-xl font-bold">{t("loadError")}</p>
            <Button size="lg" onClick={() => query.refetch()}>
              {t("tryAgain")}
            </Button>
          </div>
        ) : (
          <div className="mt-24 text-center text-xl text-muted-foreground" aria-busy="true">…</div>
        )}
      </main>
      {nav && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t-2 bg-surface pb-[env(safe-area-inset-bottom)] sm:border-x"
        >
          <ul className="grid grid-cols-4">
            {NAV.map(({ to, key, icon: Icon }) => (
              <li key={to} className="min-w-0">
                <Link
                  to={to}
                  className="group flex min-h-21 flex-col items-center justify-center gap-1 text-sm font-bold text-muted-foreground"
                  activeProps={{ className: "text-primary", "aria-current": "page" }}
                >
                  <span className="flex h-9 w-16 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-primary-soft">
                    <Icon className="size-7" aria-hidden />
                  </span>
                  <span className={cn("w-full px-0.5 text-center", lang === "ta" && "text-xs")}>{t(key)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
