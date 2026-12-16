"use client";

import { useCallback, useState } from "react";
import { Icon } from "@iconify/react";
import { useOrderLeaveGuard } from "@/components/dashboard/orders/useOrderLeaveGuard";
import ShopFormCard from "@/components/dashboard/marteoshop/ShopFormCard";
import { SHOP_LEGAL_TYPES, SHOP_SALES_LIMITS, ibanBank, isGeorgianIban, validateShopSales, type ShopSales, type ShopSalesField } from "@/lib/marteoshop/sales";

const input = "h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-[16px] text-text-primary outline-none placeholder:text-text-secondary focus:border-accent lg:h-10 lg:text-sm";

/** გაყიდვის მონაცემების ფორმა: იურიდიული პირი და ჩარიცხვის ანგარიში. მყიდველს არ უჩანს; ყველა ველი ჯერ არასავალდებულოა. */
export default function ShopSalesForm({ initial }: { initial: ShopSales }) {
    const [saved, setSaved] = useState(initial);
    const [sales, setSales] = useState(initial);
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
    const [serverErrors, setServerErrors] = useState<Partial<Record<ShopSalesField, string>>>({});
    const errors = { ...validateShopSales(sales), ...serverErrors };
    const dirty = JSON.stringify(sales) !== JSON.stringify(saved);

    const canLeave = useCallback(() => !dirty || window.confirm("ცვლილებები შენახული არ არის. OK-ზე დაჭერით დაკარგავთ მათ."), [dirty]);
    useOrderLeaveGuard({ open: dirty, dirty, canLeave, leave: () => {}, history: false });

    const set = <K extends ShopSalesField>(field: K, value: ShopSales[K]) => {
        setSales(current => ({ ...current, [field]: value }));
        setServerErrors(current => { if (!(field in current)) return current; const next = { ...current }; delete next[field]; return next; });
        setStatus(null);
    };

    async function save() {
        if (saving) return;
        if (Object.keys(validateShopSales(sales)).length) { setStatus({ ok: false, text: "შეასწორეთ წითლად მონიშნული ველები." }); return; }
        setSaving(true);
        setStatus(null);
        try {
            const response = await fetch("/api/marteoshop/sales", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sales) });
            const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string; errors?: Partial<Record<ShopSalesField, string>> };
            if (!response.ok || !result.success) {
                setServerErrors(result.errors ?? {});
                throw new Error(result.message || "მონაცემები ვერ შეინახა. სცადეთ ხელახლა.");
            }
            setSaved(sales);
            setStatus({ ok: true, text: "მონაცემები შეინახა." });
        } catch (cause: unknown) {
            setStatus({ ok: false, text: cause instanceof Error ? cause.message : "კავშირი შეწყდა. სცადეთ ხელახლა." });
        } finally {
            setSaving(false);
        }
    }

    const textField = (name: "shopLegalName" | "shopLegalCode" | "shopLegalAddress" | "shopAccountHolder", label: string, options: { placeholder?: string; hint?: string; numeric?: boolean; wide?: boolean } = {}) => {
        const error = errors[name];
        return <div className={options.wide ? "sm:col-span-2" : ""}>
            <label htmlFor={`shop-${name}`} className="text-sm font-medium text-text-primary">{label}</label>
            <input id={`shop-${name}`} value={sales[name]} maxLength={SHOP_SALES_LIMITS[name]} inputMode={options.numeric ? "numeric" : undefined} placeholder={options.placeholder}
                onChange={event => set(name, options.numeric ? event.target.value.replace(/\D/g, "") : event.target.value)}
                aria-invalid={Boolean(error)} aria-describedby={[options.hint ? `shop-${name}-hint` : "", error ? `shop-${name}-error` : ""].filter(Boolean).join(" ") || undefined}
                className={`mt-1.5 ${input} ${error ? "border-danger" : "border-border"}`} />
            {options.hint && <p id={`shop-${name}-hint`} className="mt-1 text-xs text-text-secondary">{options.hint}</p>}
            {error && <p id={`shop-${name}-error`} className="mt-1 text-xs text-danger">{error}</p>}
        </div>;
    };

    const ibanValid = sales.shopIban.trim() !== "" && isGeorgianIban(sales.shopIban);
    const bank = ibanBank(sales.shopIban);

    return <form onSubmit={event => { event.preventDefault(); void save(); }} className="space-y-5">
        <p className="flex items-start gap-2 rounded-xl border border-accent/25 bg-accent/5 p-3 text-sm text-text-secondary">
            <Icon icon="solar:lock-keyhole-minimalistic-linear" className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            ეს მონაცემები მყიდველს არ უჩანს. საჭიროა, რომ საიტზე გაყიდული პროდუქტის თანხა პირდაპირ თქვენს ანგარიშზე ჩაირიცხოს.
        </p>

        <ShopFormCard id="legal" icon="solar:case-round-bold-duotone" title="იურიდიული მონაცემები" text="ვინ ყიდის: ჩაწერეთ ისე, როგორც რეესტრშია რეგისტრირებული.">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <label htmlFor="shop-shopLegalType" className="text-sm font-medium text-text-primary">სამართლებრივი ფორმა</label>
                    <select id="shop-shopLegalType" value={sales.shopLegalType} onChange={event => set("shopLegalType", event.target.value as ShopSales["shopLegalType"])} className={`mt-1.5 ${input} border-border`}>
                        <option value="">აირჩიეთ…</option>
                        {SHOP_LEGAL_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                    </select>
                </div>
                {textField("shopLegalName", "დასახელება", { placeholder: sales.shopLegalType === "IE" ? "ი/მ გიორგი ბერიძე" : "შპს „მაგალითი“", wide: true })}
                {textField("shopLegalCode", sales.shopLegalType === "IE" ? "პირადი ნომერი" : "საიდენტიფიკაციო კოდი", { numeric: true, placeholder: sales.shopLegalType === "IE" ? "11 ციფრი" : sales.shopLegalType === "LLC" ? "9 ციფრი" : "", hint: sales.shopLegalType === "IE" ? "ი/მ-ის საიდენტიფიკაციო კოდი მისი პირადი ნომერია." : undefined })}
                <fieldset>
                    <legend className="text-sm font-medium text-text-primary">დღგ-ის გადამხდელი</legend>
                    <div className="mt-1.5 grid h-11 grid-cols-2 rounded-xl border border-border bg-background p-1 lg:h-10">
                        {([["yes", "კი"], ["no", "არა"]] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-center justify-center rounded-lg text-sm font-medium transition ${sales.shopVatPayer === value ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"}`}>
                            <input type="radio" name="shop-vat" value={value} checked={sales.shopVatPayer === value} onChange={() => set("shopVatPayer", value)} className="sr-only" />{label}
                        </label>)}
                    </div>
                </fieldset>
                {textField("shopLegalAddress", "იურიდიული მისამართი", { placeholder: "ქალაქი, ქუჩა, ნომერი", wide: true })}
            </div>
        </ShopFormCard>

        <ShopFormCard id="payout" icon="solar:card-bold-duotone" title="ჩარიცხვის ანგარიში" text="ანგარიში, რომელზეც საიტზე გაყიდული პროდუქტის თანხა ჩაირიცხება.">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <label htmlFor="shop-shopIban" className="text-sm font-medium text-text-primary">ანგარიშის ნომერი (IBAN)</label>
                    <div className="relative mt-1.5">
                        <input id="shop-shopIban" value={sales.shopIban} maxLength={SHOP_SALES_LIMITS.shopIban + 8} autoComplete="off" spellCheck={false} placeholder="GE00 BG00 0000 0000 0000 00"
                            onChange={event => set("shopIban", event.target.value.toUpperCase())}
                            aria-invalid={Boolean(errors.shopIban)} aria-describedby={errors.shopIban ? "shop-shopIban-error" : bank ? "shop-shopIban-bank" : undefined}
                            className={`${input} pr-9 font-mono ${errors.shopIban ? "border-danger" : "border-border"}`} />
                        {ibanValid && <Icon icon="solar:check-circle-bold" className="pointer-events-none absolute right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 text-success" aria-label="IBAN სწორია" />}
                    </div>
                    {errors.shopIban ? <p id="shop-shopIban-error" className="mt-1 text-xs text-danger">{errors.shopIban}</p>
                        : bank && <p id="shop-shopIban-bank" className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary"><Icon icon="solar:buildings-2-linear" className="h-4 w-4" aria-hidden="true" />{bank}</p>}
                </div>
                {textField("shopAccountHolder", "ანგარიშის მფლობელი", { placeholder: "როგორც ბანკშია", hint: "უნდა ემთხვეოდეს იურიდიულ დასახელებას.", wide: true })}
            </div>
        </ShopFormCard>

        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-start gap-3 rounded-2xl border border-border bg-surface/95 p-3 backdrop-blur pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            {/* შენახვა მარცხნივაა: მარჯვენა ქვედა კუთხეში Marteo AI-ის ღილაკი დგას და ფარავდა. */}
            <button type="submit" disabled={saving || !dirty} className="inline-flex h-11 items-center gap-2 rounded-xl bg-success px-5 text-sm font-semibold text-white disabled:opacity-50">
                <Icon icon={saving ? "solar:refresh-linear" : "solar:diskette-linear"} className={`h-5 w-5 ${saving ? "animate-spin" : ""}`} aria-hidden="true" />{saving ? "ინახება…" : "შენახვა"}
            </button>
            {status && <p role={status.ok ? "status" : "alert"} className={`flex items-center gap-1.5 text-sm ${status.ok ? "text-success" : "text-danger"}`}>
                <Icon icon={status.ok ? "solar:check-circle-linear" : "solar:danger-circle-linear"} className="h-5 w-5 shrink-0" aria-hidden="true" />{status.text}
            </p>}
            {!status && dirty && <p className="text-sm text-text-secondary">ცვლილებები შენახული არ არის.</p>}
        </div>
    </form>;
}
