"use client";

import BankNameInput from "./BankNameInput";
import { refreshOrdersAfterMutation } from "@/lib/orders/refresh-orders-client";
import { decimalInput } from "@/lib/number-input";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import { useNewOrder } from "./NewOrderProvider";
import { addShipDays, tbilisiToday } from "@/lib/orders/scheduled-ship";
import OrderProductEditor from "./OrderProductEditor";
import OrderInventoryPicker from "./OrderInventoryPicker";
import { usePlan } from "@/components/dashboard/plan/PlanContext";
import { CornerCrown } from "@/components/dashboard/plan/PlanCrown";
import OrderInvoiceButton from "./OrderInvoiceButton";
import { useOrderLeaveGuard } from "./useOrderLeaveGuard";
import {
    orderEditDraft,
    orderEditPayload,
} from "@/lib/orders/order-edit-form";

import {
    OrderActionError,
    sendOrderAction,
} from "@/lib/orders/order-actions-client";
import {
    emptyOrderDraft, inventoryOrderItem, matchesStockItem, incrementStockQuantity, lookupPhone, manualOrderItem, moneyCents, moneyText, orderCreatePayload, orderFormTotals,
    DELIVERY_ZONES, type DeliveryZone, type InventoryOrderProduct, type OrderCreatePayload, type OrderFormDraft, type OrderFormItem, type PaidMode
} from "@/lib/orders/order-form";

const input = "h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-3 text-[16px] text-text-primary outline-none placeholder:text-text-secondary focus:border-accent lg:h-10 lg:text-sm";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return <label className="block min-w-0"><span className="mb-1 block text-xs text-text-secondary">{label}</span>{children}</label>;
}
// დაგეგმილი გაგზავნა: ჩვეულებრივ გამორთულია. ჩართვისას ხვალინდელი დღე ივსება.
function ScheduledShipField({ id, value, initial, editing, onChange }: {
    id: string; value: string; initial: string | null; editing: boolean; onChange: (value: string) => void;
}) {
    const today = tbilisiToday();
    // ახალ შეკვეთაზე ხვალიდან; რედაქტირებისას დღიდანაც შეიძლება (გადავადებული შეკვეთის ახალი თარიღი).
    const min = editing ? today : addShipDays(today, 1);
    const on = Boolean(value);
    return (
        <div className="mt-1">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-accent">
                <input
                    type="checkbox"
                    role="switch"
                    checked={on}
                    onChange={event => onChange(event.target.checked ? (initial && initial >= min ? initial : addShipDays(today, 1)) : "")}
                    // გლობალური სტილი checkbox-ს ზომას აძლევს: sr-only მარტო არ კმარა, ადგილი არ უნდა დაიკავოს.
                    style={{ position: "absolute", width: 1, height: 1, opacity: 0, margin: 0 }}
                    className="peer"
                />
                <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 ${on ? "bg-accent" : "bg-border"}`}>
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${on ? "left-[18px]" : "left-0.5"}`} />
                </span>
                <Icon icon="solar:calendar-linear" className="h-5 w-5" />
                დაგეგმილი გაგზავნა
            </label>
            {on && (
                <div className="flex flex-wrap items-end gap-3 pt-2">
                    <label htmlFor={id} className="block min-w-0">
                        <span className="mb-1 block text-xs text-text-secondary">გაგზავნის თარიღი</span>
                        <input
                            id={id}
                            type="date"
                            required
                            value={value}
                            min={value && value < min ? value : min}
                            onChange={event => onChange(event.target.value)}
                            className={`${input} w-44`}
                        />
                    </label>
                    <p className="pb-2.5 text-xs text-text-secondary lg:pb-2">
                        {value < today
                            ? "თარიღი გასულია: აირჩიეთ ახალი ან გამორთეთ დაგეგმვა."
                            : "ამ დღემდე შეკვეთა „დაგეგმილის“ სიაში იქნება. წინა დღეს და იმ დღეს შეხსენება მოვა."}
                    </p>
                </div>
            )}
        </div>
    );
}
type PendingOrderSave =
    | {
        kind: "create";
        payload: OrderCreatePayload;
    }
    | {
        kind: "edit";
        orderId: string;
        payload: ReturnType<typeof orderEditPayload>;
    };
class SaveError extends Error { constructor(message: string, public status: number) { super(message); } }

