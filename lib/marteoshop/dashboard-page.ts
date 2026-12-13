import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { canSeeMarteoShop } from "@/lib/marteoshop/access";

// marteoShop-ის დაშბორდის ქვეგვერდების საერთო კარი: სხვა ანგარიშისთვის გვერდი არ არსებობს (404),
// სათაურიც მხოლოდ საცდელ ანგარიშს უჩანს. ჯერ მხოლოდ მფლობელი, მარაგის ფუნქციით (Start-ის გარდა).
export async function marteoShopPageMetadata(title: string): Promise<Metadata> {
    return canSeeMarteoShop((await getPgDashboardContext())?.user.email) ? { title: `${title} · marteoShop - MARTEO` } : {};
}

// ჯერ ეს (404 სხვებისთვის), მერე გვერდშივე `await requirePageAccess(MARTEOSHOP_ACCESS...)` — გამოძახება გვერდის ფაილში
// უნდა ჩანდეს, რადგან build-ის შემოწმება (scripts/check-business-access.mjs) მას თითოეულ გვერდში ეძებს.
export async function requireMarteoShopViewer() {
    const context = await getPgDashboardContext();
    if (!canSeeMarteoShop(context?.user.email)) notFound();
    return context;
}

// ჯერ მხოლოდ მფლობელი, მარაგის ფუნქციით (Start-ის გარდა ყველა გეგმა).
export const MARTEOSHOP_ACCESS = ["OWNER", "view", { feature: "stock" }] as const;

export function marteoShopMembership(context: Awaited<ReturnType<typeof requireMarteoShopViewer>>) {
    if (!context?.membership) notFound();
    return context.membership;
}
