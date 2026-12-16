"use client";

import { useCallback, useState } from "react";
import { Icon } from "@iconify/react";
import { useOrderLeaveGuard } from "@/components/dashboard/orders/useOrderLeaveGuard";
import ShopFormCard from "@/components/dashboard/marteoshop/ShopFormCard";
import { SHOP_PROFILE_LIMITS, validateShopProfile, type ShopProfile, type ShopProfileField } from "@/lib/marteoshop/profile";
import { validateShopDelivery, type ShopDelivery, type ShopDeliveryErrors } from "@/lib/marteoshop/delivery";
import ShopDeliveryFields from "@/components/dashboard/marteoshop/ShopDeliveryFields";

const input = "h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-[16px] text-text-primary outline-none placeholder:text-text-secondary focus:border-accent lg:h-10 lg:text-sm";
const area = "w-full min-w-0 rounded-xl border bg-background px-3 py-2.5 text-[16px] text-text-primary outline-none placeholder:text-text-secondary focus:border-accent lg:text-sm";


/** მაღაზიის პროფილის ფორმა: ყველა ველი არასავალდებულოა, ერთი „შენახვა“ ყველაფერს ინახავს. შეუნახავ ცვლილებაზე გაფრთხილებაა. */
export default function ShopProfileForm({ initial, initialDelivery }: { initial: ShopProfile; initialDelivery: ShopDelivery }) {
    const [saved, setSaved] = useState({ profile: initial, delivery: initialDelivery });
    const [profile, setProfile] = useState(initial);
    const [delivery, setDelivery] = useState(initialDelivery);
    const [deliveryServerErrors, setDeliveryServerErrors] = useState<ShopDeliveryErrors>({});
    const deliveryErrors = { ...validateShopDelivery(delivery), ...deliveryServerErrors };
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
    const [serverErrors, setServerErrors] = useState<Partial<Record<ShopProfileField, string>>>({});
    const errors = { ...validateShopProfile(profile), ...serverErrors };
    const dirty = JSON.stringify({ profile, delivery }) !== JSON.stringify(saved);

    const canLeave = useCallback(() => !dirty || window.confirm("პროფილის ცვლილებები შენახული არ არის. OK-ზე დაჭერით დაკარგავთ მათ."), [dirty]);
    useOrderLeaveGuard({ open: dirty, dirty, canLeave, leave: () => {}, history: false });

    const set = (field: ShopProfileField, value: string) => {
        setProfile(current => ({ ...current, [field]: value }));
        // სერვერის შეცდომა ამ ველზე იშლება (გასაღები სრულად, რომ ფორმის შემოწმების შეცდომა არ გადაეწეროს undefined-ით).
        setServerErrors(current => { if (!(field in current)) return current; const next = { ...current }; delete next[field]; return next; });
        setStatus(null);
    };

    async function save() {
        if (saving) return;
        if (Object.keys(validateShopProfile(profile)).length || Object.keys(validateShopDelivery(delivery)).length) { setStatus({ ok: false, text: "შეასწორეთ წითლად მონიშნული ველები." }); return; }
        setSaving(true);
        setStatus(null);
        try {
            const response = await fetch("/api/marteoshop/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...profile, delivery }) });
            const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string; errors?: Partial<Record<ShopProfileField, string>>; deliveryErrors?: ShopDeliveryErrors };
            if (!response.ok || !result.success) {
                setServerErrors(result.errors ?? {});
                setDeliveryServerErrors(result.deliveryErrors ?? {});
                throw new Error(result.message || "პროფილი ვერ შეინახა. სცადეთ ხელახლა.");
            }
            setSaved({ profile, delivery });
            setStatus({ ok: true, text: "პროფილი შეინახა." });
        } catch (cause: unknown) {
            setStatus({ ok: false, text: cause instanceof Error ? cause.message : "კავშირი შეწყდა. სცადეთ ხელახლა." });
        } finally {
            setSaving(false);
        }
    }

    const field = (name: ShopProfileField, label: string, options: { placeholder?: string; type?: string; inputMode?: "tel" | "email" | "url"; icon?: string; wide?: boolean; hint?: string } = {}) => {
        const error = errors[name];
        return <div className={options.wide ? "sm:col-span-2" : ""}>
            <label htmlFor={`shop-${name}`} className="text-sm font-medium text-text-primary">{label}</label>
            <div className="relative mt-1.5">
                {options.icon && <Icon icon={options.icon} className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />}
                <input id={`shop-${name}`} type={options.type ?? "text"} inputMode={options.inputMode} value={profile[name]} maxLength={SHOP_PROFILE_LIMITS[name]}
                    placeholder={options.placeholder} onChange={event => set(name, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={[options.hint ? `shop-${name}-hint` : "", error ? `shop-${name}-error` : ""].filter(Boolean).join(" ") || undefined}
                    className={`${input} ${options.icon ? "pl-10" : ""} ${error ? "border-danger" : "border-border"}`} />
            </div>
            {options.hint && <p id={`shop-${name}-hint`} className="mt-1 text-xs text-text-secondary">{options.hint}</p>}
            {error && <p id={`shop-${name}-error`} className="mt-1 text-xs text-danger">{error}</p>}
        </div>;
    };

    const text = (name: "shopAbout" | "shopPolicy", label: string, rows: number, placeholder: string) => {
        const error = errors[name];
        return <div>
            <label htmlFor={`shop-${name}`} className="sr-only">{label}</label>
            <textarea id={`shop-${name}`} value={profile[name]} rows={rows} maxLength={SHOP_PROFILE_LIMITS[name]} placeholder={placeholder}
                onChange={event => set(name, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={`shop-${name}-count`}
                className={`${area} ${error ? "border-danger" : "border-border"}`} />
            <p id={`shop-${name}-count`} className="mt-1 text-right text-xs text-text-secondary">{profile[name].length} / {SHOP_PROFILE_LIMITS[name]}</p>
        </div>;
    };

    return <form onSubmit={event => { event.preventDefault(); void save(); }} className="space-y-5">
        <ShopFormCard id="about" icon="solar:document-text-bold-duotone" title="მაღაზიის შესახებ" text="მოკლე აღწერა: ვინ ხართ და რას ყიდით.">
            {text("shopAbout", "მაღაზიის შესახებ", 4, "მაგ: ხელნაკეთი ტყავის ჩანთები და აქსესუარები, თბილისიდან.")}
        </ShopFormCard>

        <ShopFormCard id="contacts" icon="solar:phone-bold-duotone" title="კონტაქტი მყიდველისთვის" text="ეს მონაცემები მაღაზიის გვერდზე ჩანს, რომ მყიდველმა შეკვეთაზე ან პროდუქტზე კითხვით დაგიკავშირდეთ.">
            <div className="grid gap-4 sm:grid-cols-2">
                {field("shopPhone", "ტელეფონი", { type: "tel", inputMode: "tel", placeholder: "599 12 34 56", icon: "solar:phone-linear", hint: "მყიდველი ამ ნომერზე დაგირეკავთ." })}
                {field("shopEmail", "ელფოსტა", { type: "email", inputMode: "email", placeholder: "shop@example.com", icon: "solar:letter-linear", hint: "მყიდველი ამ ელფოსტაზე მოგწერთ." })}
            </div>
        </ShopFormCard>

        <ShopFormCard id="location" icon="solar:map-point-bold-duotone" title="ფიზიკური მაღაზია" text="თუ ფიზიკური მაღაზია გაქვთ და გსურთ, რომ მისამართი საიტზე გამოჩნდეს, მიუთითეთ. თუ არა, დატოვეთ ცარიელი.">
            <div className="grid gap-4 sm:grid-cols-2">
                {field("shopCity", "ქალაქი", { placeholder: "თბილისი", icon: "solar:city-linear" })}
                {field("shopAddress", "მისამართი", { placeholder: "ქუჩა, ნომერი", icon: "solar:map-point-linear" })}
            </div>
        </ShopFormCard>

        <ShopFormCard id="social" icon="solar:link-round-bold-duotone" title="სოციალური ქსელები" text="ჩაწერეთ გვერდის სახელი ან ბმული.">
            <div className="grid gap-4 sm:grid-cols-2">
                {field("shopInstagram", "Instagram", { placeholder: "@თქვენი_გვერდი", icon: "mdi:instagram" })}
                {field("shopFacebook", "Facebook", { placeholder: "facebook.com/თქვენი_გვერდი", icon: "mdi:facebook" })}
                {field("shopTiktok", "TikTok", { placeholder: "@თქვენი_გვერდი", icon: "ic:baseline-tiktok" })}
                {field("shopWebsite", "ვებსაიტი", { inputMode: "url", placeholder: "example.ge", icon: "solar:global-linear" })}
            </div>
        </ShopFormCard>

        <ShopDeliveryFields delivery={delivery} errors={deliveryErrors} onChange={(next, field) => {
            setDelivery(next);
            // სერვერის შეცდომა ამ ველზე იშლება („ყველა“ — ყველა ადგილზე).
            setDeliveryServerErrors(current => {
                if (field === "all") { const { freeFrom, ...rest } = current; void rest; return freeFrom ? { freeFrom } : {}; }
                if (!(field in current)) return current;
                const copy = { ...current }; delete copy[field]; return copy;
            });
            setStatus(null);
        }} />

        <ShopFormCard id="policy" icon="solar:shield-check-bold-duotone" title="წესები და პოლიტიკა" text="როგორ მუშაობთ: გაცვლა, დაბრუნება, შეკვეთის წესები. ჩანს მაღაზიის გვერდის ბოლოში.">
            {text("shopPolicy", "წესები და პოლიტიკა", 8, "მაგ: შეკვეთას ვაგზავნით 1–2 სამუშაო დღეში. ზომის გაცვლა შესაძლებელია 7 დღის განმავლობაში.")}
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
