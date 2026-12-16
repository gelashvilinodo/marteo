import { NextResponse } from "next/server";
import { createPgReader } from "@/lib/database/pg-reader";
import { shopPreviewHidden } from "@/lib/marteoshop/customer-auth";
import { getStorefront, parseShopCategory } from "@/lib/marteoshop/storefront";
import { getShopInterests } from "@/lib/marteoshop/interests";

/**
 * „ყველა პროდუქტის“ გვერდის (/shop/all) შემდეგი ულუფა უსასრულო სქროლისთვის: ?page=2&category=...&q=...
 * დალაგება იგივეა, რაც გვერდის პირველ ულუფაში (forYou, იგივე ინტერესებით), ამიტომ ულუფები ერთმანეთს აგრძელებს.
 * hasMore=false — მეტი აღარაფერია.
 */
export async function GET(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;

    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page"));
    if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
        return NextResponse.json({ error: "მოთხოვნის მონაცემები არასწორია." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const category = parseShopCategory(url.searchParams.get("category"));
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 150);

    const reader = createPgReader();
    try {
        const data = await getStorefront(reader, { category, q, page, order: "forYou", interests: await getShopInterests(reader) });
        // getStorefront ბოლოს იქით ბოლო გვერდს იმეორებს — აქ ცარიელი ბრუნდება.
        const items = page > data.totalPages ? [] : data.items;
        return NextResponse.json({ items, hasMore: page < data.totalPages }, { headers: { "Cache-Control": "private, no-store" } });
    } finally {
        await reader.$disconnect();
    }
}
