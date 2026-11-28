import type { ReactNode } from "react";
import {
  CircleCheck,
  CircleX,
  Clock3,
  ScanLine,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export function PageHeader({
  title,
  description,
  eyebrow,
  action,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="ea-page-header">
      <div>
        {eyebrow && <p className="ea-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="ea-page-description">{description}</p>}
      </div>
      {action && <div className="ea-header-action">{action}</div>}
    </header>
  );
}

type Kind = "payment" | "contract" | "maintenance" | "priority" | "room";
type State = {
  label: string;
  tone: "success" | "warning" | "danger" | "info" | "neutral";
  icon: LucideIcon;
};
const statusMaps: Record<Kind, Record<string, State>> = {
  payment: {
    pending: { label: "รอชำระ", tone: "warning", icon: Clock3 },
    paid_pending_review: { label: "รอตรวจสอบ", tone: "info", icon: ScanLine },
    paid: { label: "ชำระแล้ว", tone: "success", icon: CircleCheck },
    rejected: { label: "ถูกปฏิเสธ", tone: "danger", icon: CircleX },
    overdue: { label: "ค้างชำระ", tone: "danger", icon: TriangleAlert },
  },
  contract: {
    active: { label: "ใช้งานอยู่", tone: "success", icon: CircleCheck },
    completed: { label: "สิ้นสุดแล้ว", tone: "neutral", icon: CircleCheck },
    cancelled: { label: "ยกเลิกแล้ว", tone: "danger", icon: CircleX },
  },
  maintenance: {
    pending: { label: "รอรับเรื่อง", tone: "warning", icon: Clock3 },
    in_progress: { label: "กำลังดำเนินการ", tone: "info", icon: Wrench },
    completed: { label: "เสร็จสิ้น", tone: "success", icon: CircleCheck },
  },
  priority: {
    urgent: { label: "เร่งด่วนมาก", tone: "danger", icon: TriangleAlert },
    high: { label: "เร่งด่วน", tone: "danger", icon: TriangleAlert },
    medium: { label: "ปกติ", tone: "warning", icon: Clock3 },
    low: { label: "ไม่เร่งด่วน", tone: "neutral", icon: Clock3 },
  },
  room: {
    available: { label: "ว่าง", tone: "success", icon: CircleCheck },
    occupied: { label: "มีผู้เช่า", tone: "info", icon: CircleCheck },
    cleaning: { label: "ทำความสะอาด", tone: "warning", icon: Clock3 },
    maintenance: { label: "ซ่อมบำรุง", tone: "warning", icon: Wrench },
  },
};

export function StatusBadge({
  status,
  kind = "payment",
}: {
  status: string;
  kind?: Kind;
}) {
  const known = statusMaps[kind][String(status).toLowerCase()];
  const state = known ?? {
    label: status || "ไม่ระบุ",
    tone: "neutral",
    icon: Clock3,
  };
  const Icon = state.icon;
  return (
    <span className={`ea-badge ea-badge-${state.tone}`}>
      <Icon aria-hidden="true" size={14} />
      <span className={known ? "whitespace-nowrap" : undefined}>
        {state.label}
      </span>
    </span>
  );
}
