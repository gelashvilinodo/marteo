import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { getShopProductPage } from "@/lib/marteoshop/product-page";
import ShopBreadcrumbLine, { type ShopCrumb } from "@/components/shop/ShopBreadcrumbLine";
import ShopProductView from "@/components/shop/ShopProductView";
import ShopRelatedRow from "@/components/shop/ShopRelatedRow";
import ShopViewTracker from "@/components/shop/ShopViewTracker";

export const dynamic = "force-dynamic";

export default async function MarteoShopProductPage({ params }: { params: Promise<{ id: string }> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();
    const { id } = await params;

    const reader = createPgReader();
    const product = await getShopProductPage(reader, id).finally(() => reader.$disconnect());
    if (!product) notFound();

    const [groupKey] = product.category.split("/");
    const group = SHOP_CATEGORIES.find(item => item.key === groupKey);
    const sub = group?.children.find(child => child.key === product.category);

    // გზა ლაიმისფერ ზოლშია (ShopBreadcrumbLine), როგორც მთავარ გვერდზე ინფორმაციის ზოლი.
    const crumbs: ShopCrumb[] = [
        { label: "მთავარი", href: "/shop" },
        ...(group ? [{ label: group.label, href: `/shop?category=${group.key}` }] : []),
        ...(sub ? [{ label: sub.label, href: `/shop?category=${sub.key}` }] : []),
        { label: product.name },
    ];

    return <div>
        <ShopBreadcrumbLine items={crumbs} />
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:pt-5">
            <ShopProductView product={product} categoryLabel={sub?.label ?? group?.label ?? null} />
            {/* ნანახი კატეგორია „ყველა პროდუქტის“ დალაგებისთვის (ინტერესები). */}
            <ShopViewTracker category={product.category} />

            {/* ქვედა ზოლები (მაქს. 10 პროდუქტი თითოში) მხოლოდ მაშინ იტვირთება, როცა მათამდე ჩამოსქროლავენ. */}
            <ShopRelatedRow productId={product.id} kind="shop" title="ამავე მაღაზიიდან" />
            <ShopRelatedRow productId={product.id} kind="similar" title="მსგავსი პროდუქტები" />
        </main>
    </div>;
}
