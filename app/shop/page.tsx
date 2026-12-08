import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";

export const dynamic = "force-dynamic";
export const metadata = { title: "marteoShop", robots: { index: false, follow: false } };

export default async function MarteoShopLandingPage() {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();

    return <main className="flex min-h-dvh items-center justify-center bg-background p-6">
        <h1 className="text-3xl font-semibold text-text-primary">marteoShop</h1>
    </main>;
}
