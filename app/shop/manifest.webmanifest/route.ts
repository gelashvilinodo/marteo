import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin/authorization";

/**
 * marteoShop-ის საკუთარი ვებაპლიკაცია: ტელეფონის მთავარ ეკრანზე ცალკე ემატება (საკუთარი სახელით, ხატულით და /shop-ით),
 * მართეოს აპლიკაციისგან (app/manifest.ts, /dashboard) დამოუკიდებლად — განსხვავებული id და scope.
 * ჯერ მხოლოდ ადმინს: ბმული layout-შია crossOrigin="use-credentials"-ით, რომ ბრაუზერმა ქუქი გამოაყოლოს.
 */
export async function GET() {
    if (!await getAdminUser()) {
        return NextResponse.json({ error: "ვერ მოიძებნა." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
    return NextResponse.json({
        id: "/shop",
        name: "marteoShop",
        short_name: "marteoShop",
        description: "ქართული ბიზნესების პროდუქტები ერთ სივრცეში",
        lang: "ka",
        start_url: "/shop",
        scope: "/shop",
        display: "standalone",
        background_color: "#0f1c2e",
        theme_color: "#0f1c2e",
        icons: [
            { src: "/icons/marteoshop-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icons/marteoshop-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
            { src: "/icons/marteoshop-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    }, { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "private, no-store" } });
}
