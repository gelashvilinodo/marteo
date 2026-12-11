import type { MetadataRoute } from "next";

const ORIGIN = (process.env.APP_URL ?? "https://marteo.ge").replace(/\/$/, "");

// საძიებო სისტემებს მხოლოდ საჯარო გვერდები: შესული მომხმარებლის, ადმინის, API-ის და
// პირადი ბმულების მისამართებს არ ათვალიერებენ. საჯარო გვერდების სია sitemap.ts-შია.
export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: "*",
            allow: "/",
            disallow: [
                "/dashboard", "/admin", "/admin-login", "/admin-invite", "/api/", "/business/",
                "/invite", "/o/", "/print/", "/guide/", "/experiments",
                "/reset-password", "/forgot-password",
            ],
        },
        sitemap: `${ORIGIN}/sitemap.xml`,
        host: ORIGIN,
    };
}
