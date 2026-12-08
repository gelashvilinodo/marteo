"use client";

import Link from "next/link";
import { Icon } from "@iconify/react";
import type { ShopCartLine } from "@/lib/marteoshop/bag";
import { useShopBag } from "@/components/shop/ShopBag";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

const money = (value: number) => `${value.toLocaleString("ka-GE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;
const stepButton = "flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold transition hover:bg-black/5 disabled:opacity-30 disabled:hover:bg-transparent dark:hover:bg-white/10";

/**
 * კალათის ხაზები. რაოდენობა და წაშლა მაშინვე ჩანს (ShopBag), ბაზა ფონზე ინახავს.
 * ფასი და მარაგი სერვერიდან ახლანდელია; ამოწურული / დამალული ხაზი ჯამში არ ითვლება.
 */
export default function ShopCartView({ lines }: { lines: ShopCartLine[] }) {
    const { cart, setCartQuantity } = useShopBag();
    const shown = lines.filter(line => (cart[line.variantId] ?? 0) > 0);

    if (!shown.length) return <ShopEmptyState icon="solar:cart-large-2-bold" title="კალათა ცარიელია" text="დაამატეთ პროდუქტი ქარდიდან ან პროდუქტის გვერდიდან." />;

    const rows = shown.map(line => {
        const quantity = cart[line.variantId];
        const stock = Math.floor(Number(line.stock));
        const available = !line.hidden && stock > 0;
        return { line, quantity, stock, available, total: available ? Number(line.price) * Math.min(quantity, stock) : 0 };
    });
    const subtotal = rows.reduce((sum, row) => sum + row.total, 0);
    const units = rows.reduce((sum, row) => sum + (row.available ? Math.min(row.quantity, row.stock) : 0), 0);

    return <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="space-y-3">
            {rows.map(({ line, quantity, stock, available, total }) => {
                const href = `/shop/p/${line.productId}`;
                const warning = line.hidden ? "ეს პროდუქტი აღარ იყიდება"
                    : stock <= 0 ? "მარაგში აღარ არის"
                    : quantity > stock ? `მარაგშია მხოლოდ ${stock} ${line.unit ?? "ცალი"}` : "";
                return <li key={line.variantId} className="flex gap-3 rounded-[24px] bg-surface p-2.5 shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] sm:gap-4 sm:p-3">
                    <Link href={href} className={`relative aspect-square w-24 shrink-0 overflow-hidden rounded-[18px] bg-white sm:w-32 ${available ? "" : "opacity-50"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {line.photoUrl ? <img src={line.photoUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                            : <span className="absolute inset-0 flex items-center justify-center bg-background"><Icon icon="solar:gallery-linear" className="h-8 w-8 text-text-secondary opacity-40" /></span>}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col py-1">
                        <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                                <Link href={href} className="line-clamp-2 break-words font-bold leading-snug hover:underline">{line.productName}</Link>
                                <p className="truncate text-sm text-text-secondary">{line.businessName}</p>
                            </div>
                            <button type="button" onClick={() => void setCartQuantity(line.variantId, 0)} aria-label={`${line.productName} — კალათიდან წაშლა`} title="წაშლა"
                                className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-secondary transition hover:bg-danger/10 hover:text-danger">
                                <Icon icon="solar:trash-bin-minimalistic-linear" className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: line.hex }} />{line.color}</span>
                            {line.size && <span className="text-text-secondary">ზომა: <span className="font-semibold text-text-primary">{line.size}</span></span>}
                        </p>
                        {warning && <p className="mt-1 text-sm font-medium text-danger">{warning}</p>}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                            {available ? <div className="flex items-center rounded-full bg-black/[0.05] dark:bg-white/10">
                                <button type="button" aria-label="რაოდენობის შემცირება" disabled={quantity <= 1}
                                    onClick={() => void setCartQuantity(line.variantId, Math.min(quantity, stock) - 1)} className={stepButton}>−</button>
                                <span aria-live="polite" className="min-w-8 text-center font-semibold">{Math.min(quantity, stock)}</span>
                                <button type="button" aria-label="რაოდენობის გაზრდა" disabled={quantity >= stock}
                                    onClick={() => void setCartQuantity(line.variantId, Math.min(quantity, stock) + 1)} className={stepButton}>+</button>
                            </div> : <span />}
                            <p className="text-lg font-bold text-[var(--shop-price,var(--color-text-primary))]">{available ? money(total) : "—"}</p>
                        </div>
                    </div>
                </li>;
            })}
        </ul>

        <aside className="rounded-[24px] bg-surface p-5 shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] lg:sticky lg:top-6">
            <h2 className="text-lg font-bold">შეჯამება</h2>
            <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-text-secondary">პროდუქტი</dt><dd>{units} ერთეული</dd></div>
                <div className="flex justify-between"><dt className="text-text-secondary">მიწოდება</dt><dd className="text-text-secondary">გაფორმებისას</dd></div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>ჯამი</dt><dd>{money(subtotal)}</dd></div>
            </dl>
            {/* შეკვეთის გაფორმება შემდეგი ეტაპია. */}
            <button type="button" disabled title="შეკვეთის გაფორმება მალე დაემატება"
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-[var(--shop-on-primary,#fff)] disabled:cursor-not-allowed disabled:opacity-60">
                <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />შეკვეთის გაფორმება
            </button>
            <p className="mt-2 text-center text-xs text-text-secondary">გაფორმება მალე დაემატება</p>
        </aside>
    </div>;
}
