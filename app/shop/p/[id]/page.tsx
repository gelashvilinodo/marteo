import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { getShopProductPage } from "@/lib/marteoshop/product-page";
import { getStorefront } from "@/lib/marteoshop/storefront";
import ShopHeader from "@/components/shop/ShopHeader";
import ShopProductView from "@/components/shop/ShopProductView";
import StorefrontCard from "@/components/shop/StorefrontCard";

export const dynamic = "force-dynamic";

export default async function MarteoShopProductPage({ params }: { params: Promise<{ id: string }> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();
    const { id } = await params;

    const reader = createPgReader();
    const [product, sameShop] = await (async () => {
        const found = await getShopProductPage(reader, id);
        if (!found) return [null, null] as const;
        return [found, await getStorefront(reader, { category: "", q: "", page: 1, businessId: found.businessId })] as const;
    })().finally(() => reader.$disconnect());
    if (!product) notFound();

    const [groupKey] = product.category.split("/");
    const group = SHOP_CATEGORIES.find(item => item.key === groupKey);
    const sub = group?.children.find(child => child.key === product.category);
    const related = (sameShop?.items ?? []).filter(item => item.id !== product.id).slice(0, 4);
    const sizes = [...new Set(product.colors.flatMap(color => color.sizes.map(size => size.size).filter(Boolean)))];

    return <div className="min-h-dvh bg-background text-text-primary">
        <ShopHeader />
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6">
            <nav aria-label="გზა" className="flex flex-wrap gap-1.5 text-sm text-text-secondary">
                <Link href="/shop" className="hover:text-accent">მთავარი</Link>
                {group && <><span aria-hidden="true">/</span><Link href={`/shop?category=${group.key}`} className="hover:text-accent">{group.label}</Link></>}
                {sub && <><span aria-hidden="true">/</span><Link href={`/shop?category=${sub.key}`} className="hover:text-accent">{sub.label}</Link></>}
                <span aria-hidden="true">/</span><span aria-current="page" className="min-w-0 truncate text-text-primary">{product.name}</span>
            </nav>

            <ShopProductView product={product} />

            <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <section aria-labelledby="shop-description" className="min-w-0 rounded-2xl border border-border bg-surface p-6">
                    <h2 id="shop-description" className="mb-3 text-lg font-semibold">აღწერა</h2>
                    <p className="whitespace-pre-line break-words text-text-secondary">{product.description}</p>
                </section>
                <section aria-labelledby="shop-details" className="min-w-0 rounded-2xl border border-border bg-surface p-6">
                    <h2 id="shop-details" className="mb-3 text-lg font-semibold">დეტალები</h2>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <dt className="text-text-secondary">ბრენდი</dt><dd className="break-words">{product.brand ?? "ბრენდის გარეშე"}</dd>
                        {sub && <><dt className="text-text-secondary">კატეგორია</dt><dd>{sub.label}</dd></>}
                        <dt className="text-text-secondary">ფერები</dt><dd className="break-words">{product.colors.map(color => color.name).join(", ")}</dd>
                        {sizes.length > 0 && <><dt className="text-text-secondary">ზომები</dt><dd className="break-words">{sizes.join(", ")}</dd></>}
                        <dt className="text-text-secondary">მაღაზია</dt><dd className="break-words">{product.businessName}</dd>
                    </dl>
                </section>
            </div>

            {related.length > 0 && <section aria-labelledby="shop-related" className="mt-12">
                <h2 id="shop-related" className="mb-4 text-xl font-semibold">ამავე მაღაზიიდან</h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                    {related.map(item => <StorefrontCard key={item.id} product={item} />)}
                </div>
            </section>}
        </main>
    </div>;
}
