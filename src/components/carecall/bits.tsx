import { CalendarClock, CheckCircle2, CircleAlert, Clock, ListTodo, Pill, PhoneCall, Syringe } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/store";
import type { CallStatus } from "@/lib/calls";
import { useT } from "./use-t";

export const CATEGORY_META: Record<Category, { icon: typeof Pill; tone: string; ring: string }> = {
  task: { icon: ListTodo, tone: "bg-cat-task text-primary-foreground", ring: "border-cat-task" },
  medicine: { icon: Pill, tone: "bg-cat-medicine text-primary-foreground", ring: "border-cat-medicine" },
  insulin: { icon: Syringe, tone: "bg-cat-insulin text-primary-foreground", ring: "border-cat-insulin" },
  appointment: { icon: CalendarClock, tone: "bg-cat-appointment text-primary-foreground", ring: "border-cat-appointment" },
};

export function CategoryIcon({ category, size = "md" }: { category: Category; size?: "md" | "lg" }) {
  const { icon: Icon, tone } = CATEGORY_META[category];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-2xl",
        tone,
        size === "lg" ? "size-16 [&_svg]:size-9" : "size-13 [&_svg]:size-7",
      )}
    >
      <Icon />
    </span>
  );
}

const STATUS_STYLE: Record<CallStatus, { cls: string; icon: typeof Clock }> = {
  scheduled: { cls: "bg-secondary text-secondary-foreground border-border", icon: Clock },
  in_progress: { cls: "bg-warning-soft text-warning border-warning", icon: PhoneCall },
  completed: { cls: "bg-success-soft text-success border-success", icon: CheckCircle2 },
  not_confirmed: { cls: "bg-danger-soft text-destructive border-destructive", icon: CircleAlert },
};

export function StatusBadge({ status }: { status: CallStatus }) {
  const { t } = useT();
  const { cls, icon: Icon } = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm font-bold", cls)}>
      <Icon aria-hidden className="size-5" />
      {t(`status_${status}`)}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-3xl border bg-card p-5 shadow-card", className)}>{children}</div>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 mt-8 text-xl font-bold text-foreground">{children}</h2>;
}
