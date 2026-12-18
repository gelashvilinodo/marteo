import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopBuyData, parseDirectBuy } from "@/lib/marteoshop/buy";
import { getLastShopBuyer } from "@/lib/marteoshop/purchase";
import ShopBuyView from "@/components/shop/ShopBuyView";
import ShopEmptyState from "@/components/shop/ShopEmptyState";

export const dynamic = "force-dynamic";

/**
 * ყიდვის გვერდი. /shop/buy — კალათის ყველა საყიდელი პროდუქტი; /shop/buy?v=<ვარიანტი>&q=<რაოდენობა> — მხოლოდ ერთი
 * (ქარდიდან / პროდუქტის გვერდიდან), კალათას არ ეხება.
 */
export default async function MarteoShopBuyPage({ searchParams }: { searchParams: Promise<{ v?: string | string[]; q?: string | string[] }> }) {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();
    const title = <h1 className="mb-6 text-2xl font-bold sm:text-3xl">ყიდვა</h1>;
    if (!customer) return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        {title}
        <ShopEmptyState icon="solar:bag-check-bold" title="შედით ანგარიშზე" text="საყიდლად შედით ანგარიშზე." login="buy" />
    </main>;

    const direct = parseDirectBuy(await searchParams);
    const reader = createPgReader();
    const [{ lines, shops }, last] = await Promise.all([getShopBuyData(reader, customer.id, direct), getLastShopBuyer(reader, customer.id)])
        .finally(() => reader.$disconnect());

    if (!lines.length) return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        {title}
        <ShopEmptyState icon="solar:bag-cross-bold" title="საყიდელი არაფერია"
            text={direct ? "ეს პროდუქტი აღარ არის მარაგში ან დამალულია." : "კალათა ცარიელია ან მისი პროდუქტები ამოიწურა."} />
    </main>;

    // ველები ბოლო ყიდვიდან (დამახსოვრებული მისამართი); პირველ ყიდვაზე სახელი ანგარიშის სახელიდან:
    // პირველი სიტყვა — სახელი, დანარჩენი — გვარი. მყიდველს ყველაფრის შეცვლა შეუძლია. კომენტარი არ მახსოვრდება.
    const [firstName = "", ...rest] = (customer.name ?? "").trim().split(/\s+/);
    const initialBuyer = last
        ? { firstName: last.firstName, lastName: last.lastName, phone: last.phone, address: last.address, comment: "" }
        : { firstName, lastName: rest.join(" "), phone: "", address: "", comment: "" };
    return <ShopBuyView lines={lines} shops={shops} direct={direct !== null} initialBuyer={initialBuyer} initialZone={last?.zone ?? null} />;
}
