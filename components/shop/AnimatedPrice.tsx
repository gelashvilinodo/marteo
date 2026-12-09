"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 350;
// en-US: სერვერი (Node) და ბრაუზერი ka-GE-ს სხვადასხვაგვარად აჯგუფებს ("4200" / "4,200") და hydration ტყდება.
const money = (value: number) => `${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;

/**
 * marteoShop-ის ფასი, რომელიც შეცვლისას (რაოდენობა, ზომა, კალათის ჯამი) ძველიდან ახალ მნიშვნელობამდე „გადაითვლება“
 * (~0.35 წმ) და ოდნავ „ხტება“. პირველ ჩვენებაზე არ მოძრაობს; reduced-motion-ზე უბრალოდ იცვლება.
 * origin — რომელი მხრიდან იზრდება „ხტომისას“ (მარჯვნივ გასწორებულ ფასს — right).
 */
export default function AnimatedPrice({ value, className, origin = "left" }: { value: number; className?: string; origin?: "left" | "right" }) {
    const [shown, setShown] = useState(value);
    const [bump, setBump] = useState(0);
    const shownRef = useRef(value);

    useEffect(() => {
        const from = shownRef.current;
        if (from === value) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            shownRef.current = value;
            setShown(value);
            return;
        }
        setBump(count => count + 1);
        const start = performance.now();
        let frame = requestAnimationFrame(function step(now) {
            const t = Math.min(1, (now - start) / DURATION_MS);
            const eased = 1 - (1 - t) ** 3;
            const current = t >= 1 ? value : from + (value - from) * eased;
            shownRef.current = current;
            setShown(current);
            if (t < 1) frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, [value]);

    // შუალედური რიცხვები მთელამდე მრგვალდება, რომ თეთრები არ „ციმციმებდეს“; ბოლოს ზუსტი ფასი ჩანს.
    return <span className={className}>
        <span key={bump} className={`inline-block tabular-nums ${bump ? "shop-price-bump" : ""} ${origin === "right" ? "origin-right" : "origin-left"}`}>
            {money(shown === value ? value : Math.round(shown))}
        </span>
    </span>;
}
