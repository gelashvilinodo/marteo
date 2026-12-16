import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopCartLines, getShopCartShops } from "@/lib/marteoshop/bag";
import ShopCartView from "@/components/shop/ShopCartView";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

export const dynamic = "force-dynamic";

export default async function MarteoShopCartPage() {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();

    const reader = createPgReader();
    // ხაზები და მათი მაღაზიები (ლოგო, სახელი, მიწოდება) — კალათა მაღაზიებად იყოფა.
    const { lines, shops } = await (async () => {
        if (!customer) return { lines: [], shops: [] };
        const lines = await getShopCartLines(reader, customer.id);
        return { lines, shops: await getShopCartShops(reader, [...new Set(lines.map(line => line.businessId))]) };
    })().finally(() => reader.$disconnect());

    if (customer) return <ShopCartView lines={lines} shops={shops} />;
    return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold sm:text-3xl">კალათა</h1>
        <ShopEmptyState icon="solar:cart-large-2-bold" title="შედით ანგარიშზე" text="კალათის სანახავად შედით ანგარიშზე." login="cart" />
    </main>;
}
