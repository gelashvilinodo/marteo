"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ChipMarquee from "@/components/shop/ChipMarquee";

// count = null — ციფრი ჯერ ბაზიდან მოდის (ჩატვირთვისას კატეგორიები უკვე ჩანს, ციფრის ადგილას მოციმციმე ზოლაკია).
export type ChipGroup = { key: string; label: string; count: number | null };

const chip = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition ${active ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]" : "border-border bg-surface text-text-primary hover:border-accent"}`;

/**
 * კატეგორიების ზოლი (მთავარი გვერდი და მაღაზიის გვერდი). არჩეულ კატეგორიას და ძებნას მისამართიდან კითხულობს,
 * ამიტომ მაღაზიის გვერდზე layout-ში დგას და კატეგორიის შეცვლისას თავიდან არ იტვირთება.
 * still — ცოტა კატეგორიაა და ეკრანზე ეტევა: არ მოძრაობს, ვიწრო ეკრანზე თითით გადაისქროლება.
 */
export default function ShopCategoryChips({ basePath, groups, still = false }: { basePath: string; groups: ChipGroup[]; still?: boolean }) {
    const searchParams = useSearchParams();
    const q = searchParams.get("q")?.trim() ?? "";
    const category = searchParams.get("category") ?? "";
    // ფასდაკლებების (და სხვა) გვერდზე კატეგორია ამავე გვერდის შიგნით ფილტრავს.
    const view = searchParams.get("view") ?? "";
    const groupKey = category.split("/")[0];
    const onGroup = groups.some(item => item.key === category);

    // ძებნა ბმულებში რჩება; გვერდი კატეგორიის შეცვლისას თავიდან იწყება.
    const href = (key?: string) => {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (view) params.set("view", view);
        if (key) params.set("category", key);
        return params.size ? `${basePath}?${params}` : basePath;
    };

    // ერთი ასლი; მეორე ასლი მხოლოდ უწყვეტი მოძრაობისთვისაა (ეკრანის მკითხველი და Tab მას არ ხედავს).
    const copy = (index: number) => <ul key={index} aria-hidden={index === 1 || undefined}
        className={still ? "flex w-max items-center gap-2" : "flex min-w-[100vw] shrink-0 items-center gap-2 pr-2"}>
        <li><Link href={href()} tabIndex={index ? -1 : undefined} aria-current={!index && !category ? "page" : undefined} className={chip(!category)}>ყველა</Link></li>
        {groups.map(item => {
            const active = groupKey === item.key;
            return <li key={item.key}>
                <Link href={href(item.key)} tabIndex={index ? -1 : undefined} aria-current={!index && active && onGroup ? "page" : undefined}
                    className={`${chip(active)} ${item.count !== 0 || active ? "" : "opacity-50"}`}>
                    {item.label}{item.count === null
                        ? <span aria-hidden="true" className="h-3 w-4 animate-pulse rounded-full bg-border motion-reduce:animate-none" />
                        : <span className={active ? "opacity-70" : "text-text-secondary"}>{item.count}</span>}
                </Link>
            </li>;
        })}
    </ul>;

    return still
        ? <nav aria-label="კატეგორიები" className="shop-chip-marquee mx-auto max-w-7xl px-4 pt-3 sm:px-6"><div className="py-1">{copy(0)}</div></nav>
        : <ChipMarquee className="pt-3">{[0, 1].map(copy)}</ChipMarquee>;
}
