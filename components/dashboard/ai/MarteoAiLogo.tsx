"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";

// Animated version of /images/marteoAI1.svg (use the plain file where no motion is wanted).
//  - On mount it plays an intro, picked at random: "wink" (face pops in, right
//    eye winks, star flashes) or "star" (star flies in, eyes follow it, then the
//    green dot draws the smile).
//  - `cue` plays a one-off move whenever its id changes: "reply" (wink),
//    "glance" (looks at the star and blinks) or "cheer" (happy jump).
//  - `thinking` loops a pondering move until it turns false.
//  - `followPointer` makes the eyes follow the mouse (only on devices with a mouse).
// Users who prefer reduced motion get the still logo.

export type MarteoAiLogoIntro = "wink" | "star";
export type MarteoAiLogoCueKind = "reply" | "glance" | "cheer";
export type MarteoAiLogoCue = { id: number; kind: MarteoAiLogoCueKind };
type Move = MarteoAiLogoIntro | MarteoAiLogoCueKind | "thinking";

const INTROS: MarteoAiLogoIntro[] = ["wink", "star"];

const STAR = "M393.569 167.137C392.459 138.298 365.284 111.123 337 110.569C365.284 111.123 393.569 83.9481 393.569 54.0001C393.569 83.9481 420.189 110.569 450.137 110.569C420.189 110.569 392.459 138.298 393.569 167.137Z";
const SMILE = "M349 352C354 338 336.5 328 329.5 332.5L321 338.75L312.5 345C305.7 350.2 296.667 355.833 293 358C283 364 268.833 368.667 263 370C255 371.829 239.5 373 232.5 373C216.1 373.4 208 371.833 206 371C196.8 369 187.833 363.5 184.5 361C174.9 354.6 166.167 346.667 163 343.5C156.6 336.7 152 331.333 150.5 329.5C144.1 325.1 136.5 327.667 133.5 329.5C124.3 335.1 126 344.5 128 348.5C130 352.5 139.167 362.833 143.5 367.5C150.3 375.1 161.833 383 166 385.5C172.5 389.4 187.5 395.333 190.5 396.5C203.3 401.7 225.167 402.333 234.5 402C258.9 400.8 273.667 396.667 278 395C298.8 387 313 379.333 317.5 376.5C330.7 368.1 338.667 362.5 341 360.5C347.4 354.9 348.5 353 349 352Z";
// Centre line of the smile, from its left tip to the green dot's resting spot.
const SMILE_LINE = "M140 340 C175 378 205 388 236 387 C272 386 302 372 322 356 C335 346 346 337 354 327.5";
const DOT = { x: 354, y: 327.5 };

const POP = "cubic-bezier(.34,1.56,.64,1)";
// How far the eyes may move when following the pointer, in logo units (logo is 500 wide).
const FOLLOW_X = 26;
const FOLLOW_Y = 20;

type Parts = {
    face: SVGGElement;
    star: SVGPathElement;
    follow: SVGGElement;
    eyes: SVGGElement;
    leftEye: SVGRectElement;
    rightEye: SVGRectElement;
    smile: SVGGElement;
    line: SVGPathElement;
    dot: SVGCircleElement;
};

