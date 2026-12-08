"use client";

import Link from "next/link";
import { hasBusinessFeature, type BusinessMode } from "@/lib/business/business-mode";
import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import usePurchasePlanCount from "@/components/dashboard/purchases/usePurchasePlanCount";
import { useBusinessAccess } from "@/components/dashboard/business/BusinessAccessContext";
import { usePlan } from "@/components/dashboard/plan/PlanContext";
import PlanCrown from "@/components/dashboard/plan/PlanCrown";
import { sectionPlanBlock } from "@/lib/business/permissions";
import { Icon } from "@iconify/react";
import Image from "next/image";

import LogoutButton from "@/components/auth/LogoutButton";
import NewYearSnow from "@/components/dashboard/new-year/NewYearSnow";
import { NewYearSidebarScene } from "@/components/dashboard/new-year/NewYearDecor";

const navigationItems = [
    {
        label: "მთავარი",
        href: "/dashboard",
        icon: "solar:home-2-bold-duotone",
    },
    {
        label: "შეკვეთები",
        href: "/dashboard/orders",
        icon: "solar:clipboard-list-bold-duotone",
    },
    {
        label: "შესყიდვები",
        href: "/dashboard/purchases",
        icon: "solar:cart-large-2-bold-duotone",
    },
    {
        label: "შესყიდვები - მასალები",
        href: "/dashboard/material-purchases",
        icon: "",
    },
    {
        label: "წარმოება",
        href: "/dashboard/production",
        icon: "solar:structure-bold-duotone",
    },
    {
        label: "მომხმარებლები",
        href: "/dashboard/customers",
        icon: "solar:users-group-rounded-bold-duotone",
    },
    {
        label: "მარაგები",
        href: "/dashboard/inventory",
        icon: "solar:box-bold-duotone",
    },
    {
        label: "ანალიტიკა",
        href: "/dashboard/analytics",
        icon: "solar:chart-2-bold-duotone",
    },
    {
        label: "სტატისტიკა",
        href: "/dashboard/statistics",
        icon: "solar:graph-up-bold-duotone",
    },
    {
        label: "კონტენტ-კალენდარი",
        href: "/dashboard/calendar",
        icon: "solar:calendar-bold-duotone",
    },

];

type DashboardSidebarProps = {
    mode: BusinessMode;
    mobile?: boolean;
    onSelect?: () => void;
    supportUnread?: number;
    showMarteoShop?: boolean;
};

type SidebarGroupLink = {label:string;href:string;icon:string};
const inventoryLinks:SidebarGroupLink[]=[
    {label:'პროდუქტები',href:'/dashboard/inventory',icon:'solar:box-bold-duotone'},
    {label:'მასალები',href:'/dashboard/material-inventory',icon:'solar:layers-bold-duotone'},
];
const purchaseLinks:SidebarGroupLink[]=[
    {label:'პროდუქტები',href:'/dashboard/purchases',icon:'solar:box-bold-duotone'},
    {label:'მასალები',href:'/dashboard/material-purchases',icon:'solar:layers-bold-duotone'},
];
function PlanBadge({count}:{count:number}) {
    if(count<=0)return null;
    return <span className="ml-auto min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-5 text-white" aria-label={`შესაძენ სიაში ${count} პროდუქტი`} title="შესაძენი სია">{count>99?"99+":count}</span>;
}

function SidebarGroup({label,icon,links,pathname,onSelect,badges={}}:{label:string;icon:string;links:SidebarGroupLink[];pathname:string;onSelect?:()=>void;badges?:Record<string,number>}) {
    const active=links.some(link=>pathname===link.href||pathname.startsWith(link.href+'/'));
    const [open,setOpen]=useState(active);
    const linksId=useId();
    return <div className="min-w-0">
        <button type="button" aria-expanded={open} aria-controls={linksId} onClick={()=>setOpen(value=>!value)} className={`sidebar-navigation-link relative flex h-[52px] w-[calc(100%-1rem)] items-center gap-3 rounded-2xl px-4 text-sm font-medium transition-colors ${active?'text-accent':'text-slate-300 hover:bg-white/10 hover:text-white'}`}>
            <Icon icon={icon} className="h-5 w-5 shrink-0"/><span>{label}</span><Icon icon="solar:alt-arrow-down-linear" className={`ml-auto h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${open?'rotate-180':''}`}/>
        </button>
        <div id={linksId} role="region" aria-label={label} inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none ${open?'grid-rows-[1fr] opacity-100':'grid-rows-[0fr] opacity-0'}`}>
            <div className="min-h-0 overflow-hidden"><div className="ml-6 mr-4 my-1 space-y-1 border-l border-white/15 pl-3">{links.map(link=>{
                const selected=pathname===link.href||pathname.startsWith(link.href+'/');
                // არჩეული ქვეგვერდი: ხაზზე ლურჯი ზოლი, თეთრი ტექსტი და ლურჯი ხატულა.
                return <Link key={link.href} href={link.href} prefetch={false} onClick={onSelect} aria-current={selected?'page':undefined} className={`relative flex min-h-10 min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors before:absolute before:-left-[13.5px] before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:transition-colors ${selected?'font-semibold text-white before:bg-accent':'text-slate-400 before:bg-transparent hover:bg-white/5 hover:text-white'}`}><span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${selected?'bg-accent text-white shadow-[0_4px_14px_-4px] shadow-accent':'bg-white/5'}`}><Icon icon={link.icon} className="h-4 w-4"/></span><span className="min-w-0 truncate">{link.label}</span><PlanBadge count={badges[link.href]??0}/></Link>;
            })}</div></div>
        </div>
    </div>;
}

