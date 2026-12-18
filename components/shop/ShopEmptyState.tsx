"use client";

import Link from "next/link";
import { Icon } from "@iconify/react";
import { useShopAuth } from "@/components/shop/ShopAuth";

/** შენახულების / კალათის გვერდის ცარიელი ან „შედით ანგარიშზე“ მდგომარეობა. */
export default function ShopEmptyState({ icon, title, text, login }: { icon: string; title: string; text: string; login?: "favorite" | "cart" | "buy" | "orders" }) {
    const { openLogin } = useShopAuth();
    return <div className="mx-auto mt-6 flex max-w-md flex-col items-center rounded-[28px] bg-surface px-6 py-14 text-center shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0f1c2e] text-[var(--shop-logo)]">
            <Icon icon={icon} className="h-8 w-8" aria-hidden="true" />
        </span>
        <p className="mt-5 text-lg font-bold">{title}</p>
        <p className="mt-1 text-sm text-text-secondary">{text}</p>
        {login
            ? <button type="button" onClick={() => openLogin(login)} className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover">შესვლა</button>
            : <Link href="/shop" className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover">პროდუქტების ნახვა</Link>}
    </div>;
}
