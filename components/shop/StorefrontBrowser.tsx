import Link from "next/link";
import { Icon } from "@iconify/react";
import { createPgReader } from "@/lib/database/pg-reader";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { getStorefront, parseShopCategory } from "@/lib/marteoshop/storefront";
import { parseShopView } from "@/lib/marteoshop/nav";
import StorefrontCard from "@/components/shop/StorefrontCard";
import ShopCategoryChips from "@/components/shop/ShopCategoryChips";

export type StorefrontSearchParams = Record<string, string | string[] | undefined>;

/**
 * კატეგორიები, ძებნა და პროდუქტების ბადე. იყენებს მთავარი ლენდინგი (/shop) და ერთი მაღაზიის გვერდი (/shop/<slug>),
 * რომელიც businessId-ს გადასცემს და მხოლოდ თავის პროდუქტებს აჩვენებს.
 */
export default async function StorefrontBrowser({ basePath, searchParams, businessId, allHeading, chips = true }: {
    basePath: string;
    searchParams: StorefrontSearchParams;
    businessId?: string;
    allHeading: string;
    // მაღაზიის გვერდზე კატეგორიების ზოლი layout-შია (ShopShell), აქ აღარ იხატება.
    chips?: boolean;
}) {
    const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 150) : "";
    const category = parseShopCategory(searchParams.category);
    const rawPage = Number(typeof searchParams.page === "string" ? searchParams.page : "1");
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100_000) : 1;

    // ფასდაკლებების გვერდი (მხოლოდ მთავარ გვერდზე): კატეგორიები და გვერდები მხოლოდ ფასდაკლებულ პროდუქტებს ფილტრავს.
    const view = businessId ? "" : parseShopView(searchParams.view);
    const sale = view === "sale";

    const reader = createPgReader();
    const data = await getStorefront(reader, { category, q, page, businessId, sale }).finally(() => reader.$disconnect());

    // ძებნა ბმულებში რჩება; გვერდი კატეგორიის შეცვლისას თავიდან იწყება.
    function href(next: { category?: string; page?: number }) {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (view) params.set("view", view);
        if (next.category) params.set("category", next.category);
        if (next.page && next.page > 1) params.set("page", String(next.page));
        return params.size ? `${basePath}?${params}` : basePath;
    }

    const groupKey = category.split("/")[0];
    const group = SHOP_CATEGORIES.find(item => item.key === groupKey);
    const sub = group?.children.find(child => child.key === category);
    const subs = (group?.children ?? [])
        .map(child => ({ key: child.key, label: child.label, count: data.counts[child.key] ?? 0 }))
        .filter(child => child.count > 0 || child.key === category);
    const heading = sub ? `${group?.label} → ${sub.label}` : group?.label ?? (q ? "ძებნის შედეგები" : sale ? "ფასდაკლებები" : allHeading);

    return <div>
        {/* კატეგორიები: მთელი ეკრანის სიგანის ზოლი, ნელა და დაუსრულებლად მოძრაობს მარცხნივ; მაუსის მიტანისას / თითით შეხებისას ჩერდება. */}
        {chips && <ShopCategoryChips basePath={basePath} groups={SHOP_CATEGORIES.map(item => ({ key: item.key, label: item.label, count: data.counts[item.key] ?? 0 }))} />}

        <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
            {/* ქვეკატეგორიები: მხოლოდ ის, რომელშიც პროდუქტია (ან ახლა არჩეული), ერთ ხაზზე, ჩანართებივით —
                არჩეულს ლაიმისფერი ხაზი უსვამს. ერთი ქვეკატეგორია თუ რჩება, ზოლი არ ჩანს (არაფერია ასარჩევი). */}
            {subs.length > 1 && <nav aria-label={`${group?.label}: ქვეკატეგორიები`} className="shop-row-scroll -mx-4 mt-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <ul className="flex w-max items-center gap-6 border-b border-border">
                    {[{ key: groupKey, label: "ყველა", count: data.counts[groupKey] ?? 0 }, ...subs].map(item => {
                        const active = item.key === groupKey ? !sub : category === item.key;
                        return <li key={item.key}>
                            <Link href={href({ category: item.key })} aria-current={active ? "page" : undefined}
                                className={`-mb-px inline-flex h-11 items-center gap-1.5 whitespace-nowrap border-b-[3px] text-sm transition ${active ? "border-[var(--shop-logo,var(--color-accent))] font-semibold text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"}`}>
                                {item.label}<span className="text-xs opacity-60">{item.count}</span>
                            </Link>
                        </li>;
                    })}
                </ul>
            </nav>}

            <section aria-labelledby="shop-products" className="mt-6">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="shop-products" className="text-xl font-semibold">{heading}</h2>
                    <p className="text-sm text-text-secondary">{data.total} პროდუქტი{q ? ` · „${q}“` : ""}</p>
                </div>
                {data.items.length
                    ? <div className="-mx-4 grid grid-cols-2 gap-1.5 sm:mx-0 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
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
