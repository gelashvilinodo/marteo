"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import { useShopAuth } from "@/components/shop/ShopAuth";

/** იგივე ფორმა, რაც სერვერზე (lib/marteoshop/bag.ts): შენახული პროდუქტები და კალათა (ვარიანტი → რაოდენობა). */
export type ShopBagState = { favorites: string[]; cart: Record<string, number> };

type ShopBagValue = {
    isFavorite: (productId: string) => boolean;
    favoriteCount: number;
    /** გული მაშინვე იცვლება; ბაზამ თუ ვერ შეინახა, უკან ბრუნდება. */
    toggleFavorite: (productId: string) => void;
    cart: Record<string, number>;
    /** კალათაში რამდენი სხვადასხვა პროდუქტია (ჰედერის ციფრი); ცალების რაოდენობა არ ითვლება. */
    cartCount: number;
    /** რიცხვი მაშინვე იცვლება. Promise ბაზის პასუხს ელოდება (true — შენახულია); „ყიდვა“ ამას ელოდება გადასვლამდე. */
    addToCart: (variantId: string, quantity?: number) => Promise<boolean>;
    setCartQuantity: (variantId: string, quantity: number) => Promise<boolean>;
    /** კალათის ხაზის ფერის / ზომის შეცვლა: ძველი ვარიანტი ქრება, ახალი იმავე რაოდენობით ჩნდება (უკვე თუ იყო — ემატება). */
    replaceCartVariant: (fromVariantId: string, toVariantId: string, quantity: number) => Promise<boolean>;
    notify: (text: string, tone?: "ok" | "error") => void;
};

const ShopBagContext = createContext<ShopBagValue | null>(null);

export function useShopBag() {
    const value = useContext(ShopBagContext);
    if (!value) throw new Error("useShopBag must be used inside ShopBagProvider");
    return value;
}

async function send(url: string, body: object): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
    try {
        const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => ({})) as Record<string, unknown>;
        return { ok: response.ok, status: response.status, data };
    } catch {
        return { ok: false, status: 0, data: { error: "ინტერნეტთან კავშირი ვერ დამყარდა." } };
    }
}

const errorText = (data: Record<string, unknown>, fallback: string) => typeof data.error === "string" ? data.error : fallback;

/**
 * შენახულები და კალათა მთელ მაღაზიაში. ყველა ცვლილება „ოპტიმისტურია“: ეკრანი მაშინვე იცვლება, მოთხოვნა ფონზე მიდის,
 * და მხოლოდ შეცდომისას ბრუნდება წინა მდგომარეობაზე. ერთსა და იმავე ღილაკზე სწრაფი დაჭერებისას მხოლოდ ბოლო პასუხი ითვლება.
 */
