"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { ShopBuyLine } from "@/lib/marteoshop/buy";
import type { ShopCartShop } from "@/lib/marteoshop/bag";
import { SHOP_DELIVERY_ZONES, isShopDeliveryZone, quoteShopDelivery, type ShopDeliveryQuote, type ShopDeliveryZone } from "@/lib/marteoshop/delivery";
import { lookupPhone } from "@/lib/orders/order-form";
import { quantityLabel } from "@/lib/orders/quantity";
import { money } from "@/lib/marteoshop/money";
import { useDeliveryZone, writeDeliveryZone, deliveryZoneLabel } from "@/components/shop/useDeliveryZone";
import { useShopBag } from "@/components/shop/ShopBag";
import { useShopAuth } from "@/components/shop/ShopAuth";
import AnimatedPrice from "@/components/shop/AnimatedPrice";

export type ShopBuyBuyer = { firstName: string; lastName: string; phone: string; address: string; comment: string };

const LIMITS = { firstName: 60, lastName: 60, phone: 20, address: 300, comment: 500 } as const;
type Field = keyof ShopBuyBuyer | "zone";
const LABELS: Record<Field, string> = { firstName: "სახელი", lastName: "გვარი", phone: "ტელეფონი", zone: "ქალაქი", address: "მისამართი", comment: "კომენტარი" };

const gel = (value: number) => money(String(value));
const input = "h-12 w-full rounded-full border bg-surface px-4 text-[16px] outline-none transition focus:border-[var(--shop-logo)] focus:ring-2 focus:ring-[var(--shop-logo)]/40 sm:text-sm";
const card = "rounded-[24px] bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

/** ველის შეცდომა: ცარიელი სავალდებულო ველი ან არასწორი ტელეფონი. null — ყველაფერი რიგზეა. */
function fieldError(field: Field, buyer: ShopBuyBuyer, zone: string | null): string | null {
    if (field === "zone") return zone ? null : "აირჩიეთ ქალაქი.";
    if (field === "comment") return null;
    const value = buyer[field].trim();
    if (!value) return `მიუთითეთ ${LABELS[field].toLowerCase()}.`;
    if (field === "phone" && !lookupPhone(value)) return "მიუთითეთ სწორი ტელეფონის ნომერი.";
    return null;
}

/**
 * ყიდვის გვერდი. დესკტოპი: მარცხნივ მყიდველის ინფორმაცია, მარჯვნივ (მიკრული) — პატარა ქარდები, ჯამი და ყიდვის ღილაკი.
 * ტელეფონი: ზემოთ ველები, ქვემოთ პროდუქტები და ბოლოში ღილაკი.
 * ღილაკი ჩაირთვება, როცა ყველა სავალდებულო ველი შევსებულია და ყველა მაღაზია აწვდის არჩეულ ქალაქში.
 * ახლა მხოლოდ სატესტო რეჟიმია: რეალური გადახდა არ ხდება.
 */
