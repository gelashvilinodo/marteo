import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { canSeeMarteoShop } from "@/lib/marteoshop/access";

export const metadata = { title: "marteoShop - MARTEO" };

export default async function MarteoShopDashboardPage() {
    const user = await getCurrentUser();
    // სხვა ანგარიშისთვის გვერდი არ არსებობს.
    if (!canSeeMarteoShop(user?.email)) notFound();

    return <div className="p-4 sm:p-6">
        <h1 className="text-2xl font-semibold text-text-primary">marteoShop</h1>
    </div>;
}
