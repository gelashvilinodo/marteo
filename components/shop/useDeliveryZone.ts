"use client";

import { useSyncExternalStore } from "react";
import { SHOP_DELIVERY_ZONES, isShopDeliveryZone, type ShopDeliveryZone } from "@/lib/marteoshop/delivery";

// მიწოდების ადგილი ბრაუზერში ინახება (შემდეგ ვიზიტზეც ის რჩება) — კალათა და ყიდვის გვერდი ერთსა და იმავეს იყენებს.
// useSyncExternalStore — სერვერზე null, ბრაუზერში შენახული.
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
export const writeDeliveryZone = (zone: ShopDeliveryZone | null) => {
    try { if (zone) localStorage.setItem(ZONE_KEY, zone); else localStorage.removeItem(ZONE_KEY); } catch { /* პირადი რეჟიმი */ }
    zoneListeners.forEach(listener => listener());
};
export const deliveryZoneLabel = (zone: ShopDeliveryZone | null) => zone ? SHOP_DELIVERY_ZONES.find(item => item.value === zone)?.label ?? null : null;

export function useDeliveryZone() {
    return useSyncExternalStore(subscribeZone, readZone, () => null);
}
