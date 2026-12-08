import "server-only";
import { apiAccessDenied } from "@/lib/business/access";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";

// მართეოშოპი ჯერ მზადდება: დაშბორდში მხოლოდ ამ ანგარიშებს უჩანს.
// სია მხოლოდ სერვერზეა, ბრაუზერში მხოლოდ true/false მიდის.
const MARTEOSHOP_PREVIEW_EMAILS = ["nodogelashvili99@gmail.com"];

export function canSeeMarteoShop(email: string | null | undefined) {
    const value = email?.trim().toLowerCase();
    return Boolean(value && MARTEOSHOP_PREVIEW_EMAILS.includes(value));
}

/**
 * API-სთვის: სხვა ანგარიშს 404 (მართეოშოპი მისთვის არ არსებობს), შემდეგ კი მფლობელი
 * და მარაგის ფუნქციის მქონე გეგმა (Start-ის გარდა ყველა, საცდელის ჩათვლით).
 */
export async function marteoShopApiDenied(): Promise<Response | null> {
    const context = await getPgDashboardContext();
    if (!canSeeMarteoShop(context?.user.email)) {
        return Response.json({ success: false, message: "ვერ მოიძებნა." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
    return apiAccessDenied("OWNER", "edit", { feature: "stock" });
}
