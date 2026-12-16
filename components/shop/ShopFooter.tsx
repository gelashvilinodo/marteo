"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/shared/Icon";
import ShopFooterArt from "@/components/shop/ShopFooterArt";
import { MARTEO_CONTACTS } from "@/lib/marteo-contacts";
import { openCookieSettings } from "@/lib/consent/cookie-consent";
import { THEME_STORAGE_KEY, applyTheme, normalizeTheme, saveTheme, type ThemePreference } from "@/lib/theme/theme-preference";

/**
 * marteoShop-ის ფუტერი — ყველა მაღაზიის გვერდზე ერთნაირია (app/shop/layout.tsx). ბმულების სვეტების ნაცვლად „პულტია“:
 * ზემოთ ასვლა, პირდაპირ მიწერა (Messenger / Instagram / ზარი), ამ გვერდის გაზიარება, დღის / ღამის რეჟიმი,
 * გამყიდველად გახდომა; ბოლოში სოციალური ქსელები და წესები, მათ უკან — ლაიმისფერი პროდუქტების ნახატი (ShopFooterArt).
 * ფერები ჰედერისაა (მუქი ლურჯი + ლაიმი) ორივე რეჟიმში. სვეტებიანი ვარიანტი შენახულია: ShopFooterColumns.tsx.
 */
