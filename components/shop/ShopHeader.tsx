"use client";

import { useEffect, useRef, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@iconify/react";
import ShopCategoryDrawer from "@/components/shop/ShopCategoryDrawer";
import { ShopAccountButton, useShopAuth } from "@/components/shop/ShopAuth";
import { useShopBag } from "@/components/shop/ShopBag";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { SHOP_NAV, parseShopView } from "@/lib/marteoshop/nav";

// 360px-ზე ვიწრო ტელეფონზე (მაგ. iPhone SE) ღილაკები და ლოგო ცოტა პატარაა, რომ პროფილის ღილაკი ეკრანს არ გასცდეს.
const iconButton = "flex h-10 w-10 max-[359px]:w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl transition hover:bg-white/10 motion-reduce:transition-none";

const CATEGORY_KEYS = new Set(SHOP_CATEGORIES.flatMap(group => [group.key, ...group.children.map(child => child.key)]));

/**
 * ჰედერი layout-შია და გვერდებს შორის გადასვლისას თავიდან არ იტვირთება: საჭირო მონაცემებს (ძებნა, კატეგორია,
 * აქტიური ნავიგაცია, რომელ მაღაზიაში ვეძებთ) თავად კითხულობს მისამართიდან.
 */
export default function ShopHeader() {
    const pathname = usePathname();
    const params = useSearchParams();
    const segments = pathname.split("/").filter(Boolean);
    // /shop/<slug> — ერთი მაღაზიის გვერდი; /shop/p/<id> — პროდუქტი (იქ ძებნა მთელ მაღაზიაში ხდება).
    const shopPage = segments.length === 2 && segments[1] !== "p";
    const rawCategory = params.get("category") ?? "";
    return <ShopHeaderView key={`${pathname}?${params}`}
        menuBase={shopPage ? pathname : "/shop"}
        atHome={pathname === "/shop" && params.size === 0}
        q={(params.get("q") ?? "").slice(0, 150)}
        category={segments.length <= 2 && segments[1] !== "p" && CATEGORY_KEYS.has(rawCategory) ? rawCategory : ""}
        view={segments.length === 1 ? parseShopView(params.get("view")) : ""} />;
}

/**
 * marteoShop-ის ზედა ზოლი: ბურგერი (კატეგორიები) → ლოგო → ზოგადი ნავიგაცია → ძებნის ღილაკი.
 * ძებნის ველი ღილაკზე დაჭერით ჰედერის ქვემოთ ჩამოდის, დაბლარული ფონით. ძებნა მთელ მაღაზიაშია; მაღაზიის გვერდზე კატეგორიები
 * მხოლოდ ამ მაღაზიაში მოქმედებს (menuBase).
 */
// ძებნა ყოველთვის მთელ marteoShop-ში ხდება (მაღაზიის, კატეგორიის, ფასდაკლებების გვერდიდანაც) — მხოლოდ q.
// menuBase — კატეგორიების მენიუ მაღაზიის გვერდზე ამ მაღაზიაში რჩება.
// atHome — უკვე მთავარზე ვართ (ფილტრების გარეშე): ლოგო თავიდან აღარ ტვირთავს, მხოლოდ ზემოთ ასქროლავს.
export function ShopHeaderView({ menuBase = "/shop", q = "", category = "", view = "", atHome = false }: {
    menuBase?: string; q?: string; category?: string; view?: string; atHome?: boolean;
}) {
    const [searchOpen, setSearchOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    
    // ძებნა გახსნისთანავე მზადაა ასაკრეფად; Esc ხურავს. ღია ფანჯრის დროს გვერდი არ სქროლავს.
    useEffect(() => {
        if (!searchOpen && !menuOpen) return;
        if (searchOpen) inputRef.current?.focus({ preventScroll: true });
        const close = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setSearchOpen(false);
            setMenuOpen(false);
        };
        // გვერდი ჰედერის ქვემოთ, თავის ზოლში სქროლავს (app/shop/layout.tsx).
        const root = document.getElementById("shop-scroll") ?? document.documentElement;
        const previous = root.style.overflow;
        root.style.overflow = "hidden";
        window.addEventListener("keydown", close);
        return () => {
            root.style.overflow = previous;
            window.removeEventListener("keydown", close);
        };
    }, [searchOpen, menuOpen]);

    return <header className="relative z-30 shrink-0 bg-[var(--shop-header-bg,var(--color-surface))] text-[var(--shop-header-fg,var(--color-text-primary))]">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-2 max-[359px]:gap-0.5 max-[359px]:px-1.5 sm:gap-2 sm:px-4">
            <button type="button" onClick={() => { setSearchOpen(false); setMenuOpen(open => !open); }} aria-label={menuOpen ? "კატეგორიების დახურვა" : "კატეგორიები"} aria-expanded={menuOpen}
                aria-controls="shop-category-drawer"
                className={`${iconButton} ${menuOpen ? "bg-[var(--shop-logo)] text-[var(--shop-on-primary)] hover:bg-[var(--shop-logo)]" : ""}`}>
                <Icon icon={menuOpen ? "solar:close-circle-linear" : "solar:hamburger-menu-linear"} className="h-6 w-6" aria-hidden="true" />
            </button>
            {/* სატესტო ლოგო, სანამ ნამდვილი გვექნება. */}
            <Link href="/shop" onClick={event => {
                setMenuOpen(false);
                if (!atHome) return;
                event.preventDefault();
                document.getElementById("shop-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
            }} className="relative shrink-0 px-1 text-xl font-bold max-[359px]:text-lg tracking-tight">
                marteo<span className="text-[var(--shop-logo,var(--color-accent))]">Shop</span><LogoPending />
            </Link>

            <nav aria-label="მაღაზიის ნავიგაცია" className="mx-auto hidden lg:block">
                <ul className="flex items-center gap-4 xl:gap-8">
                    {SHOP_NAV.map(item => {
                        const active = view === item.view;
                        return <li key={item.view}>
                            <Link href={`/shop?view=${item.view}`} onClick={() => setMenuOpen(false)} aria-current={active ? "page" : undefined}
                                className={`relative flex h-16 items-center whitespace-nowrap px-3 text-sm font-medium transition hover:text-[var(--shop-logo)] motion-reduce:transition-none
                                    after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[var(--shop-logo)] after:transition-transform
                                    ${active ? "text-[var(--shop-logo)] after:scale-x-100" : "opacity-90 after:scale-x-0 hover:after:scale-x-100"}`}>
                                {item.label}
                            </Link>
                        </li>;
                    })}
                </ul>
            </nav>

            <button type="button" onClick={() => { setMenuOpen(false); setSearchOpen(open => !open); }}
                aria-label={searchOpen ? "ძებნის დახურვა" : "ძებნა"} aria-expanded={searchOpen} aria-controls="shop-search-panel"
                className={`${iconButton} ml-auto lg:ml-0 ${searchOpen ? "bg-[var(--shop-logo)] text-[var(--shop-on-primary)] hover:bg-[var(--shop-logo)]" : ""}`}>
                <Icon icon={searchOpen ? "solar:close-circle-linear" : "solar:magnifer-linear"} className="h-6 w-6" aria-hidden="true" />
            </button>
            {/* შენახულები და კალათა: ციფრი მაშინვე იცვლება (ShopBag). შეუსვლელს შესვლის ფანჯარა ეხსნება ახსნით,
                ცარიელზე პატარა წარწერა ჩანს, სხვა შემთხვევაში შესაბამისი გვერდი იხსნება. */}
            <HeaderBagButton kind="favorite" />
            <HeaderBagButton kind="cart" />
            <ShopAccountButton />
        </div>

        {/* ძებნის ზოლი ჰედერის ქვემოთ: ქვემოთ ჩამოსრიალდება, დანარჩენი გვერდი ბუნდდება. */}
        <div id="shop-search-panel" inert={!searchOpen} className={`absolute inset-x-0 top-full ${searchOpen ? "" : "pointer-events-none"}`}>
            <div aria-hidden="true" onClick={() => setSearchOpen(false)}
                className={`absolute inset-x-0 top-0 h-dvh bg-black/30 backdrop-blur-md transition-opacity duration-300 motion-reduce:transition-none ${searchOpen ? "opacity-100" : "opacity-0"}`} />
            <div className={`relative border-b border-border bg-surface/90 text-text-primary shadow-lg backdrop-blur-xl transition duration-300 ease-out motion-reduce:transition-none ${searchOpen ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"}`}>
                <form action="/shop" role="search" className="mx-auto flex max-w-3xl gap-2 px-4 py-5 sm:px-6">
                    <label htmlFor="shop-search" className="sr-only">პროდუქტის ან მაღაზიის ძებნა</label>
                    <div className="relative min-w-0 flex-1">
                        <Icon icon="solar:magnifer-linear" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                        <input ref={inputRef} id="shop-search" type="search" name="q" defaultValue={q} placeholder="მოძებნეთ პროდუქტი ან მაღაზია" enterKeyHint="search"
                            className="h-13 w-full rounded-xl border border-border bg-background pl-12 pr-3 text-[16px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/40" />
                    </div>
                    <button type="submit" className="h-13 shrink-0 rounded-xl bg-primary px-5 font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover">ძებნა</button>
                </form>
            </div>
        </div>

        <ShopCategoryDrawer open={menuOpen} onClose={() => setMenuOpen(false)} basePath={menuBase} category={category} view={view} />
    </header>;
}

const BAG = {
    favorite: { label: "შენახულები", empty: "შენახულები ცარიელია", href: "/shop/saved", icon: "solar:heart-linear", activeIcon: "solar:heart-bold" },
    cart: { label: "კალათა", empty: "კალათა ცარიელია", href: "/shop/cart", icon: "solar:cart-large-2-linear", activeIcon: "solar:cart-large-2-bold" },
} as const;

/** ჰედერის გული / კალათა ციფრით (10-დან „9+“). ცარიელზე დაჭერისას ღილაკის ქვემოთ მოკლე წარწერა ჩნდება. */
function HeaderBagButton({ kind }: { kind: "favorite" | "cart" }) {
    const router = useRouter();
    const pathname = usePathname();
    const { customer, requireLogin } = useShopAuth();
    const { favoriteCount, cartCount } = useShopBag();
    const [hint, setHint] = useState(0);
    const item = BAG[kind];
    const count = kind === "favorite" ? favoriteCount : cartCount;
    const current = pathname === item.href;

    useEffect(() => {
        if (!hint) return;
        const timer = window.setTimeout(() => setHint(0), 1800);
        return () => window.clearTimeout(timer);
    }, [hint]);

    function open() {
        if (!requireLogin(kind)) return;
        if (count === 0) setHint(value => value + 1);
        else router.push(item.href);
    }

    return <div className="relative">
        <button type="button" onClick={open} aria-label={customer && count ? `${item.label}: ${count}` : item.label} title={item.label}
            aria-current={current ? "page" : undefined}
            className={`${iconButton} relative hover:text-[var(--shop-logo)] ${current ? "text-[var(--shop-logo)]" : ""}`}>
            <Icon icon={current ? item.activeIcon : item.icon} className="h-6 w-6" aria-hidden="true" />
            {count > 0 && <span key={count} aria-hidden="true"
                className="shop-badge-pop absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--shop-logo)] px-1 text-[11px] font-bold leading-none text-[var(--shop-on-primary)] ring-2 ring-[var(--shop-header-bg)] sm:right-1 sm:top-1">
                {count > 9 ? "9+" : count}
            </span>}
        </button>
        {hint > 0 && <p key={hint} role="status"
            className="shop-hint absolute right-0 top-full z-40 mt-2 whitespace-nowrap rounded-xl bg-surface px-3.5 py-2 text-sm font-medium text-text-primary shadow-xl ring-1 ring-border sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
            {item.empty}
        </p>}
    </div>;
}

/** დაჭერისთანავე ნიშანი, რომ გადასვლა დაიწყო: ლოგოს ქვეშ ლაიმისფერი ხაზი ციმციმებს, სანამ ახალი გვერდი გამოჩნდება. */
function LogoPending() {
    const { pending } = useLinkStatus();
    return <span aria-hidden="true"
        className={`absolute inset-x-1 -bottom-1 h-[3px] rounded-full bg-[var(--shop-logo)] transition-opacity motion-reduce:transition-none ${pending ? "animate-pulse opacity-100" : "opacity-0"}`} />;
}