export default function NewOrderDrawer() {
    const {
        isOpen,
        editingOrder,
        closeNewOrder,
        holdOrderSession,
    } = useNewOrder();
    const router = useRouter();
    const [, startTransition] = useTransition();
    const [draft, setDraft] = useState<OrderFormDraft>(emptyOrderDraft);
    const [notesOpen, setNotesOpen] = useState(false);
    const [paidMode, setPaidMode] = useState<PaidMode>("none");
    const [dirty, setDirty] = useState(false);
    const [removingProduct, setRemovingProduct] = useState(false);
    const [saving, setSaving] = useState(false);
    const [pending, setPending] =
        useState<PendingOrderSave | null>(null);
    const [error, setError] = useState("");
    // დამატებითი გადახდის დადასტურება ფანჯარაშივე ჩანს: ბრაუზერის confirm-ს
    // ზოგი ბრაუზერი ჩუმად ბლოკავს და შენახვა უხმოდ წყდებოდა.
    const [paymentConfirm, setPaymentConfirm] = useState<bigint | null>(null);
    const confirmedPayment = useRef<string | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    // გეგმაში მარაგი არ შედის: არჩევის ღილაკი გვირგვინით რჩება.
    const { allows, guard } = usePlan();
    const stockAllowed = allows("stock");
    const [closing, setClosing] = useState(false);
    const [customerInfo, setCustomerInfo] = useState("");
    const [customerBusy, setCustomerBusy] = useState(false);
    const [lookupRevision, setLookupRevision] = useState(0);
    const [saved, setSaved] = useState<{ id: string; number: number | null } | null>(null);
    useEffect(() => {
        if (!saved || isOpen) return;
        const timer = window.setTimeout(() => setSaved(null), 2000);
        return () => window.clearTimeout(timer);
    }, [saved, isOpen]);
    const dialog = useRef<HTMLDialogElement>(null);
    const productList = useRef<HTMLDivElement>(null);
    const productNumber = useRef(0);
    const draftRef = useRef(draft);
    const requestId = useRef<string | null>(null);
    const request = useRef<AbortController | null>(null);
    const requestBusy = useRef(false);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const autoFilled = useRef<{ phone: string; firstName: string; lastName: string; address: string } | null>(null);
    const formId = useId();
    const blocked =
        saving ||
        Boolean(pending) ||
        removingProduct;
    const photosUploading = draft.items.some(
        item => item.uploadPending,
    );
    const totals = orderFormTotals(
        draft,
        editingOrder ? "custom" : paidMode,
    );

    const productsLocked = Boolean(
        editingOrder && !editingOrder.productsEditable,
    );
    const initializedEdit = useRef<string | null>(null);
    useEffect(() => {
        holdOrderSession(Boolean(pending));
    }, [pending, holdOrderSession]);

    useEffect(() => {
        if (!isOpen) {
            initializedEdit.current = null;
            return;
        }

        if (!editingOrder || pending) return;

        const identity =
            `${editingOrder.id}:${editingOrder.expectedVersion}`;

        if (initializedEdit.current === identity) return;

        let active = true;

        void Promise.resolve().then(() => {
            if (!active) return;

            initializedEdit.current = identity;

            const initialDraft = orderEditDraft(editingOrder);
            initialDraft.items = initialDraft.items.map(
                (item, index) => ({
                    ...item,
                    displayNumber: index + 1,
                }),
            );

            productNumber.current = initialDraft.items.length;

            setDraft(initialDraft);
            setNotesOpen(Boolean(initialDraft.notes.trim()));
            draftRef.current = initialDraft;
            setPaidMode("custom");
            setPaymentConfirm(null);
            confirmedPayment.current = null;
            setDirty(false);
            setError("");
            setPickerOpen(false);
            setCustomerInfo("");
            setCustomerBusy(false);
            autoFilled.current = null;
            requestId.current = null;
        });

        return () => {
            active = false;
        };
    }, [isOpen, editingOrder, pending]);

    useEffect(() => { draftRef.current = draft; }, [draft]);
    useEffect(() => {
        if (!isOpen) return;
        const element = dialog.current;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        if (!element?.open) element?.show();
        return () => { element?.close(); document.body.style.overflow = previous; };
    }, [isOpen]);
    useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); request.current?.abort(); }, []);
    useEffect(() => {
        if (!isOpen) return;
        const phone = lookupPhone(draft.recipientPhone);
        if (!phone) return;
        if (
            editingOrder &&
            phone === lookupPhone(editingOrder.recipientPhone)
        ) {
            return;
        }
        const controller = new AbortController(); let active = true;
        const timer = setTimeout(async () => {
            const before = draftRef.current;
            setCustomerBusy(true); setCustomerInfo("");
            try {
                const response = await fetch(`/api/orders/customer?${new URLSearchParams({ phone })}`, { cache: "no-store", signal: controller.signal });
                const data = await response.json() as { success?: boolean; message?: string; customer?: { firstName: string; lastName: string; address: string } | null };
                if (!response.ok || !data.success) throw new Error(data.message || "მომხმარებლის მოძებნა ვერ მოხერხდა.");
                if (!active) return;
                if (data.customer) {
                    const customer = data.customer;
                    setDraft(current => lookupPhone(current.recipientPhone) === phone ? {
                        ...current,
                        recipientFirstName: current.recipientFirstName === before.recipientFirstName ? customer.firstName : current.recipientFirstName,
                        recipientLastName: current.recipientLastName === before.recipientLastName ? customer.lastName : current.recipientLastName,
                        shippingAddress: current.shippingAddress === before.shippingAddress ? customer.address : current.shippingAddress,
                    } : current);
                    autoFilled.current = { ...customer, phone };
                    setCustomerInfo("მომხმარებელი მოიძებნა.");
                } else setCustomerInfo("ახალი მომხმარებელი - შეკვეთასთან ერთად შეინახება.");
            } catch (cause: unknown) {
                if (active && !(cause instanceof Error && cause.name === "AbortError")) setCustomerInfo(cause instanceof Error ? cause.message : "მომხმარებლის მოძებნა ვერ მოხერხდა. ინფორმაციის ხელით შეყვანა შეგიძლიათ.");
            } finally { if (active) setCustomerBusy(false); }
        }, 350);
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [
        isOpen,
        draft.recipientPhone,
        lookupRevision,
        editingOrder,
    ]);

    function patch(values: Partial<OrderFormDraft>) { setDraft(current => ({ ...current, ...values })); setDirty(true); setError(""); setPaymentConfirm(null); confirmedPayment.current = null; }
    function changePhone(phone: string) {
        const previous = autoFilled.current;
        setDraft(current => ({
            ...current, recipientPhone: phone,
            ...(previous && lookupPhone(phone) !== previous.phone ? {
                recipientFirstName: current.recipientFirstName === previous.firstName ? "" : current.recipientFirstName,
                recipientLastName: current.recipientLastName === previous.lastName ? "" : current.recipientLastName,
                shippingAddress: current.shippingAddress === previous.address ? "" : current.shippingAddress,
            } : {}),
        }));
        if (previous && lookupPhone(phone) !== previous.phone) autoFilled.current = null;
        setDirty(true); setCustomerInfo(""); setCustomerBusy(Boolean(lookupPhone(phone))); setError("");
    }
    function reset() {
        setNotesOpen(false);
        productNumber.current = 0;
        setDraft(emptyOrderDraft()); setPaidMode("none"); setDirty(false); setPending(null); setError(""); setPaymentConfirm(null); confirmedPayment.current = null;
        setPickerOpen(false); setCustomerInfo(""); setCustomerBusy(false); autoFilled.current = null; requestId.current = null;
    }
    function canLeave() {
        if (photosUploading) {
            window.alert(
                "ფოტო ჯერ იტვირთება. დაელოდეთ დასრულებას ან პროდუქტის ფოტოსთან დააჭირეთ „ატვირთვის შეწყვეტა“-ს.",
            );
            return false;
        }
        if (saving) { window.alert("მიმდინარეობს შენახვა. შეგიძლიათ შეწყვიტოთ ლოდინი ქვედა ღილაკით და შემდეგ ხელახლა სცადოთ."); return false; }
        if (pending) return window.confirm("შენახვის შედეგი ჯერ დაუდასტურებელია. ფანჯარაში დაბრუნებისას იგივე მოთხოვნას ხელახლა სცდით. გვერდის განახლებამდე შეინახეთ მონახაზის ასლი. დახუროთ ფანჯარა?");
        return !dirty || window.confirm("ცვლილებები შენახული არ არის. OK-ზე დაჭერით დაკარგავთ შეყვანილ მონაცემებს");
    }
    function leave() {
        if (closeTimer.current) return;
        setPickerOpen(false); setClosing(true);
        closeTimer.current = setTimeout(() => {
            if (!pending) reset();
            closeNewOrder(); setClosing(false); closeTimer.current = null;
        }, 260);
    }
    useOrderLeaveGuard({ open: isOpen, dirty: dirty || Boolean(pending), canLeave, leave });
    function requestClose() { if (canLeave()) leave(); }
    function addManual() {
        const item = {
            ...manualOrderItem(),
            displayNumber: ++productNumber.current,
        };

        setDraft(current => ({
            ...current,
            items: [item, ...current.items],
        }));

        setDirty(true);
        setError("");

        requestAnimationFrame(() => {
            productList.current?.firstElementChild?.scrollIntoView({
                block: "nearest",
                behavior: "smooth",
            });
        });
    }
    function chooseInventory(
        product: InventoryOrderProduct,
        condition: "GOOD" | "DEFECTIVE",
    ) {
        const alreadyExists = draft.items.some(
            item =>
                !item.isCarriedOver &&
                matchesStockItem(item,product) &&
                item.condition === condition,
        );

        const newItem = {
            ...inventoryOrderItem(product, condition),
            displayNumber: alreadyExists
                ? undefined
                : ++productNumber.current,
        };

        setDraft(current => {
            const existing = current.items.find(
                item =>
                    !item.isCarriedOver &&
                    matchesStockItem(item,product) &&
                    item.condition === condition,
            );

            if (!existing) {
                return {
                    ...current,
                    items: [newItem, ...current.items],
                };
            }

            const updated = {
                ...existing,
                quantity: incrementStockQuantity(existing,product,condition),
            };

            return {
                ...current,
                items: [
                    updated,
                    ...current.items.filter(
                        item => item.key !== existing.key,
                    ),
                ],
            };
        });

        setDirty(true);
        setError("");
        setPickerOpen(false);

        requestAnimationFrame(() => {
            productList.current?.firstElementChild?.scrollIntoView({
                block: "nearest",
                behavior: "smooth",
            });
        });
    }
    function updateItem(
        key: string,
        values: Partial<OrderFormItem>,
    ) {
        setDraft(current => ({
            ...current,
            items: current.items.map(item =>
                item.key === key
                    ? { ...item, ...values }
                    : item,
            ),
        }));

        setDirty(true);
        setError("");
    }
    function exportDraft() {
        const blob = new Blob([JSON.stringify({ draft, paidMode, pendingRequest: pending, clientRequestId: requestId.current }, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "marteo-order-draft.json"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    async function submit(
        event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();
        if (removingProduct) return;

        if (photosUploading) {
            setError("ფოტო ჯერ იტვირთება. დაელოდეთ დასრულებას.");
            return;
        }

        if (requestBusy.current) return;

        let operation: PendingOrderSave;

        try {
            requestId.current ??= crypto.randomUUID();

            if (pending) {
                operation = pending;
            } else if (editingOrder) {
                const paidBefore = moneyCents(editingOrder.paidAmount);
                const paidNow = moneyCents(draft.paidAmount);

                if (paidBefore === null || paidNow === null) {
                    throw new Error("მიუთითეთ სწორი გადახდილი თანხა.");
                }

                if (paidNow < paidBefore) {
                    throw new Error(
                        "გადახდილი თანხის შესამცირებლად გამოიყენეთ თანხის დაბრუნების დადასტურება შეკვეთის დეტალებიდან.",
                    );
                }

                const additionalPayment = paidNow - paidBefore;

                if (additionalPayment > 0n) {
                    if (paidNow > totals.total) {
                        throw new Error(
                            "ახალი გადახდა დარჩენილ გადასახდელ თანხას აღემატება.",
                        );
                    }

                    if (confirmedPayment.current !== `${paidNow}:${draft.paymentMethod}`) {
                        setPaymentConfirm(additionalPayment);
                        setError("");
                        return;
                    }
                }

                operation = {
                    kind: "edit",
                    orderId: editingOrder.id,
                    payload: orderEditPayload(
                        draft,
                        requestId.current,
                        editingOrder.expectedVersion,
                    ),
                };
            } else {
                operation = {
                    kind: "create",
                    payload: orderCreatePayload(
                        draft,
                        paidMode,
                        requestId.current,
                    ),
                };
            }
        } catch (cause: unknown) {
            setError(
                cause instanceof Error
                    ? cause.message
                    : "გადაამოწმეთ მონაცემები.",
            );
            return;
        }

        requestBusy.current = true;
        setPaymentConfirm(null);
        confirmedPayment.current = null;
        setSaving(true);
        setPending(operation);
        setError("");

        const controller = new AbortController();
        request.current = controller;

        try {
            let savedOrder: {
                id: string;
                number: number | null;
            };

            if (operation.kind === "edit") {
                savedOrder = await sendOrderAction(
                    operation.orderId,
                    "edit",
                    operation.payload,
                    controller.signal,
                );
            } else {
                const response = await fetch("/api/orders", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(operation.payload),
                    signal: controller.signal,
                });

                const result = await response.json() as {
                    success?: boolean;
                    message?: string;
                    order?: {
                        id: string;
                        number: number | null;
                    };
                };

                if (
                    !response.ok ||
                    !result.success ||
                    !result.order
                ) {
                    throw new SaveError(
                        result.message ||
                        "შენახვის შედეგი ვერ დადასტურდა.",
                        response.status,
                    );
                }

                savedOrder = result.order;
            }

            setSaved(savedOrder);
            reset();
            setClosing(true);

            closeTimer.current = setTimeout(() => {
                closeNewOrder();
                setClosing(false);
                closeTimer.current = null;
                startTransition(() => refreshOrdersAfterMutation(() => router.refresh()));
            }, 260);
        } catch (cause: unknown) {
            const rejected =
                (
                    cause instanceof SaveError ||
                    cause instanceof OrderActionError
                ) &&
                cause.status >= 400 &&
                cause.status < 500;

            if (rejected) {
                setPending(null);
                requestId.current = null;
                setError(cause.message);
            } else {
                setError(
                    "შენახვის შედეგი ვერ დადასტურდა. მონაცემები შენარჩუნებულია - დააჭირეთ ხელახლა ცდას.",
                );
            }
        } finally {
            requestBusy.current = false;
            request.current = null;
            setSaving(false);
        }
    }

    return <>
        {saved && !isOpen && <div role="status" className="fixed bottom-5 right-4 z-50 flex max-w-[calc(100%_-_2rem)] items-center gap-3 rounded-2xl border border-success/30 bg-surface p-3 text-sm text-text-primary shadow-xl"><Icon icon="solar:check-circle-linear" className="h-6 w-6 shrink-0 text-success" /><span>შეკვეთა {saved.number !== null ? `#${String(saved.number).padStart(4, "0")}` : ""} შენახულია.</span><OrderInvoiceButton orderId={saved.id} /><button type="button" onClick={() => setSaved(null)} aria-label="შეტყობინების დახურვა" className="p-2"><Icon icon="solar:close-circle-linear" className="h-5 w-5" /></button></div>}
        <dialog ref={dialog} onCancel={event => { event.preventDefault(); event.stopPropagation(); requestClose(); }} aria-label={editingOrder ? "შეკვეთის რედაქტირება" : "ახალი შეკვეთა"} data-closing={closing} onKeyDown={event => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                requestClose();
            }
        }} className="order-create-dialog fixed bottom-0 left-0 right-0 top-16 z-[35] m-0 h-[calc(100dvh-4rem)] max-h-none w-auto max-w-none overflow-hidden border-0 bg-background p-0 text-text-primary lg:left-[280px]">
            <style>{`
                .order-create-dialog[open] { display:flex; flex-direction:column; animation:orderDrawerEnter .3s cubic-bezier(.2,.8,.2,1); }
                .order-create-dialog[data-closing="true"] { animation:orderDrawerExit .26s ease-in forwards; pointer-events:none; }
                @keyframes orderDrawerEnter { from { transform:translateY(100%); opacity:.8; } to { transform:translateY(0); opacity:1; } }
                @keyframes orderDrawerExit { to { transform:translateY(100%); opacity:.8; } }
                @media (prefers-reduced-motion:reduce) { .order-create-dialog[open], .order-create-dialog[data-closing="true"] { animation:none; } }
            `}</style>
            <form id={formId} onSubmit={submit} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 lg:p-4 xl:p-5">
                <fieldset disabled={blocked} className="min-w-0 space-y-3 disabled:opacity-70 lg:flex lg:min-h-full lg:flex-col lg:gap-3 lg:space-y-0">
                    <section className="shrink-0 rounded-2xl border border-border bg-surface p-3 sm:p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-2"><Icon icon="solar:user-linear" className="h-5 w-5 text-accent" /><h3 className="text-sm font-semibold">მომხმარებლის ინფორმაცია</h3>{customerBusy && <Icon icon="solar:refresh-linear" className="h-4 w-4 animate-spin text-accent" />}<span role="status" className="text-xs text-text-secondary">{customerInfo}</span>{customerInfo && !customerInfo.startsWith("მომხმარებელი მოიძებნა") && !customerInfo.startsWith("ახალი მომხმარებელი") && <button type="button" onClick={() => setLookupRevision(value => value + 1)} className="text-xs text-accent underline">ხელახლა მოძებნა</button>}</div>
                        <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,0.75fr)_minmax(0,1.6fr)]">
                            <div className="col-span-2 lg:col-span-1"><Field label="ტელეფონი *"><input type="tel" autoComplete="off" value={draft.recipientPhone} onChange={event => changePhone(event.target.value)} required placeholder="მაგ: 599 12 34 56" className={input} /></Field></div>
                            <Field label="სახელი"><input value={draft.recipientFirstName} onChange={event => patch({ recipientFirstName: event.target.value })} className={input} /></Field>
                            <Field label="გვარი"><input value={draft.recipientLastName} onChange={event => patch({ recipientLastName: event.target.value })} className={input} /></Field>
                            <div className="col-span-2 lg:col-span-1"><Field label="მიწოდება"><select value={draft.deliveryZone ?? ""} onChange={event => patch({ deliveryZone: event.target.value as DeliveryZone })} className={input}>{draft.deliveryZone === null && <option value="" disabled>აირჩიეთ</option>}{DELIVERY_ZONES.map(zone => <option key={zone.value} value={zone.value}>{zone.label}</option>)}</select></Field></div>
                            <div className="col-span-2 lg:col-span-1"><Field label="მისამართი"><input value={draft.shippingAddress} onChange={event => patch({ shippingAddress: event.target.value })} placeholder="ქალაქი, ქუჩა, ნომერი" className={input} /></Field></div>
                        </div>
                        <div className="mt-3">
                            <button
                                type="button"
                                aria-expanded={notesOpen}
                                aria-controls={`${formId}-notes-panel`}
                                onClick={() => setNotesOpen(current => !current)}
                                className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-accent"
                            >
                                <Icon
                                    icon="solar:document-text-linear"
                                    className="h-5 w-5"
                                />

                                {draft.notes.trim()
                                    ? "კომენტარი"
                                    : "კომენტარის დამატება"}

                                <Icon
                                    icon="solar:alt-arrow-down-linear"
                                    className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${notesOpen ? "rotate-180" : ""
                                        }`}
                                />
                            </button>

                            <div
                                id={`${formId}-notes-panel`}
                                inert={!notesOpen}
                                aria-hidden={!notesOpen}
                                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${notesOpen
                                    ? "grid-rows-[1fr] opacity-100"
                                    : "grid-rows-[0fr] opacity-0"
                                    }`}
                            >
                                <div className="min-h-0 overflow-hidden">
                                    <div className="space-y-2 pt-2">
                                        <label
                                            htmlFor={`${formId}-notes`}
                                            className="block text-xs text-text-secondary"
                                        >
                                            კომენტარი - არასავალდებულო
                                        </label>

                                        <textarea
                                            id={`${formId}-notes`}
                                            rows={2}
                                            value={draft.notes}
                                            onChange={event =>
                                                patch({ notes: event.target.value })
                                            }
                                            placeholder="მაგ: დარეკეთ მისვლამდე; მიწოდება 18:00-ის შემდეგ."
                                            className="block w-full min-w-0 resize-none rounded-xl border border-border bg-background p-3 text-[16px] text-text-primary outline-none focus:border-accent"
                                        />

                                        <p className="text-xs text-text-secondary">
                                            კომენტარი ინვოისზეც გამოჩნდება და კურიერი დაინახავს.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {(!editingOrder || editingOrder.status === "PROCESSING") && (
                            <ScheduledShipField
                                id={`${formId}-ship-date`}
                                value={draft.scheduledShipDate}
                                initial={editingOrder?.scheduledShipDate ?? null}
                                editing={Boolean(editingOrder)}
                                onChange={scheduledShipDate => patch({ scheduledShipDate })}
                            />
                        )}
                    </section>
                    <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:flex-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-4">
                        <section className="flex min-h-0 min-w-0 flex-col rounded-2xl border border-border bg-surface lg:self-stretch">
                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border p-3 sm:p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><Icon icon="solar:box-linear" className="h-5 w-5 text-accent" />პროდუქტები <span className="font-normal text-text-secondary">{draft.items.length}</span></h3><div className="flex flex-wrap gap-2">{stockAllowed
    ? <button type="button" onClick={() => setPickerOpen(true)} disabled={productsLocked} className="inline-flex h-10 items-center gap-2 rounded-xl border border-success/40 px-3 text-xs font-semibold text-success"><Icon icon="solar:box-linear" className="h-4 w-4" />მარაგიდან არჩევა</button>
    : <button type="button" onClick={() => guard("stock")} aria-label="მარაგიდან არჩევა — ხელმისაწვდომია ბიზნეს გეგმიდან" className="relative inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold text-text-secondary"><Icon icon="solar:box-linear" className="h-4 w-4" />მარაგიდან არჩევა<CornerCrown feature="stock" /></button>}<button type="button" onClick={addManual} disabled={productsLocked} className="inline-flex h-10 items-center gap-2 rounded-xl bg-success px-3 text-xs font-semibold text-white"><Icon icon="solar:add-circle-linear" className="h-4 w-4" />ხელით დამატება</button></div></div>
                            <div
                                ref={productList}
                                className={`min-w-0 space-y-3 p-3 sm:p-4 lg:flex-1 ${draft.items.length === 0
                                    ? "lg:flex lg:items-center lg:justify-center"
                                    : ""
                                    }`}
                            >
                                {draft.items.length ? (
                                    draft.items.map((item, index) => (
                                        <OrderProductEditor
                                            key={item.key}
                                            item={item}
                                            index={index}
                                            onRemovingChange={setRemovingProduct}
                                            readOnly={
                                                productsLocked ||
                                                Boolean(editingOrder && item.isCarriedOver)
                                            }
                                            update={values => updateItem(item.key, values)}
                                            remove={() => {
                                                setDraft(current => ({
                                                    ...current,
                                                    items: current.items.filter(
                                                        value => value.key !== item.key,
                                                    ),
                                                }));

                                                setDirty(true);
                                                setError("");
                                            }}
                                        />
                                    ))
                                ) : (
                                    <div className="flex min-h-40 flex-col items-center justify-center gap-3 py-10 text-center text-text-secondary">
                                        <Icon
                                            icon="solar:box-linear"
                                            className="h-10 w-10 text-accent/60"
                                        />
                                        <p className="text-sm">
                                            {stockAllowed
                                                ? "აირჩიეთ მარაგიდან ან დაამატეთ ხელით"
                                                : "დაამატეთ პროდუქტი ხელით"}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>
                        <aside className="min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-4">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon icon="solar:wallet-money-linear" className="h-5 w-5 text-success" />გადახდა</h3>
                            {editingOrder && (
                                <div className="mb-3 rounded-xl border border-accent/20 bg-accent/5 p-3">
                                    <p className="text-xs font-medium">
                                        უკვე მიღებულია: {editingOrder.paidAmount} ₾
                                    </p>

                                    <p className="mt-1 text-xs text-text-secondary">
                                        დამატებითი გადახდის მიღებისას მიუთითეთ ჯამურად
                                        მიღებული თანხა. პროდუქტის ფასის ცვლილება
                                        გადახდილ თანხას ავტომატურად არ ცვლის.
                                    </p>

                                    {totals.remaining < 0n && (
                                        <p className="mt-2 text-xs text-warning">
                                            დასაბრუნებელია {moneyText(-totals.remaining)} ₾.
                                            რეალური დაბრუნება დაადასტურეთ შეკვეთის
                                            დეტალებიდან, თანხის დაბრუნების ღილაკით.
                                        </p>
                                    )}
                                </div>
                            )}
                            <div className="space-y-3">
                                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2"><Field label="კურიერის საფასური · ₾"><input inputMode="decimal" value={draft.courierFee} readOnly={productsLocked} onFocus={event => event.currentTarget.select()} onChange={event => patch({ courierFee: decimalInput(event.target.value) })} placeholder="0" className={input} /></Field><Field label="გადახდა">{editingOrder ? <select value={totals.total > 0n && totals.paid === totals.total ? "full" : "custom"} onChange={event => { if (event.target.value === "full") patch({ paidAmount: moneyText(totals.total) }); }} className={input}><option value="full">სრულად გადახდილი</option><option value="custom">მიღებული თანხის მითითება</option></select> : <select value={paidMode} onChange={event => { setPaidMode(event.target.value as PaidMode); setDirty(true); }} className={input}><option value="none">გადახდა არ არის</option><option value="full">სრულად გადახდილი</option><option value="courier">მხოლოდ კურიერი</option><option value="custom">ნაწილობრივ</option></select>}</Field></div>
                                {paidMode !== "none" && <><Field label="გადახდილი თანხა · ₾"><input inputMode="decimal" readOnly={paidMode !== "custom"} onFocus={event => event.currentTarget.select()} value={paidMode === "custom" ? draft.paidAmount : moneyText(totals.paid)} onChange={event => patch({ paidAmount: decimalInput(event.target.value) })} placeholder="0" className={input} /></Field><Field label="გადახდის მეთოდი"><select value={draft.paymentMethod} onChange={event => patch({ paymentMethod: event.target.value as OrderFormDraft["paymentMethod"] })} className={input}><option value="CASH">ნაღდი</option><option value="BANK_TRANSFER">გადარიცხვა</option><option value="CARD">ბარათი</option><option value="COURIER">კურიერთან გადახდა</option>{draft.paymentMethod === "UNKNOWN" && <option value="UNKNOWN">მეთოდი უცნობია</option>}</select></Field>{draft.paymentMethod === "BANK_TRANSFER" && <Field label="ბანკი"><BankNameInput value={draft.bankName} onChange={bankName => patch({ bankName })} className={input} /></Field>}</>}
                            </div>
                            <div className="mt-4 rounded-xl bg-background p-3"><h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-text-secondary"><Icon icon="solar:document-text-linear" className="h-4 w-4" />შეჯამება</h4><dl className="space-y-2 text-xs lg:text-sm">{[["პროდუქტები", totals.products], ["კურიერი", totals.courier], ["გადახდილი", totals.paid], [
                                totals.remaining < 0n
                                    ? "დასაბრუნებელი"
                                    : "დარჩენილი",
                                totals.remaining < 0n
                                    ? -totals.remaining
                                    : totals.remaining,
                            ]].map(([label, amount]) => <div key={String(label)} className="flex justify-between gap-2"><dt className="text-text-secondary">{String(label)}</dt><dd className="break-all font-medium tabular-nums">{moneyText(amount as bigint)} ₾</dd></div>)}<div className="flex justify-between gap-2 border-t border-border pt-2 text-base font-semibold"><dt>სულ</dt><dd className="break-all tabular-nums text-success">{moneyText(totals.total)} ₾</dd></div></dl></div>
                        </aside>
                    </div>
                </fieldset>
            </form>
            <footer className="shrink-0 border-t border-border bg-surface px-3 py-3 sm:px-5" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
                {error && <p role="alert" className="mb-2 text-xs text-danger sm:text-sm">{error}</p>}
                {paymentConfirm !== null && !saving && (
                    <div role="alertdialog" aria-label="გადახდის დადასტურება" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-3">
                        <p className="min-w-0 flex-1 text-xs sm:text-sm">
                            დაადასტურეთ, რომ მომხმარებლისგან დამატებით მიიღეთ <b className="tabular-nums">{moneyText(paymentConfirm)} ₾</b>
                            {totals.remaining > 0n ? ` (დარჩება ${moneyText(totals.remaining)} ₾)` : " (შეკვეთა სრულად გადახდილი იქნება)"}. ეს თანხა გადახდების ისტორიაში ჩაიწერება.
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                            <button type="button" onClick={() => setPaymentConfirm(null)} className="h-10 rounded-xl border border-border px-3 text-sm font-medium">უკან</button>
                            <button type="button" autoFocus onClick={() => {
                                const paidNow = moneyCents(draft.paidAmount);
                                if (paidNow === null) return;
                                confirmedPayment.current = `${paidNow}:${draft.paymentMethod}`;
                                (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit();
                            }} className="h-10 rounded-xl bg-success px-3 text-sm font-semibold text-white hover:bg-success-hover">დადასტურება და შენახვა</button>
                        </div>
                    </div>
                )}
                {pending && !saving && <p className="mb-2 text-xs text-text-secondary">იგივე მონაცემები ხელახლა გაიგზავნება. ასლის შენახვაც შეგიძლიათ.</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2"><button type="button" onClick={requestClose} disabled={saving} className="h-11 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-40">გაუქმება</button>{(pending || saving) && <button type="button" onClick={exportDraft} title="მონახაზის ასლის შენახვა" aria-label="მონახაზის ასლის შენახვა" className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-accent"><Icon icon="solar:download-linear" className="h-5 w-5" /></button>}</div>
                    <div className="flex items-center gap-2">{saving && <button type="button" onClick={() => request.current?.abort()} className="h-11 px-2 text-xs text-text-secondary underline">შეაჩერეთ ლოდინი</button>}<button type="submit" form={formId} disabled={
                        saving ||
                        removingProduct ||
                        photosUploading ||
                        (customerBusy && !pending)
                    } className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-success px-4 text-sm font-semibold text-white hover:bg-success-hover disabled:opacity-60"><Icon icon={saving ? "solar:refresh-linear" : "solar:check-circle-linear"} className={`h-5 w-5 ${saving ? "animate-spin" : ""}`} />{saving
                        ? "ინახება…"
                        : photosUploading
                            ? "ფოტო იტვირთება…"
                            : pending
                                ? "ხელახლა ცდა"
                                : "შეკვეთის შენახვა"}</button></div>
                </div>
            </footer>
        </dialog>
        {isOpen && pickerOpen && <OrderInventoryPicker items={draft.items} close={() => setPickerOpen(false)} choose={chooseInventory} />}
    </>;
}