export default function DashboardSidebar({
    mode,
    mobile = false,
    onSelect,
    supportUnread = 0,
    showMarteoShop = false,
}: DashboardSidebarProps) {
    const pathname = usePathname();
    const { can, canOpen } = useBusinessAccess();
    const { plan, openUpgrade, allows } = usePlan();
    const planCount = usePurchasePlanCount(hasBusinessFeature(mode, "imports") && can(["PURCHASES", "INVENTORY"]) && allows("stock"));
    // თანამშრომელი მხოლოდ იმ განყოფილებებს ხედავს, რომლებზეც წვდომა აქვს.
    const allowedPurchaseLinks = purchaseLinks.filter(link => canOpen(link.href));
    const allowedInventoryLinks = inventoryLinks.filter(link => canOpen(link.href));

    return (
        <aside
            className={[
                "dashboard-sidebar w-[280px] shrink-0",
                "overflow-hidden bg-[#081F46] px-4 py-6",
                mobile
                    ? "relative flex h-full min-h-0 flex-col pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
                    : "sticky top-0 hidden h-dvh self-start lg:flex lg:flex-col",
            ].join(" ")}
        >
            <style>{`
    .dashboard-sidebar .sidebar-navigation {
    direction: rtl;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,.22) transparent;
}

.dashboard-sidebar .sidebar-navigation nav {
    direction: ltr;
}

    .dashboard-sidebar .sidebar-navigation::-webkit-scrollbar {
        width: 5px;
    }

    .dashboard-sidebar .sidebar-navigation::-webkit-scrollbar-thumb {
        background: rgba(255,255,255,.22);
        border-radius: 999px;
    }

    @media (max-height: 760px) {
        .dashboard-sidebar {
            padding-top: 16px;
            padding-bottom: 16px;
        }

        .dashboard-sidebar .sidebar-navigation {
            margin-top: 20px;
        }

        .dashboard-sidebar .sidebar-navigation nav {
            gap: 4px;
        }

        .dashboard-sidebar .sidebar-navigation-link {
            height: 44px;
        }

        .dashboard-sidebar .sidebar-footer {
            margin-top: 12px;
            padding-top: 12px;
        }
    }
`}</style>
            <NewYearSnow variant="sidebar" />
            <NewYearSidebarScene />
            <div className="relative z-10 shrink-0 px-3">
                <Link
                    href="/dashboard"
                    prefetch={false}
                    onClick={onSelect}
                    className="flex items-center gap-3"
                >
                    <Image
                        src="/images/logo.svg"
                        alt="MARTEO"
                        width={200}
                        height={60}
                        loading="eager"
                        className="h-16 w-auto"
                    />
                </Link>
            </div>

            <div
                className={
                    "sidebar-navigation relative z-10 mt-10 -mr-4 min-h-0 flex-1 " +
                    "overflow-x-hidden overflow-y-auto overscroll-contain"
                }
            >
                <nav className="flex flex-col gap-2">
                    {navigationItems.map((item) => {
                        const isActive =
                            item.href === "/dashboard"
                                ? pathname === "/dashboard"
                                : pathname.startsWith(item.href);

                        if(item.href === "/dashboard/purchases" && mode==='HYBRID' && !sectionPlanBlock(item.href, plan)) {
                            if(!allowedPurchaseLinks.length) return null;
                            return <SidebarGroup key={pathname+item.href} label="შესყიდვები" icon="solar:cart-large-2-bold-duotone" links={allowedPurchaseLinks} pathname={pathname} onSelect={onSelect} badges={{"/dashboard/purchases":planCount}}/>;
                        }
                        if(item.href === "/dashboard/material-purchases" && mode==='HYBRID') return null;
                        if(item.href === "/dashboard/purchases" && !hasBusinessFeature(mode,"imports")) return null;
                        if(["/dashboard/material-purchases","/dashboard/production"].includes(item.href) && !hasBusinessFeature(mode,"manufacturing")) return null;
                        if (item.href === "/dashboard/inventory" && hasBusinessFeature(mode,"manufacturing") && !sectionPlanBlock(item.href, plan)) {
                            if(!allowedInventoryLinks.length) return null;
                            return <SidebarGroup key={pathname + item.href} label="მარაგები" icon="solar:box-bold-duotone" links={allowedInventoryLinks} pathname={pathname} onSelect={onSelect}/>;
                        }

                        if (!canOpen(item.href)) return null;

                        // გეგმით დაკეტილი გვერდი ჩანს გვირგვინით, მაგრამ არ იხსნება: დაჭერით გეგმის ფანჯარა ამოდის.
                        const planBlock = sectionPlanBlock(item.href, plan);
                        if (planBlock) {
                            return (
                                <button
                                    key={item.href}
                                    type="button"
                                    onClick={() => { onSelect?.(); openUpgrade({ feature: planBlock === "locked" ? null : planBlock }); }}
                                    aria-label={`${item.label} — დაკეტილია გეგმით`}
                                    className="sidebar-navigation-link mr-4 flex h-[52px] shrink-0 items-center gap-3 rounded-2xl px-4 text-left text-sm font-medium text-slate-400 transition-all duration-200 hover:bg-white/5 hover:text-slate-200"
                                >
                                    {item.icon ? <Icon icon={item.icon} className="h-5 w-5 shrink-0 opacity-70" /> : <span aria-hidden="true" className="h-5 w-5 shrink-0" />}
                                    <span>{item.href==="/dashboard/material-purchases"&&mode==="MANUFACTURING"?"შესყიდვები":item.label}</span>
                                    <span className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-white/10">
                                        <PlanCrown feature={planBlock === "locked" ? null : planBlock} onDark className="h-3.5 w-3.5" />
                                    </span>
                                </button>
                            );
                        }

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                prefetch={false}
                                onClick={onSelect}
                                className={[
                                    "sidebar-navigation-link relative flex h-[52px] shrink-0 items-center gap-3 px-4 text-sm font-medium transition-all duration-200",
                                    isActive
                                        ? "rounded-l-2xl bg-background text-accent"
                                        : "mr-4 rounded-2xl text-slate-300 hover:bg-white/10 hover:text-white",
                                ].join(" ")}
                            >
                                {item.href==="/dashboard/material-purchases"&&mode==="MANUFACTURING" ? <Icon icon="solar:cart-large-2-bold-duotone" className="h-5 w-5 shrink-0"/> : item.icon ? <Icon icon={item.icon} className="h-5 w-5 shrink-0" /> : <span aria-hidden="true" className="h-5 w-5 shrink-0" />}

                                <span>{item.href==="/dashboard/material-purchases"&&mode==="MANUFACTURING"?"შესყიდვები":item.label}</span>
                                {item.href==="/dashboard/purchases" && <span className="ml-auto"><PlanBadge count={planCount}/></span>}
                            </Link>
                        );
                    })}
                    {showMarteoShop && (() => {
                        const isActive = pathname.startsWith("/dashboard/marteoshop");
                        return <Link
                            href="/dashboard/marteoshop"
                            prefetch={false}
                            onClick={onSelect}
                            aria-current={isActive ? "page" : undefined}
                            className={[
                                "sidebar-navigation-link relative flex h-[52px] shrink-0 items-center gap-3 px-4 text-sm font-medium transition-all duration-200",
                                isActive
                                    ? "rounded-l-2xl bg-background text-accent"
                                    : "mr-4 rounded-2xl text-slate-300 hover:bg-white/10 hover:text-white",
                            ].join(" ")}
                        >
                            <Icon icon="solar:shop-2-bold-duotone" className="h-5 w-5 shrink-0" />
                            <span>marteoShop</span>
                        </Link>;
                    })()}
                </nav>
            </div>

            <div className="sidebar-footer relative z-10 mt-6 shrink-0 border-t border-white/10 pt-4">
                <Link
                    href="/dashboard/help"
                    prefetch={false}
                    onClick={onSelect}
                    aria-current={pathname.startsWith("/dashboard/help") ? "page" : undefined}
                    className={
                        "flex h-12 w-full items-center gap-3 rounded-2xl " +
                        "px-4 text-left text-sm font-medium transition " +
                        (pathname.startsWith("/dashboard/help")
                            ? "bg-white/10 text-accent"
                            : "text-slate-300 hover:bg-white/10 hover:text-white")
                    }
                >
                    <Icon
                        icon="solar:chat-round-dots-bold-duotone"
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                    />

                    <span>დახმარება</span>
                    {supportUnread > 0 && <span key={supportUnread} className="support-badge-pop ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-semibold leading-5 text-white" aria-label={`${supportUnread} ახალი პასუხი`}>
                        {supportUnread > 99 ? "99+" : supportUnread}
                    </span>}
                </Link>

                <div className="mt-2">
                    <LogoutButton />
                </div>
            </div>
        </aside>
    );
}
