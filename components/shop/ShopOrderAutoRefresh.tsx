"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** სანამ მაღაზია შეკვეთას დაადასტურებს, გვერდი ყოველ 20 წამში თავიდან კითხულობს სტატუსს (მხოლოდ ღია ჩანართში). */
export default function ShopOrderAutoRefresh() {
    const router = useRouter();
    useEffect(() => {
        const timer = window.setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 20_000);
        return () => window.clearInterval(timer);
    }, [router]);
    return null;
}
