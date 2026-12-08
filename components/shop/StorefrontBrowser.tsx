import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { createPgReader } from "@/lib/database/pg-reader";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { getStorefront, parseShopCategory } from "@/lib/marteoshop/storefront";
import StorefrontCard from "@/components/shop/StorefrontCard";

export type StorefrontSearchParams = Record<string, string | string[] | undefined>;

const chip = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition ${active ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]" : "border-border bg-surface text-text-primary hover:border-accent"}`;

/**
 * კატეგორიები, ძებნა და პროდუქტების ბადე. იყენებს მთავარი ლენდინგი (/shop) და ერთი მაღაზიის გვერდი (/shop/<slug>),
 * რომელიც businessId-ს გადასცემს და მხოლოდ თავის პროდუქტებს აჩვენებს.
 */
export default async function StorefrontBrowser({ basePath, searchParams, businessId, hero, allHeading }: {
    basePath: string;
    searchParams: StorefrontSearchParams;
    businessId?: string;
    hero?: ReactNode;
    allHeading: string;
}) {
    const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 150) : "";
    const category = parseShopCategory(searchParams.category);
    const rawPage = Number(typeof searchParams.page === "string" ? searchParams.page : "1");
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100_000) : 1;

    const reader = createPgReader();
    const data = await getStorefront(reader, { category, q, page, businessId }).finally(() => reader.$disconnect());

    // ძებნა ბმულებში რჩება; გვერდი კატეგორიის შეცვლისას თავიდან იწყება.
    function href(next: { category?: string; page?: number }) {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (next.category) params.set("category", next.category);
        if (next.page && next.page > 1) params.set("page", String(next.page));
        return params.size ? `${basePath}?${params}` : basePath;
    }

    const groupKey = category.split("/")[0];
    const group = SHOP_CATEGORIES.find(item => item.key === groupKey);
    const sub = group?.children.find(child => child.key === category);
    const heading = sub ? `${group?.label} → ${sub.label}` : group?.label ?? (q ? "ძებნის შედეგები" : allHeading);

    // ერთი ასლი კატეგორიების ზოლისთვის; მეორე ასლი მხოლოდ უწყვეტი მოძრაობისთვისაა (ეკრანის მკითხველი და Tab მას არ ხედავს).
    const chipCopy = (copy: number) => <ul key={copy} aria-hidden={copy === 1 || undefined}
        className="flex min-w-[100vw] shrink-0 items-center gap-2 pr-2">
        <li><Link href={href({})} tabIndex={copy ? -1 : undefined} aria-current={!copy && !category ? "page" : undefined} className={chip(!category)}>ყველა</Link></li>
        {SHOP_CATEGORIES.map(item => {
            const count = data.counts[item.key] ?? 0;
            const active = groupKey === item.key;
            return <li key={item.key}>
                <Link href={href({ category: item.key })} tabIndex={copy ? -1 : undefined} aria-current={!copy && active && !sub ? "page" : undefined}
                    className={`${chip(active)} ${count || active ? "" : "opacity-50"}`}>
                    {item.label}<span className={active ? "opacity-70" : "text-text-secondary"}>{count}</span>
                </Link>
            </li>;
        })}
    </ul>;

    return <div>
        {/* მაღაზიის გვერდს თავისი სათაური აქვს კატეგორიების ზემოთ; მთავარ გვერდზე სათაური არ არის. */}
        {hero && <div className="mx-auto max-w-7xl px-4 sm:px-6">{hero}</div>}

        {/* კატეგორიები: მთელი ეკრანის სიგანის ზოლი, ნელა და დაუსრულებლად მოძრაობს მარცხნივ (როგორც ლაიმისფერი ზოლი
            ტელეფონზე); მაუსის მიტანისას / თითით შეხებისას ჩერდება. ღილაკები ერთ ხაზზეა, რამხელაც სახელს სჭირდება. */}
        <nav aria-label="კატეგორიები" className={`shop-chip-marquee overflow-hidden ${hero ? "" : "pt-3"}`}>
            <div className="shop-chip-marquee-track flex w-max py-1">
                {[0, 1].map(chipCopy)}
            </div>
        </nav>

        <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
            {group && <ul className="mt-3 flex flex-wrap gap-2" aria-label={`${group.label}: ქვეკატეგორიები`}>
                {group.children.map(child => {
                    const count = data.counts[child.key] ?? 0;
                    const active = category === child.key;
                    return <li key={child.key}>
                        <Link href={href({ category: active ? group.key : child.key })} aria-current={active ? "page" : undefined}
                            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm transition ${active ? "bg-accent/15 font-semibold text-accent" : "bg-surface text-text-primary hover:bg-accent/10"} ${count || active ? "" : "opacity-50"}`}>
                            {child.label}<span className="text-text-secondary">{count}</span>
                        </Link>
                    </li>;
                })}
            </ul>}

            <section aria-labelledby="shop-products" className="mt-6">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="shop-products" className="text-xl font-semibold">{heading}</h2>
                    <p className="text-sm text-text-secondary">{data.total} პროდუქტი{q ? ` · „${q}“` : ""}</p>
                </div>
                {data.items.length
                    ? <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                        {data.items.map(product => <StorefrontCard key={product.id} product={product} />)}
                    </div>
                    : <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
                        <p className="font-medium">პროდუქტი ვერ მოიძებნა.</p>
                        <p className="mt-1 text-sm text-text-secondary">სცადეთ სხვა კატეგორია ან სიტყვა.</p>
                        {(q || category) && <Link href={basePath} className="mt-4 inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-medium hover:border-accent">ყველა პროდუქტის ნახვა</Link>}
                    </div>}
                {data.totalPages > 1 && <nav aria-label="გვერდები" className="mt-8 flex items-center justify-center gap-3">
                    {data.currentPage > 1 ? <Link href={href({ category, page: data.currentPage - 1 })} aria-label="წინა გვერდი" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent"><Icon icon="solar:alt-arrow-left-linear" className="h-5 w-5" /></Link> : <span className="h-10 w-10" />}
                    <span className="text-sm text-text-secondary">{data.currentPage} / {data.totalPages}</span>
                    {data.currentPage < data.totalPages ? <Link href={href({ category, page: data.currentPage + 1 })} aria-label="შემდეგი გვერდი" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent"><Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5" /></Link> : <span className="h-10 w-10" />}
                </nav>}
            </section>
        </main>
    </div>;
}