function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeInOut(t: number) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Starts a move; returns a function that stops it and restores the still logo.
function play(move: Move, p: Parts): () => void {
    const running: Animation[] = [];
    const animate = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
        running.push(el.animate(frames, { fill: "both", ...options }));
    };
    const blink = (delay: number, eyes = [p.leftEye, p.rightEye]) => {
        for (const eye of eyes) animate(eye, [{ transform: "scaleY(1)" }, { transform: "scaleY(.1)" }, { transform: "scaleY(1)" }], { duration: 240, delay });
    };
    const wink = (delay: number) => {
        animate(p.rightEye, [
            { transform: "scaleY(1)" },
            { transform: "scaleY(.08)", offset: 0.35 },
            { transform: "scaleY(.08)", offset: 0.65 },
            { transform: "scaleY(1)" },
        ], { duration: 500, delay });
        animate(p.smile, [
            { transform: "rotate(0)" },
            { transform: "rotate(-5deg) scale(1.05)", offset: 0.4 },
            { transform: "rotate(-5deg) scale(1.05)", offset: 0.7 },
            { transform: "rotate(0)" },
        ], { duration: 600, delay: delay - 20 });
        animate(p.star, [
            { transform: "scale(1)", filter: "drop-shadow(0 0 0 #5A8DEE)" },
            { transform: "scale(1.45) rotate(20deg)", filter: "drop-shadow(0 0 30px #5A8DEE)", offset: 0.4 },
            { transform: "scale(1)", filter: "drop-shadow(0 0 0 #5A8DEE)" },
        ], { duration: 650, delay: delay + 50 });
    };
    let frame = 0;

    switch (move) {
        case "wink":
            animate(p.face, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }], { duration: 500, easing: POP });
            wink(800);
            break;

        case "reply":
            wink(0);
            break;

        case "glance":
            animate(p.eyes, [
                { transform: "translate(0, 0)" },
                { transform: "translate(30px, -22px)", offset: 0.3 },
                { transform: "translate(30px, -22px)", offset: 0.7 },
                { transform: "translate(0, 0)" },
            ], { duration: 1200, easing: "ease-in-out" });
            animate(p.star, [{ transform: "scale(1) rotate(0)" }, { transform: "scale(1.3) rotate(45deg)" }, { transform: "scale(1) rotate(0)" }], { duration: 600, delay: 350 });
            blink(1250);
            break;

        case "cheer":
            animate(p.face, [
                { transform: "translateY(0) scale(1)" },
                { transform: "translateY(10px) scale(1.06, .92)", offset: 0.15 },
                { transform: "translateY(-45px) scale(.96, 1.05)", offset: 0.45 },
                { transform: "translateY(0) scale(1.04, .96)", offset: 0.75 },
                { transform: "translateY(0) scale(1)" },
            ], { duration: 750, easing: "ease-in-out" });
            for (const eye of [p.leftEye, p.rightEye]) {
                animate(eye, [
                    { transform: "scaleY(1)" },
                    { transform: "scaleY(.45)", offset: 0.25 },
                    { transform: "scaleY(.45)", offset: 0.75 },
                    { transform: "scaleY(1)" },
                ], { duration: 900, delay: 150 });
            }
            animate(p.star, [
                { transform: "rotate(0) scale(1)", filter: "drop-shadow(0 0 0 #5A8DEE)" },
                { transform: "rotate(180deg) scale(1.4)", filter: "drop-shadow(0 0 30px #5A8DEE)", offset: 0.5 },
                { transform: "rotate(360deg) scale(1)", filter: "drop-shadow(0 0 0 #5A8DEE)" },
            ], { duration: 900, delay: 100, easing: "ease-out" });
            animate(p.dot, [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 400, delay: 350, easing: POP });
            break;

        case "thinking":
            // Looks up-left, then up-right, while the star pulses; loops until stopped.
            running.push(p.eyes.animate([
                { transform: "translate(0, 0)" },
                { transform: "translate(-22px, -18px)", offset: 0.25 },
                { transform: "translate(-22px, -18px)", offset: 0.4 },
                { transform: "translate(22px, -18px)", offset: 0.65 },
                { transform: "translate(22px, -18px)", offset: 0.8 },
                { transform: "translate(0, 0)" },
            ], { duration: 2400, easing: "ease-in-out", iterations: Infinity }));
            running.push(p.star.animate([
                { transform: "scale(1)", opacity: 1 },
                { transform: "scale(1.25)", opacity: 0.6 },
                { transform: "scale(1)", opacity: 1 },
            ], { duration: 1200, easing: "ease-in-out", iterations: Infinity }));
            break;

        case "star": {
            animate(p.star, [
                { opacity: 0, transform: "translate(-300px, 280px) scale(.3) rotate(-200deg)" },
                { opacity: 1, transform: "translate(0, 0) scale(1) rotate(0)" },
            ], { duration: 900, easing: "cubic-bezier(.2,.8,.3,1.2)" });
            animate(p.eyes, [
                { transform: "translate(-30px, 25px)" },
                { transform: "translate(30px, -22px)", offset: 0.55 },
                { transform: "translate(30px, -22px)", offset: 0.75 },
                { transform: "translate(0, 0)" },
            ], { duration: 1400, easing: "ease-in-out" });
            blink(1350);
            animate(p.dot, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 1200 });

            // The dot runs along the mouth line while a mask reveals the smile behind it.
            const length = p.line.getTotalLength();
            p.line.style.strokeDasharray = `${length}`;
            const draw = (progress: number) => {
                p.line.style.strokeDashoffset = `${length * (1 - progress)}`;
                const point = p.line.getPointAtLength(length * progress);
                p.dot.setAttribute("cx", `${point.x}`);
                p.dot.setAttribute("cy", `${point.y}`);
            };
            draw(0);
            const start = performance.now();
            const tick = (now: number) => {
                const t = Math.min(1, Math.max(0, (now - start - 1250) / 800));
                draw(easeInOut(t));
                if (t < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
            break;
        }
    }

    return () => {
        cancelAnimationFrame(frame);
        running.forEach((a) => a.cancel());
        p.line.style.strokeDasharray = "";
        p.line.style.strokeDashoffset = "";
        p.dot.setAttribute("cx", `${DOT.x}`);
        p.dot.setAttribute("cy", `${DOT.y}`);
    };
}

