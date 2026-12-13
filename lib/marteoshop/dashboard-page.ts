import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { requirePageAccess } from "@/lib/business/access";
import { canSeeMarteoShop } from "@/lib/marteoshop/access";

// marteoShop-ის დაშბორდის ქვეგვერდების საერთო კარი: სხვა ანგარიშისთვის გვერდი არ არსებობს (404),
// სათაურიც მხოლოდ საცდელ ანგარიშს უჩანს. ჯერ მხოლოდ მფლობელი, მარაგის ფუნქციით (Start-ის გარდა).
export async function marteoShopPageMetadata(title: string): Promise<Metadata> {
    return canSeeMarteoShop((await getPgDashboardContext())?.user.email) ? { title: `${title} · marteoShop - MARTEO` } : {};
}

export async function requireMarteoShopPage() {
    const context = await getPgDashboardContext();
    if (!canSeeMarteoShop(context?.user.email)) notFound();
    await requirePageAccess("OWNER", "view", { feature: "stock" });
    if (!context?.membership) notFound();
    return context.membership;
}
