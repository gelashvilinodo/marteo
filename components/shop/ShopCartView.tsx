"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import type { ShopCartLine, ShopCartShop } from "@/lib/marteoshop/bag";
import { SHOP_DELIVERY_ZONES, isShopDeliveryZone, quoteShopDelivery, type ShopDeliveryZone } from "@/lib/marteoshop/delivery";
import CartShopDelivery from "@/components/shop/CartShopDelivery";
import { useShopBag } from "@/components/shop/ShopBag";
import ShopEmptyState from "@/components/shop/ShopEmptyState";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import CartRow from "@/components/shop/CartRow";
import CartInfoLine from "@/components/shop/CartInfoLine";

/** ქარდის გასაღები ფერის / ზომის შეცვლისას არ იცვლება, რომ ქარდი თავის ადგილას დარჩეს და ანიმაცია არ გაწყდეს. */
type Row = { key: string; line: ShopCartLine };

const toRows = (lines: ShopCartLine[]): Row[] => lines.map(line => ({ key: line.variantId, line }));

// მიწოდების ადგილი ბრაუზერში ინახება (შემდეგ ვიზიტზეც ის რჩება). useSyncExternalStore — სერვერზე null, ბრაუზერში შენახული.
const ZONE_KEY = "shop-delivery-zone";
const zoneListeners = new Set<() => void>();
const subscribeZone = (listener: () => void) => {
    zoneListeners.add(listener);
    window.addEventListener("storage", listener);
    return () => { zoneListeners.delete(listener); window.removeEventListener("storage", listener); };
};
const readZone = (): ShopDeliveryZone | null => {
    try { const value = localStorage.getItem(ZONE_KEY); return isShopDeliveryZone(value) ? value : null; } catch { return null; }
};
const writeZone = (zone: ShopDeliveryZone | null) => {
    try { if (zone) localStorage.setItem(ZONE_KEY, zone); else localStorage.removeItem(ZONE_KEY); } catch { /* პირადი რეჟიმი */ }
    zoneListeners.forEach(listener => listener());
};
const zoneLabel = (zone: ShopDeliveryZone | null) => zone ? SHOP_DELIVERY_ZONES.find(item => item.value === zone)?.label ?? null : null;

/**
 * კალათის გვერდი: ლაიმისფერი ზოლი, სათაური, ქარდები და შეჯამება.
 * რაოდენობა, წაშლა და ფერის / ზომის შეცვლა მაშინვე ჩანს (ShopBag), ბაზა ფონზე ინახავს.
 * ფასი და მარაგი სერვერიდან ახლანდელია; ამოწურული / დამალული ხაზი ჯამში არ ითვლება.
 */
