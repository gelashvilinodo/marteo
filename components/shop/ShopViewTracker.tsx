"use client";

import { useEffect } from "react";
import { SHOP_SEEN_COOKIE, SHOP_SEEN_MAX, SHOP_SEEN_MAX_COUNT, parseShopSeen } from "@/lib/marteoshop/seen";

/**
 * პროდუქტის გვერდი: ნანახი კატეგორია ქუქიში იწერება („ყველა პროდუქტის“ დალაგებისთვის — ინტერესები).
 * მხოლოდ კატეგორიები და რაოდენობა, პროდუქტი არა; ბოლოს ნანახი პირველია, სულ მაქს. SHOP_SEEN_MAX.
 */
export default function ShopViewTracker({ category }: { category: string }) {
    useEffect(() => {
        const current = document.cookie.split("; ").find(part => part.startsWith(`${SHOP_SEEN_COOKIE}=`))?.slice(SHOP_SEEN_COOKIE.length + 1);
        const seen = parseShopSeen(current);
        const count = Math.min((seen.get(category) ?? 0) + 1, SHOP_SEEN_MAX_COUNT);
        seen.delete(category);
        const next = [[category, count] as const, ...seen].slice(0, SHOP_SEEN_MAX);
        const value = encodeURIComponent(next.map(([key, n]) => `${key}:${n}`).join(","));
        document.cookie = `${SHOP_SEEN_COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 90}; samesite=lax`;
    }, [category]);
    return null;
}
