import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopCartLines } from "@/lib/marteoshop/bag";
import ShopCartView from "@/components/shop/ShopCartView";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

export const dynamic = "force-dynamic";

export default async function MarteoShopCartPage() {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();

    const reader = createPgReader();
    const lines = customer ? await getShopCartLines(reader, customer.id).finally(() => reader.$disconnect()) : [];
    if (!customer) await reader.$disconnect();

    return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold sm:text-3xl">კალათა</h1>
        {!customer ? <ShopEmptyState icon="solar:cart-large-2-bold" title="შედით ანგარიშზე" text="კალათის სანახავად შედით ანგარიშზე." login="cart" />
            : <ShopCartView lines={lines} />}
    </main>;
}
