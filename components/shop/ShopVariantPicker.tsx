"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { StorefrontCard } from "@/lib/marteoshop/storefront";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import { money } from "@/lib/marteoshop/money";


/**
 * ქარდიდან კალათაში / ყიდვაზე, როცა პროდუქტს რამდენიმე ფერი ან ზომა აქვს: პატარა ფანჯარა ფერისა და ზომის ასარჩევად.
 * მხოლოდ მარაგის მქონე ვარიანტები ჩანს (product.variants).
 */
export default function ShopVariantPicker({ product, mode, onClose, onPick }: {
    product: StorefrontCard; mode: "cart" | "buy"; onClose: () => void; onPick: (variantId: string) => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const colors = [...new Map(product.variants.map(variant => [variant.color, variant.hex])).entries()];
    const [color, setColor] = useState(colors[0][0]);
    const sizes = product.variants.filter(variant => variant.color === color);
    const [variantId, setVariantId] = useState(sizes[0].id);
    const variant = product.variants.find(item => item.id === variantId) ?? sizes[0];
    const showSizes = sizes.some(item => item.size);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        const root = document.getElementById("shop-scroll") ?? document.documentElement;
        const previous = root.style.overflow;
        root.style.overflow = "hidden";
        return () => { root.style.overflow = previous; };
    }, []);

    function pickColor(name: string) {
        setColor(name);
        setVariantId(product.variants.find(item => item.color === name)!.id);
    }

    return <dialog ref={dialogRef} onClose={onClose} aria-labelledby={`pick-${product.id}`}
        onClick={event => { if (event.target === dialogRef.current) dialogRef.current?.close(); }}
        className="shop-sheet m-auto mb-0 w-full max-w-md rounded-t-[28px] border border-border bg-surface p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[calc(100%-2rem)] sm:rounded-[28px]">
        <div className="relative px-5 pb-6 pt-6 sm:px-7">
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="დახურვა"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-text-secondary transition hover:bg-black/5 dark:hover:bg-white/10">
                <Icon icon="solar:close-circle-linear" className="h-6 w-6" aria-hidden="true" />
            </button>
            <h2 id={`pick-${product.id}`} className="pr-10 text-lg font-bold leading-snug">{product.name}</h2>
            <p className="mt-1 flex items-baseline gap-2 text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]">
                <AnimatedPrice value={Number(variant.price)} />
                {variant.oldPrice && <s className="text-sm font-medium text-text-secondary">{money(variant.oldPrice)}</s>}
            </p>

            {colors.length > 1 && <fieldset className="mt-5">
                <legend className="text-sm font-semibold">ფერი: <span className="font-normal text-text-secondary">{color}</span></legend>
                <div className="mt-3 flex flex-wrap gap-2.5">
                    {colors.map(([name, hex]) => <button key={name} type="button" onClick={() => pickColor(name)} aria-pressed={name === color}
                        aria-label={name} title={name}
                        className={`h-11 w-11 rounded-full border-2 bg-surface p-[3px] transition ${name === color ? "border-primary" : "border-border hover:border-accent"}`}>
                        <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                    </button>)}
                </div>
            </fieldset>}

            {showSizes && <fieldset className="mt-5">
                <legend className="text-sm font-semibold">ზომა</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                    {sizes.map(item => <button key={item.id} type="button" onClick={() => setVariantId(item.id)} aria-pressed={item.id === variant.id}
                        className={`h-11 min-w-14 rounded-xl border px-3 text-sm font-semibold transition ${item.id === variant.id ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]" : "border-border bg-surface hover:border-accent"}`}>
                        {item.size ?? "—"}
                    </button>)}
                </div>
            </fieldset>}

            <button type="button" onClick={() => onPick(variant.id)}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover">
                <Icon icon={mode === "cart" ? "solar:cart-plus-linear" : "solar:bag-check-linear"} className="h-5 w-5" aria-hidden="true" />
                {mode === "cart" ? "კალათაში დამატება" : "ყიდვა"}
            </button>
        </div>
    </dialog>;
}
