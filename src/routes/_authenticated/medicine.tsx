import { createFileRoute } from "@tanstack/react-router";
import { PackagePlus, Plus, TriangleAlert, Info } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/carecall/app-shell";
import { Card } from "@/components/carecall/bits";
import { Field, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isLowStock, remainingDays, remainingDoses } from "@/lib/stock";
import { useActions, useAppState, type Medicine } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/medicine")({
  head: () => ({
    meta: [
      { title: "Medicine stock — CareCall India" },
      { name: "description", content: "Track medicine stock, low-stock warnings and refills." },
      { property: "og:title", content: "Medicine stock — CareCall India" },
      { property: "og:description", content: "Stock goes down only when a reminder is confirmed with 1." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MedicinePage,
});

function MedicinePage() {
  const state = useAppState();
  const { t } = useT();
  const [refillFor, setRefillFor] = useState<Medicine | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <AppShell
      title={t("medicineStock")}
      action={
        <Button size="icon" variant="soft" aria-label={t("addMedicine")} onClick={() => setAdding(true)}>
          <Plus aria-hidden />
        </Button>
      }
    >
      {state && (
        <>
          <p className="flex gap-3 rounded-2xl bg-primary-soft p-4 text-base text-foreground">
            <Info className="size-6 shrink-0 text-primary" aria-hidden />
            {t("stockNote")}
          </p>
          <ul className="mt-5 space-y-5">
            {state.medicines.map((m) => {
              const perDay = state.reminders.filter((r) => r.medicineId === m.id && r.repeat === "daily").length;
              const days = remainingDays(m, perDay);
              const low = isLowStock(m);
              return (
                <li key={m.id}>
                  <Card className={cn(low && "border-2 border-warning")}>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-2xl font-bold">{m.name}</h2>
                      {low && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning px-3 py-1 text-sm font-bold text-warning-foreground">
                          <TriangleAlert className="size-5" aria-hidden /> {t("lowStock")}
                        </span>
                      )}
                    </div>
                    <p className="mt-3">
                      <span className="text-base text-muted-foreground">{t("currentStock")}</span>
                      <span className="block text-5xl font-bold tabular-nums">
                        {m.stock} <span className="text-xl font-normal">{m.unit}</span>
                      </span>
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-3">
                      <Stat label={t("perDose")} value={`${m.perDose}`} />
                      <Stat label={t("lowThreshold")} value={`${m.lowThreshold}`} />
                      <div className="col-span-2 rounded-2xl bg-surface p-3">
                        <dt className="text-base text-muted-foreground">{t("estRemaining")}</dt>
                        <dd className="text-xl font-bold">
                          {remainingDoses(m)} {t("dosesLeft")}
                          {days !== null && (
                            <span className="text-muted-foreground"> · ~{days} {t("daysLeft")}</span>
                          )}
                        </dd>
                      </div>
                    </dl>
                    <Button variant={low ? "accent" : "default"} size="lg" className="mt-5" onClick={() => setRefillFor(m)}>
                      <PackagePlus aria-hidden /> {t("addRefill")}
                    </Button>
                  </Card>
                </li>
              );
            })}
          </ul>
          <p className="mt-8 text-base text-muted-foreground">{t("disclaimer")}</p>
        </>
      )}

      <RefillDialog medicine={refillFor} onClose={() => setRefillFor(null)} />
      <AddMedicineDialog open={adding} onClose={() => setAdding(false)} />
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface p-3">
      <dt className="text-sm leading-tight text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function RefillDialog({ medicine, onClose }: { medicine: Medicine | null; onClose: () => void }) {
  const { t } = useT();
  const [qty, setQty] = useState("");
  const [saving, setSaving] = useState(false);
  const actions = useActions();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(qty);
    if (!medicine || !(n > 0)) return;
    setSaving(true);
    const ok = await actions.refill(medicine.id, n);
    setSaving(false);
    if (ok === null) return;
    toast.success(`${t("refillAdded")}: +${n} ${medicine.unit}`);
    setQty("");
    onClose();
  };
  return (
    <Dialog open={!!medicine} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            {t("addRefill")} · {medicine?.name}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <Field label={t("refillQty")}>
            {(id) => (
              <TextInput id={id} type="number" inputMode="numeric" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="30" autoFocus className="text-2xl" />
            )}
          </Field>
          <Button type="submit" size="lg" disabled={saving || !(Number(qty) > 0)}>
            {t("addRefill")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddMedicineDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [perDose, setPerDose] = useState("1");
  const [low, setLow] = useState("5");
  const [unit, setUnit] = useState("tablets");
  const actions = useActions();
  const [saving, setSaving] = useState(false);
  const valid = name.trim() && Number(stock) >= 0 && stock !== "" && Number(perDose) > 0 && Number(low) >= 0;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    const ok = await actions.addMedicine({ name: name.trim(), stock: Number(stock), perDose: Number(perDose), lowThreshold: Number(low), unit: unit.trim() || "tablets" });
    setSaving(false);
    if (ok === null) return;
    setName("");
    setStock("");
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">{t("addMedicine")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <Field label={t("medicineName")}>
            {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("currentStock")}>
              {(id) => <TextInput id={id} type="number" inputMode="numeric" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />}
            </Field>
            <Field label="Unit">
              {(id) => <TextInput id={id} value={unit} onChange={(e) => setUnit(e.target.value)} />}
            </Field>
          </div>
          <Field label={t("perDose")}>
            {(id) => <TextInput id={id} type="number" inputMode="decimal" min={0} step="any" value={perDose} onChange={(e) => setPerDose(e.target.value)} />}
          </Field>
          <Field label={t("lowThreshold")}>
            {(id) => <TextInput id={id} type="number" inputMode="numeric" min={0} value={low} onChange={(e) => setLow(e.target.value)} />}
          </Field>
          <Button type="submit" size="lg" disabled={saving || !valid}>
            {t("addMedicine")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
