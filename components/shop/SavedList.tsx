"use client";

import { useState } from "react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import { useShopBag } from "@/components/shop/ShopBag";
import StorefrontCard from "@/components/shop/StorefrontCard";
import SavedSwipeRow from "@/components/shop/SavedSwipeRow";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

/**
 * შენახულების სია. დესკტოპზე (md+) — ჩვეულებრივი ქარდების ბადე, როგორც იყო.
 * ტელეფონზე — სრული სიგანის ჰორიზონტალური ქარდები გასრიალებით (SavedSwipeRow). გასრიალებით წაშლილი ქარდი
 * სიიდან ქრება; ბაზამ თუ ვერ წაშალა (გული ისევ ჩაირთო), ისევ ჩნდება.
 */
export default function SavedList({ items }: { items: Card[] }) {
    const { isFavorite } = useShopBag();
    const [removed, setRemoved] = useState<Set<string>>(() => new Set());
    const phoneItems = items.filter(product => !(removed.has(product.id) && !isFavorite(product.id)));

    return <>
        <div className="hidden grid-cols-3 gap-5 md:grid lg:grid-cols-4">
            {items.map(product => <StorefrontCard key={product.id} product={product} />)}
        </div>

        <div className="md:hidden">
            {phoneItems.length ? phoneItems.map(product => <SavedSwipeRow key={product.id} product={product}
                onGone={id => setRemoved(current => new Set(current).add(id))} />)
                : <ShopEmptyState icon="solar:heart-bold" title="შენახულები ცარიელია" text="პროდუქტის ქარდზე გულს დააჭირეთ და აქ გამოჩნდება." />}
        </div>
    </>;
}
