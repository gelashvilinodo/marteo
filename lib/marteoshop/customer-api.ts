import "server-only";
import { NextResponse } from "next/server";
import { getShopCustomer, shopPreviewHidden, type ShopCustomer } from "@/lib/marteoshop/customer-auth";

/** მყიდველის API (შენახულები, კალათა): მაღაზია ადმინისთვის ჩანს + მყიდველი შესულია. სხვა შემთხვევაში მზა პასუხი. */
export async function shopCustomerForApi(): Promise<{ customer: ShopCustomer; denied: null } | { customer: null; denied: Response }> {
    const hidden = await shopPreviewHidden();
    if (hidden) return { customer: null, denied: hidden };
    const customer = await getShopCustomer();
    if (!customer) return { customer: null, denied: NextResponse.json({ error: "შედით ანგარიშზე.", login: true }, { status: 401, headers: { "Cache-Control": "no-store" } }) };
    return { customer, denied: null };
}