export default function ShopBuyView({ lines, shops, initialBuyer, initialZone, direct }: {
    lines: ShopBuyLine[]; shops: ShopCartShop[]; initialBuyer: ShopBuyBuyer; initialZone: ShopDeliveryZone | null; direct: boolean;
}) {
    const router = useRouter();
    const { notify } = useShopBag();
    const { openLogin } = useShopAuth();
    const zone = useDeliveryZone();
    const [buyer, setBuyer] = useState(initialBuyer);
    const [touched, setTouched] = useState<Set<Field>>(() => new Set());
    const [busy, setBusy] = useState(false);
    // ერთი ყიდვის გასაღები: ორმაგი დაჭერა ან ხელახლა ცდა ორ შეკვეთას არ ქმნის. იცვლება მხოლოდ წარმატებული ყიდვის შემდეგ (გვერდი მაშინ იცვლება).
    const [requestId] = useState(() => crypto.randomUUID());

    // ქალაქი ბრაუზერში ჯერ არ არის არჩეული — ბოლო ყიდვის ქალაქი ივსება.
    useEffect(() => {
        if (initialZone && !zone) writeDeliveryZone(initialZone);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- მხოლოდ პირველ ჩატვირთვაზე
    }, []);

    const set = (field: keyof ShopBuyBuyer, value: string) => setBuyer(current => ({ ...current, [field]: value.slice(0, LIMITS[field]) }));
    const touch = (field: Field) => setTouched(current => current.has(field) ? current : new Set(current).add(field));

    // მაღაზიებად დაყოფა (იმ რიგით, რომლითაც პროდუქტები მოდის) და თითოს მიწოდება.
    const shopById = new Map(shops.map(shop => [shop.id, shop]));
    const groups: Array<{ shop: ShopCartShop; lines: ShopBuyLine[]; subtotal: number; quote: ShopDeliveryQuote }> = [];
    for (const line of lines) {
        const group = groups.find(item => item.shop.id === line.businessId);
        if (group) group.lines.push(line);
        else groups.push({ shop: shopById.get(line.businessId) ?? { id: line.businessId, name: "", slug: null, logoUrl: null, freeFrom: null, rates: {} }, lines: [line], subtotal: 0, quote: { kind: "nothing" } });
    }
    for (const group of groups) {
        group.subtotal = group.lines.reduce((sum, line) => sum + Number(line.price) * line.quantity, 0);
        group.quote = quoteShopDelivery(group.shop, zone, group.subtotal);
    }
    const subtotal = groups.reduce((sum, group) => sum + group.subtotal, 0);
    const delivery = groups.reduce((sum, group) => sum + (group.quote.kind === "paid" ? group.quote.fee : 0), 0);
    const deliveryKnown = groups.every(group => group.quote.kind === "paid" || group.quote.kind === "free");
    const blockedShops = groups.filter(group => group.quote.kind === "noDelivery" || group.quote.kind === "noRates");
    const units = lines.reduce((sum, line) => sum + line.quantity, 0);
    const total = subtotal + (deliveryKnown ? delivery : 0);

    const required: Field[] = ["firstName", "lastName", "phone", "zone", "address"];
    const missing = required.filter(field => fieldError(field, buyer, zone));
    const ready = !missing.length && !blockedShops.length && lines.length > 0;
    const shownError = (field: Field) => touched.has(field) ? fieldError(field, buyer, zone) : null;

    // სატესტო ყიდვა: სერვერი ყველაფერს თავიდან ამოწმებს (ფასი, მარაგი, მიწოდება) და თითო მაღაზიას მართეოში შეკვეთას უქმნის.
    async function buy() {
        if (!ready || busy || !zone) return;
        setBusy(true);
        try {
            const response = await fetch("/api/shop/buy", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    requestId, source: direct ? "direct" : "cart",
                    items: lines.map(line => ({ variantId: line.variantId, quantity: line.quantity })),
                    buyer: { ...buyer, zone }, expectedTotal: total.toFixed(2),
                }),
            });
            const data = await response.json().catch(() => ({})) as { id?: string; error?: string; refresh?: boolean; login?: boolean };
            if (response.ok && data.id) {
                router.replace(`/shop/buy/done/${data.id}`);
                router.refresh();
                return;
            }
            if (response.status === 401) openLogin("buy");
            notify(data.error ?? "ყიდვა ვერ მოხერხდა. სცადეთ ხელახლა.", "error");
            if (data.refresh) router.refresh();
        } catch {
            notify("ინტერნეტთან კავშირი ვერ დამყარდა. სცადეთ ხელახლა.", "error");
        }
        setBusy(false);
    }

    const textField = (field: keyof ShopBuyBuyer, extra: { type?: string; inputMode?: "tel" | "text"; autoComplete: string; placeholder?: string; wide?: boolean }) => {
        const error = shownError(field);
        return <label className={`flex flex-col gap-1.5 ${extra.wide ? "sm:col-span-2" : ""}`}>
            <span className="text-sm font-medium">{LABELS[field]}</span>
            <input type={extra.type ?? "text"} inputMode={extra.inputMode} autoComplete={extra.autoComplete} placeholder={extra.placeholder}
                value={buyer[field]} maxLength={LIMITS[field]} onChange={event => set(field, event.target.value)} onBlur={() => touch(field)}
                aria-invalid={error ? true : undefined}
                className={`${input} ${error ? "border-danger" : "border-border"}`} />
            {error && <span className="px-2 text-xs text-danger">{error}</span>}
        </label>;
    };

    const zoneError = shownError("zone");

    return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <div className="mb-6">
            <h1 className="text-2xl font-bold sm:text-3xl">ყიდვა</h1>
            <p className="mt-1 text-sm text-text-secondary">
                {units} ერთეული{groups.length > 1 ? ` · ${groups.length} მაღაზიიდან — მოვა ${groups.length} ცალკე ამანათად` : ""}
                {!direct && <> · <Link href="/shop/cart" className="font-medium text-text-primary underline-offset-4 hover:underline">კალათაში დაბრუნება</Link></>}
            </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* მყიდველის ინფორმაცია */}
            <section aria-labelledby="buy-buyer" className={`${card} min-w-0 p-5 sm:p-6`}>
                <h2 id="buy-buyer" className="flex items-center gap-2 text-lg font-bold">
                    <Icon icon="solar:user-rounded-linear" className="h-5 w-5" aria-hidden="true" />მყიდველის ინფორმაცია
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {textField("firstName", { autoComplete: "given-name" })}
                    {textField("lastName", { autoComplete: "family-name" })}
                    {textField("phone", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "5XX XX XX XX" })}
                    <label className="flex flex-col gap-1.5">
                        <span className="text-sm font-medium">ქალაქი</span>
                        <span className="relative">
                            <select value={zone ?? ""} onChange={event => { writeDeliveryZone(isShopDeliveryZone(event.target.value) ? event.target.value : null); touch("zone"); }}
                                onBlur={() => touch("zone")} aria-invalid={zoneError ? true : undefined}
                                className={`${input} appearance-none pr-10 ${zoneError ? "border-danger" : "border-border"}`}>
                                <option value="">აირჩიეთ ქალაქი</option>
                                {SHOP_DELIVERY_ZONES.map(item => <option key={item.value} value={item.value}>{item.value === "REGION" ? "სხვა ადგილი (რეგიონი)" : item.label}</option>)}
                            </select>
                            <Icon icon="solar:alt-arrow-down-linear" className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                        </span>
                        {zoneError && <span className="px-2 text-xs text-danger">{zoneError}</span>}
                    </label>
                    {textField("address", { autoComplete: "street-address", placeholder: "ქუჩა, სახლი, სადარბაზო, ბინა", wide: true })}
                    <label className="flex flex-col gap-1.5 sm:col-span-2">
                        <span className="text-sm font-medium">კომენტარი კურიერისთვის <span className="font-normal text-text-secondary">(არასავალდებულო)</span></span>
                        <textarea rows={3} value={buyer.comment} maxLength={LIMITS.comment} onChange={event => set("comment", event.target.value)}
                            placeholder="მაგ.: დარეკეთ მოსვლამდე"
                            className="w-full resize-none rounded-[20px] border border-border bg-surface px-4 py-3 text-[16px] outline-none transition focus:border-[var(--shop-logo)] focus:ring-2 focus:ring-[var(--shop-logo)]/40 sm:text-sm" />
                    </label>
                </div>
            </section>

            {/* პროდუქტები, ჯამი და ყიდვა */}
            <aside aria-labelledby="buy-items" className={`${card} min-w-0 p-5 lg:sticky lg:top-6`}>
                <h2 id="buy-items" className="text-lg font-bold">თქვენი შეკვეთა</h2>
                <div className="mt-4 space-y-5">
                    {groups.map(group => <section key={group.shop.id} aria-label={group.shop.name}>
                        {groups.length > 1 && <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-text-secondary">
                            <Icon icon="solar:shop-2-linear" className="h-4 w-4" aria-hidden="true" />{group.shop.name}
                        </p>}
                        <ul className="space-y-2.5">
                            {group.lines.map(line => <BuyItem key={line.variantId} line={line} />)}
                        </ul>
                        <DeliveryLine quote={group.quote} zone={deliveryZoneLabel(zone)} />
                    </section>)}
                </div>

                <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
                    <div className="flex justify-between"><dt className="text-text-secondary">პროდუქტები</dt><dd><AnimatedPrice value={subtotal} origin="right" /></dd></div>
                    <div className="flex justify-between gap-3">
                        <dt className="text-text-secondary">მიწოდება{groups.length > 1 ? ` (${groups.length} ამანათი)` : ""}</dt>
                        <dd className={deliveryKnown ? "" : blockedShops.length ? "text-danger" : "text-text-secondary"}>
                            {deliveryKnown ? (delivery > 0 ? <AnimatedPrice value={delivery} origin="right" /> : "უფასო") : blockedShops.length ? "ვერ აგზავნის" : "აირჩიეთ ქალაქი"}
                        </dd>
                    </div>
                    <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>ჯამი</dt><dd><AnimatedPrice value={total} origin="right" /></dd></div>
                </dl>

                {/* სატესტო რეჟიმი: რეალური თანხა არ ჩამოიჭრება. */}
                <p className="mt-5 flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm">
                    <Icon icon="solar:test-tube-linear" className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                    სატესტო რეჟიმი — გადახდა არ მოხდება, თანხა არ ჩამოიჭრება.
                </p>
                <button type="button" onClick={() => void buy()} disabled={!ready || busy} aria-busy={busy}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--shop-logo)] text-base font-bold text-[var(--shop-on-primary)] transition hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100">
                    {busy ? <><Icon icon="svg-spinners:180-ring" className="h-5 w-5" aria-hidden="true" />იგზავნება…</>
                        : <><Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />ყიდვა</>}
                </button>
                {!ready && <p className="mt-2 text-center text-xs text-text-secondary" role="status">
                    {missing.length ? `შეავსეთ: ${missing.map(field => LABELS[field].toLowerCase()).join(", ")}`
                        : blockedShops.length ? "ერთ-ერთი მაღაზია არჩეულ ქალაქში ვერ აგზავნის." : null}
                </p>}
            </aside>
        </div>
    </main>;
}

