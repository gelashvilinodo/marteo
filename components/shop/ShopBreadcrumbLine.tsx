"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";

export type ShopCrumb = { label: string; href?: string };

/**
 * ლაიმისფერი ზოლი ჰედერის ქვემოთ (როგორც მთავარ გვერდზე ShopInfoLine), შიგნით გზა: მთავარი › კატეგორია › … › პროდუქტი.
 * დესკტოპზე მთლიანად ეტევა. ტელეფონზე, თუ ერთ ხაზზე არ ეტევა, ჰორიზონტალურად სქროლავს და ჩატვირთვისას ბოლოშია
 * გადაწეული — ჩანს მიმდინარე გვერდი, „მთავარი“ კი მარცხნივ იმალება და თითით გადაისქროლება.
 */
export default function ShopBreadcrumbLine({ items }: { items: ShopCrumb[] }) {
    const scrollRef = useRef<HTMLElement>(null);

    useLayoutEffect(() => {
        const el = scrollRef.current;
        const list = el?.firstElementChild;
        if (!el || !list) return;
        // შრიფტი გვიან იტვირთება და ზოლს აგანიერებს, ამიტომ ზომის ყოველ ცვლილებაზე ისევ ბოლოში გადავწევთ,
        // სანამ მომხმარებელი თავად არ გადასქროლავს.
        let touched = false;
        const toEnd = () => { if (!touched) el.scrollLeft = el.scrollWidth; };
        const touch = () => { touched = true; };
        toEnd();
        const observer = new ResizeObserver(toEnd);
        observer.observe(list);
        el.addEventListener("pointerdown", touch);
        el.addEventListener("wheel", touch, { passive: true });
        return () => {
            observer.disconnect();
            el.removeEventListener("pointerdown", touch);
            el.removeEventListener("wheel", touch);
        };
    }, [items]);

    // z-10: ფასის ზოლის (.shop-buy-bar, z-[5]) ზემოთ, რომ გადახვევისას ის ამ ზოლის ქვეშ შევიდეს; ჰედერის (z-30) მენიუს ქვეშ.
    return <div className="sticky top-0 z-20 bg-[var(--shop-logo,var(--color-accent))] text-[13px] font-medium text-[var(--shop-on-primary,#fff)]">
        <nav ref={scrollRef} aria-label="გზა" className="mx-auto h-8 max-w-7xl overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <ol className="flex h-full w-max min-w-full items-center gap-1.5 whitespace-nowrap px-4 sm:px-6">
                {items.map((item, index) => {
                    const last = index === items.length - 1;
                    return <li key={`${index}-${item.label}`} className="flex items-center gap-1.5">
                        {index > 0 && <Icon icon="solar:alt-arrow-right-linear" className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />}
                        {last || !item.href
                            ? <span aria-current={last ? "page" : undefined} className={last ? "font-bold" : "opacity-80"}>{item.label}</span>
                            : <Link href={item.href} className="opacity-80 underline-offset-2 transition hover:underline hover:opacity-100">
                                {index === 0 && <Icon icon="solar:home-2-linear" className="-mt-0.5 mr-1 inline h-4 w-4" aria-hidden="true" />}
                                {item.label}
                            </Link>}
                    </li>;
                })}
            </ol>
        </nav>
    </div>;
}
