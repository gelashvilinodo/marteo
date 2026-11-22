"use client";

import { useEffect, useRef } from "react";
import { useNewYear } from "./NewYearContext";

type Flake = { x: number; y: number; r: number; v: number; s: number };

// მსუბუქი თოვლი. "page" ფიქსირებულად ფარავს ეკრანს (ჰედერისა და ფანჯრების ქვეშ),
// "sidebar" მხოლოდ მენიუს ფონზე მოდის. დაჭერას არ უშლის ხელს და „ნაკლები მოძრაობის“ რეჟიმში არ ჩანს.
export default function NewYearSnow({ variant }: { variant: "page" | "sidebar" }) {
    const { season, snowOn } = useNewYear();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const active = Boolean(season) && snowOn;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!active || !canvas) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const context = canvas.getContext("2d");
        if (!context) return;

        const density = variant === "sidebar" ? 0.00009 : 0.000035;
        const maxFlakes = variant === "sidebar" ? 45 : 60;
        const color = variant === "sidebar" ? "rgba(255,255,255,0.75)" : "rgba(140,170,220,0.45)";
        let flakes: Flake[] = [];
        let width = 0;
        let height = 0;
        let frame = 0;

        function resize() {
            const rect = canvas!.getBoundingClientRect();
            const ratio = window.devicePixelRatio || 1;
            width = rect.width;
            height = rect.height;
            canvas!.width = Math.round(width * ratio);
            canvas!.height = Math.round(height * ratio);
            context!.setTransform(ratio, 0, 0, ratio, 0, 0);
            const count = Math.min(maxFlakes, Math.round(width * height * density));
            flakes = Array.from({ length: count }, () => ({
                x: Math.random() * width,
                y: Math.random() * height,
                r: Math.random() * 1.8 + 0.8,
                v: Math.random() * 0.35 + 0.2,
                s: Math.random() * Math.PI * 2,
            }));
        }

        function draw() {
            context!.clearRect(0, 0, width, height);
            context!.fillStyle = color;
            for (const flake of flakes) {
                flake.y += flake.v;
                flake.s += 0.01;
                flake.x += Math.sin(flake.s) * 0.25;
                if (flake.y > height + 4) {
                    flake.y = -4;
                    flake.x = Math.random() * width;
                }
                context!.beginPath();
                context!.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
                context!.fill();
            }
            frame = requestAnimationFrame(draw);
        }

        // დამალულ ჩანართში ანიმაცია ჩერდება.
        function onVisibility() {
            cancelAnimationFrame(frame);
            if (document.visibilityState === "visible") frame = requestAnimationFrame(draw);
        }

        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        resize();
        frame = requestAnimationFrame(draw);
        document.addEventListener("visibilitychange", onVisibility);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [active, variant]);

    if (!active) return null;

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={
                variant === "sidebar"
                    ? "pointer-events-none absolute inset-0 z-0 h-full w-full"
                    : "pointer-events-none fixed inset-0 z-30 h-dvh w-screen"
            }
        />
    );
}
