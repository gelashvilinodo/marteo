import type { ReactNode } from "react";

/**
 * ფუტერის ქვედა ზოლი: ონლაინ ხშირად ნაყიდი პროდუქტები, ლაიმისფერი კონტურებით, უწესრიგოდ მიმოფანტული.
 * სულ კოდითაა დახატული (SVG), ამიტომ ნებისმიერ ეკრანზე მკვეთრია; ხაზის სისქე ზომაზე არ იცვლება (non-scaling-stroke).
 * „შემთხვევითობა“ ფიქსირებულ seed-ზეა — სერვერზე და ბრაუზერში ერთი და იგივე სურათი იხატება.
 */

// თითო ნახატი 64×64 ყუთშია, ცენტრი (32, 32).
const ITEMS: ReactNode[] = [
    // მაისური
    <path key="t" d="M22 10 L12 16 L6 28 L14 32 L18 26 L18 56 L46 56 L46 26 L50 32 L58 28 L52 16 L42 10 Q32 18 22 10 Z" />,
    // კედი
    <g key="s"><path d="M6 46 L8 26 Q14 26 18 30 L24 24 L30 30 Q40 34 52 36 Q60 38 58 46 Z" /><path d="M8 41 H58 M21 28 L25 32 M25 25 L29 29" /></g>,
    // ხელჩანთა
    <g key="h"><path d="M12 26 H52 L56 56 H8 Z" /><path d="M22 26 Q22 12 32 12 Q42 12 42 26 M28 34 H36" /></g>,
    // ყურსასმენი
    <g key="hp"><path d="M12 40 V32 Q12 12 32 12 Q52 12 52 32 V40" /><rect x="8" y="36" width="10" height="16" rx="3" /><rect x="46" y="36" width="10" height="16" rx="3" /></g>,
    // ტელეფონი
    <g key="ph"><rect x="20" y="6" width="24" height="52" rx="5" /><path d="M29 52 H35" /></g>,
    // საათი
    <g key="w"><circle cx="32" cy="32" r="12" /><path d="M26 21 L27 8 H37 L38 21 M26 43 L27 56 H37 L38 43 M32 32 V25 M32 32 L37 34" /></g>,
    // სათვალე
    <path key="g" d="M6 26 H58 M8 26 Q8 40 19 40 Q28 40 28 26 M36 26 Q36 40 45 40 Q56 40 56 26" />,
    // კეპი
    <g key="c"><path d="M10 40 Q10 16 32 16 Q50 16 52 36 L60 42 Q48 46 10 40 Z" /><path d="M32 16 Q28 28 30 40" /><circle cx="32" cy="14" r="2" /></g>,
    // პომადა
    <g key="l"><rect x="24" y="34" width="16" height="24" rx="2" /><path d="M26 34 V24 H38 V34 M28 24 V14 L36 10 V24" /></g>,
    // სუნამო
    <g key="p"><rect x="14" y="26" width="36" height="32" rx="6" /><path d="M26 26 V18 H38 V26" /><rect x="24" y="10" width="16" height="8" rx="2" /></g>,
    // ჭიქა
    <g key="m"><path d="M14 18 H44 V50 Q44 56 38 56 H20 Q14 56 14 50 Z M44 26 Q56 26 56 36 Q56 46 44 46" /><path d="M24 12 Q22 8 26 4 M33 12 Q31 8 35 4" /></g>,
    // ზურგჩანთა
    <g key="b"><rect x="14" y="16" width="36" height="42" rx="10" /><path d="M24 16 V12 Q24 6 32 6 Q40 6 40 12 V16" /><rect x="20" y="36" width="24" height="14" rx="4" /></g>,
    // კაბა
    <path key="d" d="M24 6 L26 16 L20 26 L10 58 H54 L44 26 L38 16 L40 6 M20 26 H44" />,
    // ლეპტოპი
    <g key="lp"><rect x="12" y="14" width="40" height="28" rx="2" /><path d="M4 48 H60 L56 42 H8 Z" /></g>,
    // წიგნი
    <path key="bk" d="M8 14 Q20 10 32 16 Q44 10 56 14 V54 Q44 50 32 56 Q20 50 8 54 Z M32 16 V56" />,
    // ქოთნის მცენარე
    <path key="pl" d="M20 40 H44 L41 58 H23 Z M32 40 Q20 30 22 16 Q32 24 32 40 Q32 22 44 14 Q46 30 32 40" />,
    // საჩუქარი
    <g key="gf"><rect x="10" y="26" width="44" height="30" /><rect x="8" y="18" width="48" height="8" /><path d="M32 18 V56 M32 18 Q22 6 20 14 Q22 18 32 18 Q42 6 44 14 Q42 18 32 18" /></g>,
    // სანთელი
    <g key="cd"><rect x="22" y="26" width="20" height="30" rx="2" /><path d="M32 8 Q38 16 32 20 Q26 16 32 8 Z M32 20 V26" /></g>,
    // სათამაშო დათვი
    <g key="tb"><circle cx="22" cy="12" r="5" /><circle cx="42" cy="12" r="5" /><circle cx="32" cy="22" r="12" /><ellipse cx="32" cy="46" rx="14" ry="12" /></g>,
    // ფოტოაპარატი
    <g key="cm"><rect x="6" y="20" width="52" height="34" rx="5" /><path d="M22 20 L26 12 H38 L42 20" /><circle cx="32" cy="37" r="10" /><circle cx="32" cy="37" r="4" /></g>,
    // ჯინსი
    <path key="j" d="M16 6 H48 L52 58 H38 L32 24 L26 58 H12 Z M16 12 H48" />,
    // ბეჭედი
    <g key="r"><circle cx="32" cy="42" r="14" /><path d="M26 22 L32 14 L38 22 L32 28 Z" /></g>,
    // სავაჭრო პარკი
    <path key="sb" d="M14 22 H50 L54 58 H10 Z M24 22 V18 Q24 8 32 8 Q40 8 40 18 V22" />,
    // სათამაშო ჯოისტიკი
    <g key="gp"><path d="M14 22 H50 Q60 22 60 40 Q60 52 52 50 L44 42 H20 L12 50 Q4 52 4 40 Q4 22 14 22 Z M16 32 H24 M20 28 V36" /><circle cx="45" cy="30" r="2" /><circle cx="50" cy="36" r="2" /></g>,
];

