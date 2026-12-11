"use client";

import { useRef, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import { money } from "@/components/shop/StorefrontCard";
import { useAutoScrollLine } from "@/components/shop/useAutoScrollLine";
import ShopLine from "@/components/shop/ShopLine";

/**
 * შენახულების ლაიმისფერი ზოლი ჰედერის ქვემოთ (როგორც მთავარ გვერდზე ShopInfoLine).
 * დესკტოპი: მარცხნივ რაოდენობა და ჯამი, მარჯვნივ — რამდენია უკვე კალათაში.
 * ტელეფონი: იგივე + ჟესტების მინიშნება („← წაშლა · კალათაში →“). ზოლი ნამდვილად სქროლავს (თითით გადაიწევა)
 * და თავისითაც ნელა მიდის მარცხნივ, დაუსრულებლად: ორი ერთნაირი ასლია და ნახევარზე უკან ვხტებით, რაც არ ჩანს.
 * შეხებისას ჩერდება, აშვებიდან ცოტა ხანში ისევ იწყებს.
 */
type SavedLineProps = { count: number; total: number; ranged: boolean; inCart: number };

export default function SavedInfoLine(props: SavedLineProps) {
    return <ShopLine><SavedInfoLineContent {...props} /></ShopLine>;
}

function SavedInfoLineContent({ count, total, ranged, inCart }: SavedLineProps) {
    const scrollRef = useRef<HTMLDivElement>(null);

    useAutoScrollLine(scrollRef);

    const dot = <span aria-hidden="true" className="opacity-50">·</span>;
    const stats = <>
        <Item icon="solar:heart-linear">{count} შენახული</Item>
        {dot}
        <Item icon="solar:wallet-money-linear">ჯამი {money(String(total))}{ranged ? "-დან" : ""}</Item>
    </>;
    const cart = inCart > 0 && <Item icon="solar:cart-check-linear">{inCart} უკვე კალათაშია</Item>;

    return <>
        {/* დესკტოპი */}
        <div className="mx-auto hidden h-8 max-w-7xl items-center justify-between px-4 sm:px-6 md:flex">
            <p className="flex items-center gap-3">{stats}</p>
            {cart && <p>{cart}</p>}
        </div>

        {/* ტელეფონი: სქროლადი დაუსრულებელი ზოლი; მეორე ასლი მხოლოდ ვიზუალისთვისაა. */}
        <div ref={scrollRef} className="h-8 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
            <div className="flex h-full w-max">
                {[0, 1].map(copy => <p key={copy} aria-hidden={copy === 1 || undefined}
                    className="flex min-w-[100vw] shrink-0 items-center justify-around gap-5 pr-5">
                    {stats}
                    {cart && <>{dot}{cart}</>}
                    {dot}
                    <Item icon="solar:arrow-left-linear">წაშლა</Item>
                    {dot}
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">კალათაში<Icon icon="solar:arrow-right-linear" className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
                </p>)}
            </div>
        </div>
    </>;
}

export function Item({ icon, children }: { icon: string; children: ReactNode }) {
    return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />{children}
    </span>;
}