/** პატარა ქარდი: ფოტო, სახელი, ფერი / ზომა, რაოდენობა × ფასი. */
function BuyItem({ line }: { line: ShopBuyLine }) {
    return <li className="flex items-center gap-3">
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-black/[0.06]">
            {/* eslint-disable-next-line @next/next/no-img-element -- პატარა ფოტო */}
            {line.photoUrl && <img src={line.photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        </span>
        <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-semibold leading-snug">{line.productName}</p>
            <p className="truncate text-xs text-text-secondary">{[line.color, line.size].filter(Boolean).join(" · ")} · {quantityLabel(line.quantity, line.unit ?? "PCS")}</p>
        </div>
        <span className="shrink-0 text-sm font-semibold">{gel(Number(line.price) * line.quantity)}</span>
    </li>;
}

/** მაღაზიის მიწოდება ერთ ხაზად (ქარდების ქვემოთ). */
function DeliveryLine({ quote, zone }: { quote: ShopDeliveryQuote; zone: string | null }) {
    const row = (icon: string, text: ReactNode, tone: string, price?: string) => <p className={`mt-2.5 flex items-center gap-2 text-xs ${tone}`}>
        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">{text}</span>
        {price && <span className="shrink-0 font-semibold text-text-primary">{price}</span>}
    </p>;
    if (quote.kind === "nothing") return null;
    if (quote.kind === "noRates") return row("solar:danger-triangle-linear", "მაღაზიას მიწოდების ფასი ჯერ არ მიუთითებია — ყიდვა ვერ მოხერხდება.", "text-danger");
    if (quote.kind === "noDelivery") return row("solar:danger-triangle-linear", `ეს მაღაზია აქ არ აწვდის: ${zone}.`, "text-danger");
    if (quote.kind === "pickZone") return row("solar:delivery-linear", "მიწოდება — აირჩიეთ ქალაქი", "text-text-secondary");
    if (quote.kind === "free") return row("solar:delivery-bold", "მიწოდება", "text-text-secondary", "უფასო");
    return row("solar:delivery-linear", "მიწოდება", "text-text-secondary", gel(quote.fee));
}