const WIDTH = 1600;
const HEIGHT = 440;

// პატარა, განმეორებადი შემთხვევითი რიცხვების გენერატორი (mulberry32).
function random(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// უჯრედებად დაყოფილი სივრცე, რომ ნახატები ერთმანეთზე არ დაეწყოს, მაგრამ თითო უჯრაში ადგილი, ზომა, დახრა
// და ნახატი შემთხვევითია; ზოგი უჯრა ცარიელი რჩება — რიგები და კანონზომიერება არ ჩანს.
const PLACED = (() => {
    const next = random(20261213);
    const cols = 18;
    const rows = 5;
    const cellW = WIDTH / cols;
    const cellH = HEIGHT / rows;
    const out: { x: number; y: number; size: number; angle: number; item: number; filled: boolean }[] = [];
    let last = -1;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            // ზემოთ იშვიათია (ჰორიზონტი), ქვემოთ — ხშირი და დიდი, თითქოს ერთად დაყრილი.
            if (next() < (row === 0 ? 0.5 : row === 1 ? 0.25 : 0.08)) continue;
            let item = Math.floor(next() * ITEMS.length);
            if (item === last) item = (item + 1 + Math.floor(next() * 5)) % ITEMS.length;
            last = item;
            const size = 42 + next() * 38 + row * 7;
            out.push({
                x: (col + 0.1 + next() * 0.8) * cellW + (row % 2) * cellW * 0.45,
                y: (row + 0.2 + next() * 0.65) * cellH,
                size,
                angle: (next() - 0.5) * 70,
                item,
                filled: next() < 0.22,
            });
        }
    }
    return out;
})();

// className — ზომა და გაქრობა (mask); ნაგულისხმევად: ზოლი, რომლის ზედა კიდე ფონში ქრება (ჰორიზონტის მსგავსად).
// სიგანეზე ზოლი ცენტრიდან ჩამოიჭრება, ქვედა კიდეზე დგას.
export default function ShopFooterArt({ className = "h-[clamp(210px,30vw,440px)] w-full [mask-image:linear-gradient(to_bottom,transparent,black_45%)]" }: { className?: string }) {
    return <div aria-hidden="true" className={`pointer-events-none select-none overflow-hidden ${className}`}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" className="h-full w-full [&_*]:[vector-effect:non-scaling-stroke]"
            fill="none" stroke="var(--shop-logo)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            {PLACED.map((placed, index) => <g key={index}
                transform={`translate(${placed.x.toFixed(1)} ${placed.y.toFixed(1)}) rotate(${placed.angle.toFixed(1)}) scale(${(placed.size / 64).toFixed(3)}) translate(-32 -32)`}
                fill={placed.filled ? "var(--shop-logo)" : "none"} fillOpacity={placed.filled ? 0.14 : undefined}>
                {ITEMS[placed.item]}
            </g>)}
        </svg>
    </div>;
}
