"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@iconify/react";
import { SHOP_CATEGORIES, SHOP_CATEGORY_ICONS } from "@/lib/marteoshop/categories";
import { SHOP_NAV } from "@/lib/marteoshop/nav";

// სტილები: ჰოვერი — სავსე ლაიმი; გახსნილი კატეგორია — სავსე ლაიმი (რჩება); არჩეული (გვერდზე მოქმედი) — ღია ლაიმი, მსხვილი და ლაიმის ზოლი მარცხნივ.
const row = (state: "open" | "current" | "idle") =>
    `relative flex w-full min-h-11 items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left text-[15px] transition motion-reduce:transition-none
     hover:bg-primary hover:text-[var(--shop-on-primary,#fff)]
     ${state === "open" ? "bg-primary font-semibold text-[var(--shop-on-primary,#fff)]"
        : state === "current" ? "bg-primary/20 font-semibold before:absolute before:inset-y-2 before:left-1 before:w-1 before:rounded-full before:bg-primary" : ""}`;
const panel = "absolute inset-y-0 flex w-[86vw] max-w-80 flex-col bg-surface text-text-primary transition-transform duration-300 ease-out motion-reduce:transition-none sm:w-80";

/**
 * კატეგორიების მენიუ მარცხნიდან. ძირითად კატეგორიაზე დაჭერით გვერდით მეორე ფანჯარა გამოდის ქვეკატეგორიებით
 * (ტელეფონზე პირველს გადაეფარება და „უკან“ ღილაკი აქვს). პატარა ეკრანზე ზოგადი ნავიგაციაც აქაა, რადგან ჰედერში არ ეტევა.
 */
export default function ShopCategoryDrawer({ open, onClose, basePath, category, view }: {
    open: boolean; onClose: () => void; basePath: string; category: string; view: string;
}) {
    const [groupKey, setGroupKey] = useState<string | null>(null);
    // დახურვისას ფანჯარა ბოლო კატეგორიას აჩვენებს, სანამ გასრიალდება.
    const [shownKey, setShownKey] = useState<string | null>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const currentGroup = category.split("/")[0];
    const group = SHOP_CATEGORIES.find(item => item.key === shownKey);
    const href = (key?: string) => key ? `${basePath}?category=${encodeURIComponent(key)}` : basePath;
    // „ყველა პროდუქტი“: მთავარიდან — ცალკე გვერდი /shop/all (უსასრულო სქროლი; მთავარზე ლოგოთი ბრუნდები),
    // მაღაზიის გვერდზე — ამ მაღაზიის ყველა პროდუქტი. აქტიურია მხოლოდ თავად ამ გვერდზე, კატეგორიის გარეშე.
    const pathname = usePathname();
    const allHref = basePath === "/shop" ? "/shop/all" : basePath;
    const allCurrent = pathname === allHref && !category && !view;

    useEffect(() => {
        if (open) closeRef.current?.focus({ preventScroll: true });
        // eslint-disable-next-line react-hooks/set-state-in-effect -- დახურვისას მეორე ფანჯარაც იკეცება
        else setGroupKey(null);
    }, [open]);

    // ჰედერის ქვემოდან იწყება: ჰედერი არ ბუნდდება და მისი ნავიგაცია მენიუს გახსნისასაც მუშაობს.
    return <div id="shop-category-drawer" inert={!open}
        className={`fixed inset-x-0 bottom-0 top-24 z-40 overflow-hidden ${open ? "" : "pointer-events-none"}`}>
        <div aria-hidden="true" onClick={onClose}
            className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`} />

        <nav aria-label="კატეგორიები" className={`${panel} left-0 z-20 ${open ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}>
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
                <h2 className="text-lg font-bold">კატეგორიები</h2>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="მენიუს დახურვა"
                    className="flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-primary hover:text-[var(--shop-on-primary,#fff)]">
                    <Icon icon="solar:close-circle-linear" className="h-6 w-6" aria-hidden="true" />
                </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
                <ul className="mb-3 grid gap-1 border-b border-border pb-3 lg:hidden" aria-label="მაღაზიის ნავიგაცია">
                    {SHOP_NAV.map(item => <li key={item.view}>
                        <Link href={`/shop?view=${item.view}`} onClick={onClose} aria-current={view === item.view ? "page" : undefined}
                            className={row(view === item.view ? "current" : "idle")}>
                            <span className="flex items-center gap-3"><Icon icon={item.icon} className="h-5 w-5 shrink-0" aria-hidden="true" />{item.label}</span>
                        </Link>
                    </li>)}
                </ul>
                <ul className="grid gap-1">
                    <li><Link href={allHref} onClick={onClose} aria-current={allCurrent ? "page" : undefined}
                        className={row(allCurrent ? "current" : "idle")}>
                        <span className="flex items-center gap-3"><Icon icon="solar:shop-2-linear" className="h-5 w-5 shrink-0" aria-hidden="true" />ყველა პროდუქტი</span>
                    </Link></li>
                    {SHOP_CATEGORIES.map(item => {
                        const state = groupKey === item.key ? "open" : currentGroup === item.key ? "current" : "idle";
                        return <li key={item.key}>
                            <button type="button" onClick={() => { setShownKey(item.key); setGroupKey(key => key === item.key ? null : item.key); }}
                                aria-expanded={groupKey === item.key} aria-controls="shop-subcategories" className={row(state)}>
                                <span className="flex min-w-0 items-center gap-3">
                                    <Icon icon={SHOP_CATEGORY_ICONS[item.key] ?? "solar:widget-4-linear"} className="h-5 w-5 shrink-0" aria-hidden="true" />
                                    {item.label}
                                </span>
                                <Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5 shrink-0" aria-hidden="true" />
                            </button>
                        </li>;
                    })}
                </ul>
            </div>
        </nav>

        {/* ქვეკატეგორიები: კომპიუტერზე პირველი ფანჯრის უკნიდან გამოდის მის გვერდით, ტელეფონზე მას ზემოდან ეფარება. */}
        <div id="shop-subcategories" inert={!open || !groupKey} className={`${panel} left-0 z-30 border-l border-border sm:left-80 sm:z-10 ${open && groupKey ? "translate-x-0 shadow-2xl" : "-translate-x-full sm:-translate-x-[200%]"}`}>
            {group && <>
                <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-2 sm:px-4">
                    <button type="button" onClick={() => setGroupKey(null)} aria-label="უკან კატეგორიებზე"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-primary hover:text-[var(--shop-on-primary,#fff)] sm:hidden">
                        <Icon icon="solar:alt-arrow-left-linear" className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <h2 className="flex min-w-0 items-center gap-2.5 text-lg font-bold">
                        <Icon icon={SHOP_CATEGORY_ICONS[group.key] ?? "solar:widget-4-linear"} className="h-6 w-6 shrink-0" aria-hidden="true" />
                        <span className="truncate">{group.label}</span>
                    </h2>
                </div>
                <ul className="grid flex-1 content-start gap-1 overflow-y-auto p-3">
                    <li><Link href={href(group.key)} onClick={onClose} aria-current={category === group.key ? "page" : undefined}
                        className={row(category === group.key ? "current" : "idle")}>ყველა: {group.label}</Link></li>
                    {group.children.map(child => <li key={child.key}>
                        <Link href={href(child.key)} onClick={onClose} aria-current={category === child.key ? "page" : undefined}
                            className={row(category === child.key ? "current" : "idle")}>{child.label}</Link>
                    </li>)}
                </ul>
            </>}
        </div>
    </div>;
}
