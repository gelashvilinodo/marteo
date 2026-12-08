import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopBag } from "@/lib/marteoshop/bag";
import { getStorefront } from "@/lib/marteoshop/storefront";
import StorefrontCard from "@/components/shop/StorefrontCard";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

export const dynamic = "force-dynamic";

export default async function MarteoShopFavoritesPage() {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();

    const reader = createPgReader();
    const items = customer ? await (async () => {
        const { favorites } = await getShopBag(reader, customer.id);
        if (!favorites.length) return [];
        const { items } = await getStorefront(reader, { category: "", q: "", page: 1, productIds: favorites });
        // ბოლოს შენახული — პირველი. დამალული ან ამოწურული პროდუქტი აქ არ ჩანს (ისევე, როგორც ლენდინგზე).
        const order = new Map(favorites.map((id, index) => [id, index]));
        return items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    })().finally(() => reader.$disconnect()) : [];

    return <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-2xl font-bold sm:text-3xl">შენახულები</h1>
            {items.length > 0 && <p className="text-sm text-text-secondary">{items.length} პროდუქტი</p>}
        </div>
        {!customer ? <ShopEmptyState icon="solar:heart-bold" title="შედით ანგარიშზე" text="შენახული პროდუქტების სანახავად შედით ანგარიშზე." login="favorite" />
            : items.length ? <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {items.map(product => <StorefrontCard key={product.id} product={product} />)}
            </div>
            : <ShopEmptyState icon="solar:heart-bold" title="შენახულები ცარიელია" text="პროდუქტის ქარდზე გულს დააჭირეთ და აქ გამოჩნდება." />}
    </main>;
}