export default function MarteoAiLogo({
    className,
    intro,
    cue,
    thinking = false,
    followPointer = false,
}: {
    className?: string;
    /** Which intro to play on mount; random when left out, none when false. */
    intro?: MarteoAiLogoIntro | false;
    cue?: MarteoAiLogoCue | null;
    thinking?: boolean;
    followPointer?: boolean;
}) {
    const maskId = `marteo-ai-smile-${useId().replace(/:/g, "")}`;
    const svgRef = useRef<SVGSVGElement>(null);
    const partsRef = useRef<Parts | null>(null);
    const stopRef = useRef<(() => void) | null>(null);

    const start = (move: Move) => {
        const parts = partsRef.current;
        if (!parts || typeof parts.face.animate !== "function" || reducedMotion()) return;
        stopRef.current?.();
        stopRef.current = play(move, parts);
    };

    // Layout effect so the first frame is already the intro's start, not the finished logo.
    useLayoutEffect(() => {
        const svg = svgRef.current;
        if (!svg) return;
        const q = <T extends Element>(name: string) => svg.querySelector(`[data-part="${name}"]`) as T;
        partsRef.current = {
            face: q("face"), star: q("star"), follow: q("follow"), eyes: q("eyes"), leftEye: q("left-eye"),
            rightEye: q("right-eye"), smile: q("smile"), line: q("line"), dot: q("dot"),
        };
        if (intro !== false && !thinking) start(intro ?? INTROS[Math.floor(Math.random() * INTROS.length)]);
        return () => {
            stopRef.current?.();
            stopRef.current = null;
        };
        // Intro plays once per mount; remount with a new key to replay it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const cueId = cue?.id;
    useEffect(() => {
        if (cue && !thinking) start(cue.kind);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cueId]);

    useEffect(() => {
        if (!thinking) return;
        start("thinking");
        return () => {
            stopRef.current?.();
            stopRef.current = null;
        };
         
    }, [thinking]);

    // Eyes follow the mouse: one rect read per animation frame while it moves, nothing otherwise.
    useEffect(() => {
        const svg = svgRef.current;
        const follow = partsRef.current?.follow;
        if (!followPointer || !svg || !follow) return;
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || reducedMotion()) return;
        let frame = 0;
        let x = 0;
        let y = 0;
        const update = () => {
            frame = 0;
            const box = svg.getBoundingClientRect();
            if (box.width === 0) return;
            const dx = x - (box.left + box.width / 2);
            const dy = y - (box.top + box.height / 2);
            const distance = Math.hypot(dx, dy) || 1;
            // Full look at ~250px away; closer pointers move the eyes less.
            const reach = Math.min(1, distance / 250);
            follow.style.transform = `translate(${(dx / distance) * reach * FOLLOW_X}px, ${(dy / distance) * reach * FOLLOW_Y}px)`;
        };
        const onMove = (event: PointerEvent) => {
            x = event.clientX;
            y = event.clientY;
            if (!frame) frame = requestAnimationFrame(update);
        };
        const onLeave = () => {
            follow.style.transform = "";
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        document.documentElement.addEventListener("pointerleave", onLeave);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("pointermove", onMove);
            document.documentElement.removeEventListener("pointerleave", onLeave);
            follow.style.transform = "";
        };
    }, [followPointer]);

    return (
        <svg ref={svgRef} viewBox="0 0 500 500" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <style>{`[data-part]{transform-box:fill-box;transform-origin:center}[data-part="follow"]{transition:transform .15s ease-out}`}</style>
            <defs>
                <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="500" height="500">
                    <path data-part="line" d={SMILE_LINE} stroke="white" strokeWidth="48" strokeLinecap="round" fill="none" />
                </mask>
            </defs>
            <rect width="500" height="500" rx="132" fill="white" />
            <g data-part="face">
                <path data-part="star" d={STAR} fill="#5A8DEE" stroke="#5A8DEE" strokeLinecap="round" />
                <g data-part="follow">
                    <g data-part="eyes">
                        <rect data-part="left-eye" x="150" y="192" width="54" height="94" rx="27" fill="#0A244B" />
                        <rect data-part="right-eye" x="294" y="192" width="54" height="94" rx="27" fill="#0A244B" />
                    </g>
                </g>
                <g data-part="smile">
                    <path d={SMILE} fill="#0A244B" mask={`url(#${maskId})`} />
                </g>
                <circle data-part="dot" cx={DOT.x} cy={DOT.y} r="27" fill="#16C45B" />
            </g>
        </svg>
    );
}
