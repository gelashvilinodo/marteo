"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { ShopDirectoryItem } from "@/lib/marteoshop/storefront";

const LATIN = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
// ა … ჰ (U+10D0 – U+10F0)
const GEORGIAN = Array.from({ length: 33 }, (_, i) => String.fromCharCode(0x10d0 + i));
const DIGITS = "0-9";
const OTHER = "#";
const ORDER = [...LATIN, ...GEORGIAN, DIGITS, OTHER];

/** სახელის პირველი ასო/ციფრი → ჯგუფი: A–Z, ა–ჰ (მთავრულიც), 0-9, დანარჩენი "#". */
function groupOf(name: string) {
    const first = name.match(/[\p{L}\p{N}]/u)?.[0] ?? "";
    if (!first) return OTHER;
    if (/\d/.test(first)) return DIGITS;
    const code = first.codePointAt(0)!;
    // მთავრული (Ა … Ჰ) → მხედრული
    if (code >= 0x1c90 && code <= 0x1cb0) return String.fromCharCode(code - 0x1c90 + 0x10d0);
    if (code >= 0x10d0 && code <= 0x10f0) return first;
    const upper = first.toUpperCase();
    return /^[A-Z]$/.test(upper) ? upper : OTHER;
}

// დალაგება კოდით (არა Intl.Collator-ით), რომ სერვერზე და ბრაუზერში ერთნაირი იყოს (hydration).
const byName = (a: ShopDirectoryItem, b: ShopDirectoryItem) => {
    const x = a.name.toLowerCase();
    const y = b.name.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
};

/**
 * ყველა მაღაზია ანბანით (/shop?view=shops): ზემოთ ასოების ზოლი (ცარიელი ასოები მკრთალი) და ძებნა,
 * ქვემოთ ჯგუფები — მარცხნივ დიდი ასო, მარჯვნივ მაღაზიები სვეტებად (პატარა ლოგო + სახელი).
 */
export default function ShopDirectory({ shops }: { shops: ShopDirectoryItem[] }) {
    const [letter, setLetter] = useState("");
    const [query, setQuery] = useState("");

    const groups = useMemo(() => {
        const map = new Map<string, ShopDirectoryItem[]>();
        for (const shop of shops) {
            const key = groupOf(shop.name);
            map.set(key, [...(map.get(key) ?? []), shop]);
        }
        for (const list of map.values()) list.sort(byName);
        return map;
    }, [shops]);

    const q = query.trim().toLowerCase();
    const visible = ORDER
        .filter(key => groups.has(key) && (!letter || key === letter))
        .map(key => ({ key, items: groups.get(key)!.filter(shop => !q || shop.name.toLowerCase().includes(q)) }))
        .filter(group => group.items.length);

    const chip = (key: string, label: string, enabled = true) => {
        const active = letter === key;
        return <button key={key || "all"} type="button" disabled={!enabled} onClick={() => setLetter(key)} aria-pressed={active}
            className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-2 text-sm font-semibold transition ${active
                ? "bg-[var(--shop-logo)] text-[var(--shop-on-primary)]"
                : enabled ? "text-text-primary hover:bg-black/5 dark:hover:bg-white/10" : "cursor-default text-text-secondary/35"}`}>
            {label}
        </button>;
    };

    return <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-2xl font-bold sm:text-3xl">ყველა მაღაზია</h1>
            <label className="flex h-11 w-full items-center gap-2 rounded-xl bg-surface px-4 ring-1 ring-border focus-within:ring-2 focus-within:ring-[var(--shop-logo)] sm:w-80">
                <Icon icon="solar:magnifer-linear" className="h-5 w-5 shrink-0 text-text-secondary" aria-hidden="true" />
                <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="მოძებნეთ მაღაზია"
                    aria-label="მაღაზიის ძებნა" className="h-full w-full bg-transparent text-sm outline-none placeholder:text-text-secondary" />
            </label>
        </div>

        {/* ასოები ორ ხაზად: ლათინური (+ „ყველა“) და ქართული (+ 0-9). ტელეფონზე თითოეული გადაისქროლება, დესკტოპზე ეტევა / გადადის. */}
        <nav aria-label="ასოები" className="mt-4 space-y-1">
            {[
                [chip("", "ყველა"), ...LATIN.map(key => chip(key, key, groups.has(key)))],
                [...GEORGIAN.map(key => chip(key, key, groups.has(key))), chip(DIGITS, DIGITS, groups.has(DIGITS)), groups.has(OTHER) && chip(OTHER, OTHER)],
            ].map((row, i) => <div key={i} className="shop-row-scroll -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <div className="flex w-max items-center gap-0.5 sm:w-auto sm:flex-wrap">{row}</div>
            </div>)}
        </nav>

        <div className="mt-4 border-t border-border">
            {visible.length
                ? visible.map(group => <section key={group.key} aria-label={group.key}
                    className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-b border-border py-5 sm:grid-cols-[5rem_1fr] sm:py-7">
                    <p aria-hidden="true" className="text-3xl font-bold leading-none text-[#0f1c2e] dark:text-[var(--shop-logo)] sm:text-5xl">{group.key}</p>
                    <ul className="grid grid-cols-1 gap-x-6 gap-y-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                        {group.items.map(shop => <li key={shop.slug}>
                            <Link href={`/shop/${shop.slug}`} className="group flex min-h-10 items-center gap-2.5 rounded-lg py-1 text-[15px] hover:text-[#0f1c2e] dark:hover:text-[var(--shop-logo)]">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 ring-1 ring-black/10 transition group-hover:ring-2 group-hover:ring-[var(--shop-logo)]">
                                    {shop.logoUrl
                                        ? <img src={shop.logoUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
                                        : <span className="text-xs font-bold text-[#0f1c2e]">{shop.name.trim().slice(0, 1).toUpperCase()}</span>}
                                </span>
                                <span className="min-w-0 group-hover:underline">{shop.name}</span>
                            </Link>
                        </li>)}
                    </ul>
                </section>)
                : <p className="py-14 text-center text-text-secondary">მაღაზია ვერ მოიძებნა.</p>}
        </div>
    </main>;
}