export default function ShopFooter() {
    return <footer className="relative mt-20 border-t-[length:var(--shop-header-line-w)] border-[var(--shop-header-line)] bg-[var(--shop-header-bg)] text-[var(--shop-header-fg)]">
        <BackToTop />

        <div className="mx-auto grid max-w-7xl gap-3 px-3 pb-4 pt-11 sm:gap-4 sm:px-6 lg:grid-cols-12">
            {/* მიწერა: ყველაზე ხშირი მიზეზი, რის გამოც მყიდველი გვერდის ბოლომდე ჩადის. */}
            <section aria-labelledby="shop-footer-help" className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6 lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--shop-logo)]">დახმარება</p>
                <h2 id="shop-footer-help" className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">კითხვა გაქვთ? მოგვწერეთ პირდაპირ.</h2>
                <p className="mt-2 max-w-md text-sm text-white/60">პროდუქტზე, შეკვეთაზე ან მიწოდებაზე — აირჩიეთ, სადაც თქვენთვის უფრო მოსახერხებელია.</p>
                <div className="mt-5 grid grid-cols-3 gap-2">
                    <ContactTile href={MARTEO_CONTACTS.messengerChat} icon="ri:messenger-line" label="Messenger" short="Messenger" hint="მიწერა" external />
                    <ContactTile href={MARTEO_CONTACTS.instagramChat} icon="ri:instagram-line" label="Instagram" short="Instagram" hint="მიწერა" external />
                    <ContactTile href={MARTEO_CONTACTS.phoneHref} icon="solar:phone-calling-linear" label={MARTEO_CONTACTS.phone} short="დარეკვა" hint="დარეკვა" />
                </div>
            </section>

            {/* გამყიდველებისთვის: ლაიმისფერი ბარათი, რომ შორიდან ჩანდეს. */}
            <Link href="/register" className="group relative flex min-h-48 flex-col justify-between overflow-hidden rounded-3xl bg-[var(--shop-logo)] p-5 text-[var(--shop-on-primary)] sm:p-6 lg:col-span-5">
                <Icon icon="solar:shop-2-bold-duotone" aria-hidden="true"
                    className="pointer-events-none absolute -bottom-8 -right-6 h-48 w-48 opacity-15 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none" />
                <p className="text-xs font-semibold uppercase tracking-wider opacity-70">გამყიდველებისთვის</p>
                <div className="relative">
                    <h2 className="text-2xl font-bold leading-tight sm:text-3xl">გაქვთ საკუთარი ბრენდი?<br />გაყიდეთ marteoShop-ზე.</h2>
                    <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--shop-on-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--shop-logo)]">
                        დაიწყეთ გაყიდვა
                        <Icon icon="solar:arrow-right-linear" className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                    </span>
                </div>
            </Link>

            {/* ამ გვერდთან დაკავშირებული მოქმედებები და საიტის პარამეტრები. */}
            <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-4 lg:col-span-12">
                <div className="flex flex-wrap items-center gap-2">
                    <ShareButton />
                    <button type="button" onClick={openCookieSettings}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-medium transition hover:border-[var(--shop-logo)] hover:text-[var(--shop-logo)] motion-reduce:transition-none">
                        <Icon icon="ph:cookie" className="h-4 w-4 shrink-0" aria-hidden="true" />ქუქის პარამეტრები
                    </button>
                </div>
                <ThemeSwitch />
            </div>
        </div>

        {/* ბოლო ბლოკი: სოციალური ქსელები და წესები, მათ უკან მთელ სიმაღლეზე — პროდუქტების ნახატი. ზემოთ თითქმის უჩინარია
            (ტექსტი იკითხება) და ქვემოთ ნელ-ნელა მკვეთრდება. სიმაღლე ფიქსირებულია, რომ ტელეფონზე (სადაც ტექსტი
            ბევრ ხაზზეა) ნახატი ტექსტის უმეტესობის უკან არ აიწიოს. */}
        <div className="relative overflow-hidden">
            <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-5 px-4 pt-4 sm:px-6 md:flex-row md:items-end md:justify-between">
                <ul className="flex gap-2" aria-label="სოციალური ქსელები">
                    {SOCIALS.map(social => <li key={social.label}>
                        <a href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}
                            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] transition hover:-translate-y-0.5 hover:bg-[var(--shop-logo)] hover:text-[var(--shop-on-primary)] motion-reduce:transition-none">
                            <Icon icon={social.icon} className="h-5 w-5" aria-hidden="true" />
                        </a>
                    </li>)}
                </ul>
                <nav aria-label="წესები" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60">
                    <Link href="/terms" className="transition hover:text-[var(--shop-logo)]">წესები და პირობები</Link>
                    <Link href="/privacy" className="transition hover:text-[var(--shop-logo)]">კონფიდენციალურობის პოლიტიკა</Link>
                    <Link href="/terms#delivery" className="transition hover:text-[var(--shop-logo)]">მიწოდება და დაბრუნება</Link>
                </nav>
            </div>
            <p className="relative z-10 mx-auto max-w-7xl px-4 pt-3 text-xs text-white/40 sm:px-6">
                © {new Date().getFullYear()} marteoShop · {MARTEO_CONTACTS.legalName} · {MARTEO_CONTACTS.address}
            </p>
            {/* ადგილი ნახატისთვის. დაბალია, რომ ლეპტოპზე ბოლომდე ჩასქროლვისას მთელი ფუტერი „ზემოთ ასვლის“ ღილაკიანად ეკრანზე ჩანდეს. */}
            <div className="h-[clamp(5rem,10vw,9rem)] pb-[env(safe-area-inset-bottom)]" />
            <ShopFooterArt className="absolute inset-x-0 bottom-0 h-[calc(clamp(5rem,10vw,9rem)+7rem)] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.08)_40%,rgba(0,0,0,0.6)_72%,black_100%)]" />
        </div>
    </footer>;
}

const SOCIALS = [
    { label: "Facebook", icon: "ri:facebook-fill", href: MARTEO_CONTACTS.facebook },
    { label: "Instagram", icon: "ri:instagram-line", href: MARTEO_CONTACTS.instagram },
    { label: "TikTok", icon: "ri:tiktok-fill", href: MARTEO_CONTACTS.tiktok },
];

