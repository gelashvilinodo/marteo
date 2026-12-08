import "server-only";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";

// მართეოშოპი ჯერ მზადდება: დაშბორდში მხოლოდ ამ ანგარიშებს უჩანს.
// სია მხოლოდ სერვერზეა, ბრაუზერში მხოლოდ true/false მიდის.
const MARTEOSHOP_PREVIEW_EMAILS = ["nodogelashvili99@gmail.com"];

export function canSeeMarteoShop(email: string | null | undefined) {
    const value = email?.trim().toLowerCase();
    return Boolean(value && MARTEOSHOP_PREVIEW_EMAILS.includes(value));
}

/**
 * API-სთვის: სხვა ანგარიშს 404 (მართეოშოპი მისთვის არ არსებობს). ამის შემდეგ ყოველი handler თავად იძახებს
 * apiAccessDenied("OWNER", "edit", { feature: "stock" })-ს — ბილდის შემოწმება (check-business-access) ამას ითხოვს.
 */
export async function marteoShopHidden(): Promise<Response | null> {
    const context = await getPgDashboardContext();
    if (canSeeMarteoShop(context?.user.email)) return null;
    return Response.json({ success: false, message: "ვერ მოიძებნა." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
}
