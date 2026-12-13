import { requirePageAccess } from "@/lib/business/access";
import { MARTEOSHOP_ACCESS, marteoShopMembership, marteoShopPageMetadata, requireMarteoShopViewer } from "@/lib/marteoshop/dashboard-page";
import { createPrismaClient } from "@/lib/prisma";
import { shopSalesFromRow } from "@/lib/marteoshop/sales";
import ShopSettingsSections from "@/components/dashboard/marteoshop/ShopSettingsSections";
import ShopSalesForm from "@/components/dashboard/marteoshop/ShopSalesForm";

export const generateMetadata = () => marteoShopPageMetadata("გაყიდვის მონაცემები");

export default async function MarteoShopSalesPage() {
    const context = await requireMarteoShopViewer();
    await requirePageAccess(...MARTEOSHOP_ACCESS);
    const membership = marteoShopMembership(context);
    const prisma = createPrismaClient();
    const row = await prisma.business.findUnique({
        where: { id: membership.businessId },
        select: { shopLegalType: true, shopLegalName: true, shopLegalCode: true, shopLegalAddress: true, shopVatPayer: true, shopIban: true, shopAccountHolder: true },
    }).finally(() => prisma.$disconnect());

    return <ShopSettingsSections title="გაყიდვის მონაცემები" text="საჭიროა, რომ მყიდველმა საიტზე იყიდოს და თანხა თქვენს ანგარიშზე ჩაირიცხოს. ყველა ველი ჯერ არასავალდებულოა.">
        <ShopSalesForm initial={shopSalesFromRow(row)} />
    </ShopSettingsSections>;
}