export function ShopBagProvider({ initialBag, children }: { initialBag: ShopBagState; children: ReactNode }) {
    const { customer, requireLogin, openLogin } = useShopAuth();
    const [favorites, setFavorites] = useState(() => new Set(initialBag.favorites));
    const [cart, setCart] = useState(initialBag.cart);
    const [toast, setToast] = useState<{ id: number; text: string; tone: "ok" | "error" } | null>(null);
    const latest = useRef(new Map<string, number>());
    const counter = useRef(0);

    // სერვერიდან ახალი მონაცემი (შესვლა, გასვლა, router.refresh) — ის არის სწორი.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- სერვერის მნიშვნელობასთან სინქრონი
        setFavorites(new Set(initialBag.favorites));
        setCart(initialBag.cart);
    }, [initialBag]);

    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(null), 2600);
        return () => window.clearTimeout(timer);
    }, [toast]);

    const notify = useCallback((text: string, tone: "ok" | "error" = "ok") => setToast({ id: ++counter.current, text, tone }), []);

    /** ახალი მოთხოვნის ნომერი ამ გასაღებზე; პასუხი მხოლოდ მაშინ ცვლის ეკრანს, თუ ის ჯერ კიდევ ბოლოა. */
    const begin = useCallback((key: string) => {
        const id = ++counter.current;
        latest.current.set(key, id);
        return () => latest.current.get(key) === id;
    }, []);

    const handleFailure = useCallback((status: number, data: Record<string, unknown>, fallback: string) => {
        if (status === 401) openLogin(null);
        else notify(errorText(data, fallback), "error");
    }, [notify, openLogin]);

    const toggleFavorite = useCallback((productId: string) => {
        if (!requireLogin("favorite")) return;
        const wasFavorite = favorites.has(productId);
        const apply = (value: boolean) => setFavorites(current => {
            const next = new Set(current);
            if (value) next.add(productId); else next.delete(productId);
            return next;
        });
        apply(!wasFavorite);
        const isLatest = begin(`fav:${productId}`);
        void send("/api/shop/favorites", { productId, favorite: !wasFavorite }).then(({ ok, status, data }) => {
            if (ok || !isLatest()) return;
            apply(wasFavorite);
            handleFailure(status, data, "პროდუქტი ვერ შეინახა. სცადეთ ხელახლა.");
        });
    }, [favorites, requireLogin, begin, handleFailure]);

    const changeCart = useCallback(async (variantId: string, quantity: number, mode: "add" | "set") => {
        if (!requireLogin("cart")) return false;
        const previous = cart[variantId] ?? 0;
        const optimistic = mode === "add" ? previous + quantity : quantity;
        const apply = (value: number) => setCart(current => {
            const next = { ...current };
            if (value > 0) next[variantId] = value; else delete next[variantId];
            return next;
        });
        apply(optimistic);
        const isLatest = begin(`cart:${variantId}`);
        const { ok, status, data } = await send("/api/shop/cart", { variantId, quantity, mode });
        const saved = typeof data.quantity === "number" ? data.quantity : null;
        if (!isLatest()) return ok;
        if (ok) {
            if (saved !== null && saved !== optimistic) {
                apply(saved);
                if (data.limited) notify("მარაგში მეტი აღარ არის — რაოდენობა შემცირდა.", "error");
            }
            return true;
        }
        // ბაზამ რაოდენობა თუ დაგვიბრუნა (მაგ. მარაგი ამოიწურა), ის არის სწორი; თუ არა — წინა მდგომარეობა.
        apply(saved ?? previous);
        handleFailure(status, data, "კალათა ვერ შეინახა. სცადეთ ხელახლა.");
        return false;
    }, [cart, requireLogin, begin, handleFailure, notify]);

    const replaceCartVariant = useCallback(async (fromVariantId: string, toVariantId: string, quantity: number) => {
        if (!requireLogin("cart")) return false;
        const previous = { from: cart[fromVariantId] ?? 0, to: cart[toVariantId] ?? 0 };
        const apply = (from: number, to: number) => setCart(current => {
            const next = { ...current };
            if (from > 0) next[fromVariantId] = from; else delete next[fromVariantId];
            if (to > 0) next[toVariantId] = to; else delete next[toVariantId];
            return next;
        });
        apply(0, previous.to + quantity);
        const isLatest = begin(`cart:${fromVariantId}`);
        const { ok, status, data } = await send("/api/shop/cart", { mode: "replace", fromVariantId, variantId: toVariantId, quantity });
        if (!isLatest()) return ok;
        if (ok) {
            if (typeof data.quantity === "number" && data.quantity !== previous.to + quantity) {
                apply(0, data.quantity);
                if (data.limited) notify("მარაგში მეტი აღარ არის — რაოდენობა შემცირდა.", "error");
            }
            return true;
        }
        apply(previous.from, previous.to);
        handleFailure(status, data, "ფერი / ზომა ვერ შეიცვალა. სცადეთ ხელახლა.");
        return false;
    }, [cart, requireLogin, begin, handleFailure, notify]);

    const addToCart = useCallback((variantId: string, quantity = 1) => changeCart(variantId, quantity, "add"), [changeCart]);
    const setCartQuantity = useCallback((variantId: string, quantity: number) => changeCart(variantId, quantity, "set"), [changeCart]);

    const value = useMemo<ShopBagValue>(() => ({
        isFavorite: productId => customer !== null && favorites.has(productId),
        favoriteCount: customer ? favorites.size : 0,
        toggleFavorite,
        cart,
        // ერთი სახის პროდუქტი (ერთი ფერი + ზომა) ერთად ითვლება, რამდენი ცალიც არ უნდა იყოს — ცალები კალათის გვერდზე ჩანს.
        cartCount: customer ? Object.values(cart).filter(quantity => quantity > 0).length : 0,
        addToCart, setCartQuantity, replaceCartVariant, notify,
    }), [customer, favorites, toggleFavorite, cart, addToCart, setCartQuantity, replaceCartVariant, notify]);

    return <ShopBagContext.Provider value={value}>
        {children}
        <div aria-live="polite" className="shop-toast-area pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
            {toast && <p key={toast.id} role="status"
                className={`shop-toast flex max-w-md items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold shadow-2xl ${toast.tone === "error" ? "bg-danger text-white" : "bg-[#0f1c2e] text-white ring-1 ring-white/10"}`}>
                <Icon icon={toast.tone === "error" ? "solar:danger-circle-bold" : "solar:check-circle-bold"}
                    className={`h-5 w-5 shrink-0 ${toast.tone === "error" ? "" : "text-[var(--shop-logo)]"}`} aria-hidden="true" />
                {toast.text}
            </p>}
        </div>
    </ShopBagContext.Provider>;
}
