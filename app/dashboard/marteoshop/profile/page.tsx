import { requirePageAccess } from "@/lib/business/access";
import { MARTEOSHOP_ACCESS, marteoShopMembership, marteoShopPageMetadata, requireMarteoShopViewer } from "@/lib/marteoshop/dashboard-page";
import { createPrismaClient } from "@/lib/prisma";
import { ensureShopSlug, shopPageUrl } from "@/lib/marteoshop/shop-slug";
import { SHOP_PROFILE_FIELDS, type ShopProfile } from "@/lib/marteoshop/profile";
import { shopDeliveryFromData } from "@/lib/marteoshop/delivery";
import ShopSettingsSections from "@/components/dashboard/marteoshop/ShopSettingsSections";
import ShopLinkCard from "@/components/dashboard/marteoshop/ShopLinkCard";
import ShopCoverCard from "@/components/dashboard/marteoshop/ShopCoverCard";
import ShopProfileForm from "@/components/dashboard/marteoshop/ShopProfileForm";

export const generateMetadata = () => marteoShopPageMetadata("მაღაზიის პროფილი");

export default async function MarteoShopProfilePage() {
    const context = await requireMarteoShopViewer();
    await requirePageAccess(...MARTEOSHOP_ACCESS);
    const membership = marteoShopMembership(context);
    const prisma = createPrismaClient();
    const [slug, business] = await Promise.all([
        ensureShopSlug(prisma, membership.businessId),
        prisma.business.findUnique({
            where: { id: membership.businessId },
            select: { shopCoverUrl: true, shopFreeDeliveryFrom: true, shopDeliveryRates: { select: { zone: true, price: true } }, ...Object.fromEntries(SHOP_PROFILE_FIELDS.map(field => [field, true])) as Record<(typeof SHOP_PROFILE_FIELDS)[number], true> },
        }),
    ]).finally(() => prisma.$disconnect());
    const profile = Object.fromEntries(SHOP_PROFILE_FIELDS.map(field => [field, business?.[field] ?? ""])) as ShopProfile;
    const delivery = shopDeliveryFromData(business?.shopDeliveryRates ?? [], business?.shopFreeDeliveryFrom ?? null);

    return <ShopSettingsSections title="მაღაზიის პროფილი" text="ის, რასაც მყიდველი თქვენი მაღაზიის გვერდზე დაინახავს. ყველა ველი არასავალდებულოა.">
        {slug && <ShopLinkCard url={shopPageUrl(slug)} />}
        <ShopCoverCard coverUrl={business?.shopCoverUrl ?? null} name={membership.business.name} logoUrl={membership.business.logoUrl} />
        <ShopProfileForm initial={profile} initialDelivery={delivery} />
    </ShopSettingsSections>;
}
