"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import type { ShopCartLine } from "@/lib/marteoshop/bag";
import { useShopBag } from "@/components/shop/ShopBag";
import ShopEmptyState from "@/components/shop/ShopEmptyState";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import CartRow from "@/components/shop/CartRow";
import CartInfoLine from "@/components/shop/CartInfoLine";

/** ქარდის გასაღები ფერის / ზომის შეცვლისას არ იცვლება, რომ ქარდი თავის ადგილას დარჩეს და ანიმაცია არ გაწყდეს. */
type Row = { key: string; line: ShopCartLine };

const toRows = (lines: ShopCartLine[]): Row[] => lines.map(line => ({ key: line.variantId, line }));

/**
 * კალათის გვერდი: ლაიმისფერი ზოლი, სათაური, ქარდები და შეჯამება.
 * რაოდენობა, წაშლა და ფერის / ზომის შეცვლა მაშინვე ჩანს (ShopBag), ბაზა ფონზე ინახავს.
 * ფასი და მარაგი სერვერიდან ახლანდელია; ამოწურული / დამალული ხაზი ჯამში არ ითვლება.
 */
export default function ShopCartView({ lines }: { lines: ShopCartLine[] }) {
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

    const inCart = (row: Row) => (cart[row.line.variantId] ?? 0) > 0;
    const shown = rows.filter(row => inCart(row) || leaving.has(row.key));
    const counted = rows.filter(inCart).map(row => {
        const quantity = cart[row.line.variantId];
        const stock = Math.floor(Number(row.line.stock));
        const available = !row.line.hidden && stock > 0;
        const units = available ? Math.min(quantity, stock) : 0;
        return { units, total: Number(row.line.price) * units };
    });
    const subtotal = counted.reduce((sum, row) => sum + row.total, 0);
    const units = counted.reduce((sum, row) => sum + row.units, 0);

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
            <h1 className="mb-6 text-2xl font-bold sm:text-3xl">კალათა</h1>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <ul className="-mb-3">
                    {shown.map(row => <CartRow key={row.key} line={row.line} quantity={cart[row.line.variantId] ?? 0}
                        onRemove={() => {
                            setLeaving(current => new Set(current).add(row.key));
                            void setCartQuantity(row.line.variantId, 0);
                        }}
                        onGone={() => setLeaving(current => { const next = new Set(current); next.delete(row.key); return next; })}
                        onQuantity={quantity => void setCartQuantity(row.line.variantId, quantity)}
                        onReplace={variantId => replace(row, variantId)} />)}
                </ul>

                {/* დესკტოპი: შეჯამების ბლოკი. ტელეფონზე მის ნაცვლად ქვედა ზოლია. */}
                <aside className="hidden rounded-[24px] bg-surface p-5 shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:block lg:sticky lg:top-6">
                    <h2 className="text-lg font-bold">შეჯამება</h2>
                    <dl className="mt-4 space-y-2 text-sm">
                        <div className="flex justify-between"><dt className="text-text-secondary">პროდუქტი</dt><dd>{units} ერთეული</dd></div>
                        <div className="flex justify-between"><dt className="text-text-secondary">მიწოდება</dt><dd className="text-text-secondary">გაფორმებისას</dd></div>
                        <div className="flex justify-between border-t border-border pt-3 text-base font-bold"><dt>ჯამი</dt><dd><AnimatedPrice value={subtotal} origin="right" /></dd></div>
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
                    <AnimatedPrice value={subtotal} className="min-w-0 flex-1 truncate text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]" />
                    <span className="sr-only">— ჯამი, {units} ერთეული</span>
                    <button type="button" disabled
                        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--shop-logo)] px-6 font-bold text-[var(--shop-on-primary)] disabled:cursor-not-allowed disabled:opacity-60">
                        <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />ყიდვა
                    </button>
                </div>
            </div>
        </main>
    </>;
}
