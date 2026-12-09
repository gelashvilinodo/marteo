"use client";

import { useState } from "react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import { useShopBag } from "@/components/shop/ShopBag";
import StorefrontCard from "@/components/shop/StorefrontCard";
import SavedSwipeRow from "@/components/shop/SavedSwipeRow";
import SavedInfoLine from "@/components/shop/SavedInfoLine";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

/**
 * შენახულების გვერდი (როცა რამე შენახულია): ლაიმისფერი ზოლი, სათაური და სია.
 * დესკტოპზე (md+) — ჩვეულებრივი ქარდების ბადე, როგორც იყო.
 * ტელეფონზე — სრული სიგანის ჰორიზონტალური ქარდები გასრიალებით (SavedSwipeRow). გასრიალებით წაშლილი ქარდი
 * სიიდან ქრება; ბაზამ თუ ვერ წაშალა (გული ისევ ჩაირთო), ისევ ჩნდება.
 * ზოლის და სათაურის ციფრები გულებიდან და კალათიდან ითვლება, ამიტომ წაშლისას / დამატებისას მაშინვე იცვლება.
 */
export default function SavedList({ items }: { items: Card[] }) {
    const { isFavorite, cart } = useShopBag();
    const [removed, setRemoved] = useState<Set<string>>(() => new Set());
    const phoneItems = items.filter(product => !(removed.has(product.id) && !isFavorite(product.id)));

    const saved = items.filter(product => isFavorite(product.id));
    const total = saved.reduce((sum, product) => sum + Number(product.minPrice), 0);
    const ranged = saved.some(product => product.minPrice !== product.maxPrice);
    const inCart = saved.filter(product => product.variants.some(variant => (cart[variant.id] ?? 0) > 0)).length;

    return <>
        {saved.length > 0 && <SavedInfoLine count={saved.length} total={total} ranged={ranged} inCart={inCart} />}
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="text-2xl font-bold sm:text-3xl">შენახულები</h1>
                {saved.length > 0 && <p className="text-sm text-text-secondary">{saved.length} პროდუქტი</p>}
            </div>

            <div className="hidden grid-cols-3 gap-5 md:grid lg:grid-cols-4">
                {items.map(product => <StorefrontCard key={product.id} product={product} />)}
            </div>

            <div className="md:hidden">
                {phoneItems.length ? phoneItems.map(product => <SavedSwipeRow key={product.id} product={product}
                    onGone={id => setRemoved(current => new Set(current).add(id))} />)
                    : <ShopEmptyState icon="solar:heart-bold" title="შენახულები ცარიელია" text="პროდუქტის ქარდზე გულს დააჭირეთ და აქ გამოჩნდება." />}
            </div>
        </main>
    </>;
}
