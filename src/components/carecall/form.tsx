import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const inputCls =
  "w-full min-h-14 rounded-2xl border-2 border-input bg-card px-4 py-3 text-lg text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-lg font-bold text-foreground">
        {label}
      </label>
      {children(id, describedBy)}
      {hint && (
        <p id={hintId} className="text-base text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-base font-bold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputCls, props.className)} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cn(inputCls, "min-h-28", props.className)} />;
}

export function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputCls, "appearance-auto", props.className)} />;
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/** Large radio tiles. Uses native radios for full keyboard and screen-reader support. */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  onChange,
  choices,
  columns = 2,
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (v: T) => void;
  choices: Choice<T>[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 block text-lg font-bold text-foreground">{legend}</legend>
      <div className={cn("grid gap-3", columns === 1 ? "grid-cols-1" : columns === 2 ? "grid-cols-2" : "grid-cols-3")}>
        {choices.map((c) => {
          const checked = c.value === value;
          return (
            <label
              key={c.value}
              className={cn(
                "relative flex min-h-16 min-w-0 cursor-pointer items-center gap-2 rounded-2xl border-2 px-3 py-3 text-base font-bold transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-ring",
                checked ? "border-primary bg-primary-soft text-primary" : "border-border bg-card text-foreground",
              )}
            >
              <input
                type="radio"
                name={name}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                className="sr-only"
              />
              {c.icon}
              <span className="min-w-0 flex-1 break-words leading-tight">{c.label}</span>
              {checked && (
                <Check aria-hidden className="absolute -right-2 -top-2 size-7 rounded-full bg-primary p-1 text-primary-foreground" />
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