export default function ShopCartView({ lines, shops }: { lines: ShopCartLine[]; shops: ShopCartShop[] }) {
    const router = useRouter();
    const { cart, setCartQuantity, replaceCartVariant } = useShopBag();
    const [rows, setRows] = useState(() => toRows(lines));
    /** წაშლის ანიმაციაში მყოფი ქარდები: კალათაში უკვე 0-ია, მაგრამ ქარდი ჯერ ჩანს. */
    const [leaving, setLeaving] = useState<Set<string>>(() => new Set());

    // სერვერიდან ახალი ხაზები (router.refresh) — ის არის სწორი.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- სერვერის მნიშვნელობასთან სინქრონი
        setRows(toRows(lines));
    }, [lines]);

    const zone = useSyncExternalStore(subscribeZone, readZone, () => null);

    const inCart = (row: Row) => (cart[row.line.variantId] ?? 0) > 0;
    const shown = rows.filter(row => inCart(row) || leaving.has(row.key));
    const counted = rows.filter(inCart).map(row => {
        const quantity = cart[row.line.variantId];
        const stock = Math.floor(Number(row.line.stock));
        const available = !row.line.hidden && stock > 0;
        const units = available ? Math.min(quantity, stock) : 0;
        return { businessId: row.line.businessId, units, total: Number(row.line.price) * units };
    });
    const subtotal = counted.reduce((sum, row) => sum + row.total, 0);
    const units = counted.reduce((sum, row) => sum + row.units, 0);

    // მაღაზიების ბლოკები: იმ რიგით, რომლითაც მათი პროდუქტები კალათაშია (ბოლოს დამატებულის მაღაზია — პირველი).
    const shopById = new Map(shops.map(shop => [shop.id, shop]));
    const groups: Array<{ shop: ShopCartShop; rows: Row[] }> = [];
    for (const row of shown) {
        const group = groups.find(item => item.shop.id === row.line.businessId);
        if (group) group.rows.push(row);
        else groups.push({
            shop: shopById.get(row.line.businessId) ?? { id: row.line.businessId, name: row.line.businessName, slug: row.line.businessSlug, logoUrl: null, freeFrom: null, rates: {} },
            rows: [row],
        });
    }
    const quotes = groups.map(group => {
        const shopSubtotal = counted.filter(row => row.businessId === group.shop.id).reduce((sum, row) => sum + row.total, 0);
        return { shopSubtotal, quote: quoteShopDelivery(group.shop, zone, shopSubtotal) };
    });
    // მიწოდების ჯამი: ცნობილია, როცა ადგილი არჩეულია (ან ყველგან ისედაც უფასოა). არ აწვდის / ფასი არ აქვს — ჯამში არ შედის.
    const parcels = quotes.filter(item => item.quote.kind !== "nothing").length;
    const deliveryKnown = quotes.every(item => item.quote.kind !== "pickZone");
    const delivery = quotes.reduce((sum, item) => sum + (item.quote.kind === "paid" ? item.quote.fee : 0), 0);
    const blocked = quotes.filter(item => item.quote.kind === "noDelivery" || item.quote.kind === "noRates").length;
    const total = subtotal + (deliveryKnown ? delivery : 0);

    function replace(row: Row, variantId: string) {
        const option = row.line.options.find(item => item.id === variantId);
        if (!option) return;
        const before = rows;
        const quantity = Math.max(1, cart[row.line.variantId] ?? 1);
        // ახალი ფერი / ზომა უკვე სხვა ქარდადაა — ისინი ერთდება და ეს ქარდი ქრება.
        setRows(current => current.some(other => other.key !== row.key && other.line.variantId === variantId)
            ? current.filter(other => other.key !== row.key)
            : current.map(other => other.key !== row.key ? other : {
                key: other.key,
                line: { ...other.line, variantId, color: option.color, hex: option.hex, size: option.size, price: option.price, oldPrice: option.oldPrice, stock: option.stock, photoUrl: option.photoUrl },
            }));
        void replaceCartVariant(row.line.variantId, variantId, quantity).then(ok => {
            if (!ok) { setRows(before); router.refresh(); }
        });
    }

    if (!shown.length) return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold sm:text-3xl">კალათა</h1>
        <ShopEmptyState icon="solar:cart-large-2-bold" title="კალათა ცარიელია" text="დაამატეთ პროდუქტი ქარდიდან ან პროდუქტის გვერდიდან." />
    </main>;

    return <>
        <CartInfoLine />
        <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
            <div className="mb-6">
                <h1 className="text-2xl font-bold sm:text-3xl">კალათა</h1>
                {/* თითო მაღაზია თავის კურიერით აგზავნის — ამიტომ რამდენი მაღაზიაა, იმდენი ამანათია. */}
                {parcels > 1 && <p className="mt-1 text-sm text-text-secondary">{parcels} მაღაზიიდან — მოვა {parcels} ცალკე ამანათად</p>}
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-8">
                    {/* მიწოდების ადგილი: პროდუქტების ზემოთ (ტელეფონზეც და დესკტოპზეც), მათთან ერთად სქროლავს. */}
                    <label className="flex w-full flex-col gap-1.5 sm:max-w-xs">
                        <span className="text-sm font-medium">სად მიგაწოდოთ?</span>
                        <span className="relative">
                            <Icon icon="solar:map-point-linear" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                            <select value={zone ?? ""} onChange={event => writeZone(isShopDeliveryZone(event.target.value) ? event.target.value : null)}
                                className={`h-12 w-full appearance-none rounded-full border bg-surface ${zone ? "border-border" : "border-warning"} pl-11 pr-10 text-[16px] font-medium outline-none focus:border-[var(--shop-logo)] sm:text-sm`}>
                                <option value="">აირჩიეთ ქალაქი</option>
                                {SHOP_DELIVERY_ZONES.map(item => <option key={item.value} value={item.value}>{item.value === "REGION" ? "სხვა ადგილი (რეგიონი)" : item.label}</option>)}
                            </select>
                            <Icon icon="solar:alt-arrow-down-linear" className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                        </span>
                        {/* ქალაქი ჯერ არ არის არჩეული — შეხსენება (არჩევანი ბრაუზერში ინახება, ერთხელ ასარჩევია). */}
                        {!zone && <span role="status" className="mt-1 flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm text-text-primary">
                            <Icon icon="solar:danger-triangle-linear" className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                            აირჩიეთ ქალაქი — მიწოდების ფასი მასზეა დამოკიდებული.
                        </span>}
                    </label>
                    {groups.map((group, index) => <section key={group.shop.id} aria-labelledby={`cart-shop-${group.shop.id}`}>
                        {/* მაღაზიის თავი: ლოგო და სახელი (მაღაზიის გვერდის ბმული). */}
                        <div className="mb-3 flex items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 ring-2 ring-[var(--shop-logo)]">
                                {/* eslint-disable-next-line @next/next/no-img-element -- მაღაზიის პატარა ლოგო */}
                                {group.shop.logoUrl ? <img src={group.shop.logoUrl} alt="" className="h-full w-full rounded-full object-contain" />
                                    : <span className="text-lg font-black text-[#0f1c2e]">{group.shop.name.trim().slice(0, 1).toUpperCase()}</span>}
                            </span>
                            <div className="min-w-0 flex-1">
                                <h2 id={`cart-shop-${group.shop.id}`} className="truncate text-lg font-bold leading-tight">
                                    {group.shop.slug ? <Link href={`/shop/${group.shop.slug}`} className="hover:underline">{group.shop.name}</Link> : group.shop.name}
                                </h2>
                                <p className="text-xs text-text-secondary">{group.rows.length} პროდუქტი</p>
                            </div>
                        </div>
                        <ul className="-mb-3">
                            {group.rows.map(row => <CartRow key={row.key} line={row.line} quantity={cart[row.line.variantId] ?? 0}
                                onRemove={() => {
                                    setLeaving(current => new Set(current).add(row.key));
                                    void setCartQuantity(row.line.variantId, 0);
                                }}
                                onGone={() => setLeaving(current => { const next = new Set(current); next.delete(row.key); return next; })}
                                onQuantity={quantity => void setCartQuantity(row.line.variantId, quantity)}
                                onReplace={variantId => replace(row, variantId)} />)}
                        </ul>
                        <CartShopDelivery quote={quotes[index].quote} subtotal={quotes[index].shopSubtotal} freeFrom={group.shop.freeFrom} zoneLabel={zoneLabel(zone)} />
                    </section>)}
                </div>

                {/* დესკტოპი: შეჯამების ბლოკი. ტელეფონზე მის ნაცვლად ქვედა ზოლია. */}
                <aside className="hidden rounded-[24px] bg-surface p-5 shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:block lg:sticky lg:top-6">
                    <h2 className="text-lg font-bold">შეჯამება</h2>
                    <dl className="mt-4 space-y-2 text-sm">
                        <div className="flex justify-between"><dt className="text-text-secondary">პროდუქტი</dt><dd>{units} ერთეული</dd></div>
                        <div className="flex justify-between"><dt className="text-text-secondary">პროდუქტების ჯამი</dt><dd><AnimatedPrice value={subtotal} origin="right" /></dd></div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-text-secondary">მიწოდება{parcels > 1 ? ` (${parcels} ამანათი)` : ""}</dt>
                            <dd className={deliveryKnown ? "" : "text-text-secondary"}>{deliveryKnown ? (delivery > 0 ? <AnimatedPrice value={delivery} origin="right" /> : "უფასო") : "აირჩიეთ ადგილი"}</dd>
                        </div>
                        {blocked > 0 && <p className="text-xs text-danger">{blocked === 1 ? "ერთი მაღაზია" : `${blocked} მაღაზია`} ამ ადგილზე ვერ აგზავნის — იხ. კალათაში.</p>}
                        <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>ჯამი</dt><dd><AnimatedPrice value={total} origin="right" /></dd></div>
                    </dl>
                    {/* შეკვეთის გაფორმება შემდეგი ეტაპია — ღილაკი ჯერ არ მუშაობს. */}
                    <button type="button" disabled
                        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-[var(--shop-on-primary,#fff)] disabled:cursor-not-allowed disabled:opacity-60">
                        <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />შეკვეთის გაფორმება
                    </button>
                </aside>
            </div>

            {/* ტელეფონი: ჯამი და ყიდვა ერთ ხაზზე, ეკრანის ბოლოს მიკრული (როგორც პროდუქტის გვერდზე). */}
            <div className="shop-buy-bar sticky bottom-0 z-[5] mt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
                <div className="flex items-center gap-3 rounded-full border border-border bg-surface/95 p-1.5 pl-2 shadow-[0_-4px_30px_rgba(15,28,46,0.15)] backdrop-blur">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0f1c2e] text-[var(--shop-logo)]">
                        <Icon icon="solar:wallet-money-bold" className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <AnimatedPrice value={total} className="min-w-0 flex-1 truncate text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]" />
                    <span className="sr-only">— ჯამი, {units} ერთეული{deliveryKnown ? ", მიწოდების ჩათვლით" : ", მიწოდების გარეშე"}</span>
                    <button type="button" disabled
                        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--shop-logo)] px-6 font-bold text-[var(--shop-on-primary)] disabled:cursor-not-allowed disabled:opacity-60">
                        <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />ყიდვა
                    </button>
                </div>
            </div>
        </main>
    </>;
}
