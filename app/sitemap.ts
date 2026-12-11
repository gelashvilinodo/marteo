import type { MetadataRoute } from "next";

const ORIGIN = (process.env.APP_URL ?? "https://marteo.ge").replace(/\/$/, "");

// Google-ისთვის: მართეოს საჯარო გვერდები. დაშბორდი და ადმინი აქ არ არის (robots.ts კრძალავს).
// ახალი საჯარო გვერდის დამატებისას აქაც ჩაამატეთ.
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/features", priority: 0.9, changeFrequency: "monthly" },
    { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" },
    { path: "/partners", priority: 0.5, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
    { path: "/register", priority: 0.8, changeFrequency: "yearly" },
    { path: "/security", priority: 0.4, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/cookies", priority: 0.2, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
    return PAGES.map(page => ({ url: `${ORIGIN}${page.path}`, changeFrequency: page.changeFrequency, priority: page.priority }));
}
