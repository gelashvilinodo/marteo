"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const SLOT_ID = "shop-line";

/**
 * ლაიმისფერი ზოლი ჰედერის ქვემოთ — layout-შია, ჰედერთან ერთად იტვირთება და სქროლისას არ ინძრევა (სქროლის ზოლის გარეთაა).
 * ყველა გვერდზე ჩანს; შიგთავსს თითოეული გვერდი თავად სვამს <ShopLine>-ით. თუ გვერდს შიგთავსი არ აქვს, ზოლი ცარიელია.
 */
export function ShopLineBar() {
    return <div id={SLOT_ID} className="relative z-20 h-8 shrink-0 overflow-hidden bg-[var(--shop-logo,var(--color-accent))] text-[13px] font-medium text-[var(--shop-on-primary,#fff)]" />;
}

const subscribe = () => () => {};

/**
 * გვერდის შიგთავსი ლაიმისფერ ზოლში (portal ShopLineBar-ში). ჩანს მხოლოდ ბრაუზერში ჩატვირთვის შემდეგ —
 * ზოლი თავად უკვე ადგილზეა, ამიტომ არაფერი გადახტება.
 */
export default function ShopLine({ children }: { children: ReactNode }) {
    const slot = useSyncExternalStore(subscribe, () => document.getElementById(SLOT_ID), () => null);
    return slot ? createPortal(<div className="h-full">{children}</div>, slot) : null;
}