// ტელეფონზე სამი პატარა კვადრატია (ხატულა + მოკლე სახელი), დიდ ეკრანზე — ხატულა გვერდით ტექსტით.
function ContactTile({ href, icon, label, short, hint, external }: { href: string; icon: string; label: string; short: string; hint: string; external?: boolean }) {
    return <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl bg-white/[0.06] p-3 text-center transition sm:flex-row sm:gap-3 sm:text-left hover:bg-white/[0.12] motion-reduce:transition-none">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--shop-logo)] text-[var(--shop-on-primary)] transition-transform group-hover:scale-105 motion-reduce:transition-none">
            <Icon icon={icon} className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 max-w-full">
            <span className="hidden text-xs text-white/50 sm:block">{hint}</span>
            <span className="block truncate text-xs font-semibold sm:hidden">{short}</span>
            <span className="hidden truncate text-sm font-semibold sm:block">{label}</span>
        </span>
    </a>;
}

// ლაიმისფერი „ენა“ ფუტერის ზედა ხაზზე: მაღაზიის სქროლის ზოლს (#shop-scroll) თავში აბრუნებს.
function BackToTop() {
    function toTop() {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById("shop-scroll")?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
    return <button type="button" onClick={toTop}
        className="group absolute left-1/2 top-0 flex h-12 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border-[length:var(--shop-header-line-w)] border-[var(--shop-header-bg)] bg-[var(--shop-logo)] px-5 text-sm font-semibold text-[var(--shop-on-primary)] shadow-lg transition hover:-translate-y-[60%] motion-reduce:transition-none">
        <Icon icon="solar:arrow-up-linear" className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none" aria-hidden="true" />
        ზემოთ ასვლა
    </button>;
}

// ამ გვერდის (პროდუქტის, მაღაზიის, ძებნის) გაზიარება: ტელეფონზე სისტემის ფანჯარა, სხვაგან ბმულის კოპირება.
function ShareButton() {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    async function share() {
        const url = window.location.href;
        if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
            try { await navigator.share({ title: document.title, url }); } catch { /* მომხმარებელმა დახურა */ }
            return;
        }
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
        } catch { /* ბრაუზერმა კოპირება არ დაუშვა */ }
    }

    return <button type="button" onClick={share} aria-live="polite"
        className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition motion-reduce:transition-none ${copied ? "bg-[var(--shop-logo)] text-[var(--shop-on-primary)]" : "bg-white text-[var(--shop-header-bg)] hover:bg-white/90"}`}>
        <Icon icon={copied ? "solar:check-circle-linear" : "solar:share-linear"} className="h-4 w-4 shrink-0" aria-hidden="true" />
        {copied ? "ბმული დაკოპირდა" : "ამ გვერდის გაზიარება"}
    </button>;
}

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: string }[] = [
    { value: "light", label: "დღე", icon: "solar:sun-2-linear" },
    { value: "dark", label: "ღამე", icon: "solar:moon-linear" },
    { value: "system", label: "აუტო", icon: "solar:monitor-linear" },
];

// რეჟიმი იკითხება <html data-theme>-დან და იცვლება სხვა ჩანართშიც (იგივე, რაც მართეოს ფუტერში).
function subscribeTheme(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const onStorage = (event: StorageEvent) => {
        if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
        applyTheme(normalizeTheme(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => {
        observer.disconnect();
        window.removeEventListener("storage", onStorage);
    };
}

function ThemeSwitch() {
    const theme = useSyncExternalStore(subscribeTheme, () => normalizeTheme(document.documentElement.getAttribute("data-theme")), () => null);
    return <div role="group" aria-label="ფერის რეჟიმი" className="flex items-center gap-1 self-start rounded-full bg-white/[0.06] p-1 sm:self-auto">
        {THEME_OPTIONS.map(option => {
            const selected = theme === option.value;
            return <button key={option.value} type="button" aria-pressed={selected}
                onClick={() => { applyTheme(option.value); saveTheme(option.value); }}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition motion-reduce:transition-none ${selected ? "bg-[var(--shop-logo)] text-[var(--shop-on-primary)]" : "text-white/70 hover:text-white"}`}>
                <Icon icon={option.icon} className="h-4 w-4 shrink-0" aria-hidden="true" />
                {option.label}
            </button>;
        })}
    </div>;
}
