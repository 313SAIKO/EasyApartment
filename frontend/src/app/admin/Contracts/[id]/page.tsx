"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Pencil,
  Trash2,
  Save,
  FileText,
  User,
  DoorOpen,
  CalendarDays,
  ArrowLeft,
  X,
} from "lucide-react";
import PageState from "@/components/PageState";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatMoney, formatDateOnly, formatDateTime } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";

// ✅ import service functions
import {
  getContractById,
  updateContract,
  deleteContract,
} from "@/services/contracts.service";

export default function ContractDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [savedContract, setSavedContract] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [contract, setContract] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [modalMessage, setModalMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<null | (() => void)>(null);

  // ✅ ใช้ service แทน fetch ตรงๆ
  useEffect(() => {
    const fetchContract = async () => {
      try {
        if (!id) return;
        const data = await getContractById(id as string);
        setContract(data);
        setSavedContract(data);
        setIsEditing(
          new URLSearchParams(window.location.search).get("edit") === "true",
        );
      } catch (err) {
        setLoadError(uiError(err, "โหลดสัญญาไม่สำเร็จ"));
      } finally {
        setLoading(false);
      }
    };

    fetchContract();
  }, [id]);

  const handleChange = (e: any) => {
    const { name, value } = e.target;

    if (name === "deposit") {
      setContract((prev: any) => ({
        ...prev,
        financials: {
          ...prev.financials,
          deposit: Number(value),
        },
      }));
      return;
    }

    setContract((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleUpdate = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await updateContract(id as string, {
        startDate: contract.startDate,
        endDate: contract.endDate,
        status: contract.status,
        financials: {
          deposit: Number(contract.financials?.deposit ?? 0),
          advancePayment: Number(contract.financials?.advancePayment ?? 0),
        },
      });

      setContract(updated);
      setSavedContract(updated);
      setIsEditing(false);
      setModalType("success");
      setModalMessage("อัปเดตสัญญาสำเร็จ");
      setConfirmAction(null);
      setModalOpen(true);
    } catch (err: any) {
      console.error("Update error:", err);

      setModalType("error");
      setModalMessage(uiError(err, "อัปเดตสัญญาไม่สำเร็จ"));
      setConfirmAction(null);
      setModalOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setModalType("info");
    setModalMessage("คุณแน่ใจหรือไม่ว่าต้องการยกเลิกสัญญานี้?");
    setConfirmAction(() => async () => {
      try {
        await deleteContract(id as string);
        setModalType("success");
        setModalMessage("ยกเลิกสัญญาสำเร็จ");
        setConfirmAction(null);
        setModalOpen(true);
        router.push("/admin/Contracts");
      } catch (err) {
        setModalType("error");
        setModalMessage(uiError(err, "ยกเลิกสัญญาไม่สำเร็จ"));
        setConfirmAction(null);
        setModalOpen(true);
      }
    });
    setModalOpen(true);
    return;
  };

  if (loading) return <PageState message="กำลังโหลดสัญญา..." />;

  if (loadError) return <PageState message={loadError} error />;

  if (!contract) return <PageState message="ไม่พบข้อมูลสัญญา" />;

  return (
    <div className="ea-page">
      <PageHeader
        eyebrow="สัญญาเช่า"
        title="รายละเอียดสัญญา"
        description="ข้อมูลผู้เช่า ห้องพัก และเงื่อนไขสัญญาในที่เดียว"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/admin/Contracts")}
              className="ea-btn ea-btn-secondary"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              กลับรายการ
            </button>
            <StatusBadge status={contract.status} kind="contract" />
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="ea-btn ea-btn-primary"
              >
                <Pencil size={16} aria-hidden="true" />
                แก้ไข
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setContract(savedContract);
                    setIsEditing(false);
                  }}
                  className="ea-btn ea-btn-secondary"
                >
                  <X size={16} aria-hidden="true" />
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleUpdate}
                  className="ea-btn ea-btn-primary"
                >
                  <Save size={16} aria-hidden="true" />
                  บันทึก
                </button>
              </>
            )}
            <button
              type="button"
              disabled={saving || contract.status === "cancelled"}
              onClick={handleDelete}
              className="ea-btn ea-btn-danger"
            >
              <Trash2 size={16} aria-hidden="true" />
              ยกเลิกสัญญา
            </button>
          </div>
        }
      />

      {/* ─── Page Body ─── */}
      <div className="mx-auto w-full max-w-5xl space-y-5">
        {/* ─── Section: Contract Info ─── */}
        <SectionCard icon={<FileText size={16} />} title="ข้อมูลสัญญา">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <InfoField label="รหัสสัญญา" value={contract._id} mono />
            <InfoField
              label="ประเภทสัญญา"
              value={
                contract.type === "monthly"
                  ? "รายเดือน"
                  : contract.type === "yearly"
                    ? "รายปี"
                    : contract.type
              }
            />
            <InfoField
              label="วันที่สร้าง"
              value={formatDateTime(contract.createdAt)}
            />
          </div>
        </SectionCard>

        {/* ─── Section: Tenant Info ─── */}
        <SectionCard icon={<User size={16} />} title="ข้อมูลผู้เช่า">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InfoField
              label="ชื่อ-นามสกุล"
              value={contract.tenantId?.profile?.fullName}
            />
            <InfoField label="อีเมล" value={contract.tenantId?.email} />
            <InfoField
              label="เบอร์โทร"
              value={contract.tenantId?.profile?.phone}
            />
            <InfoField
              label="เลขบัตรประชาชน"
              value={contract.tenantId?.profile?.idCardNumber}
              mono
            />
            <InfoField
              label="วันเกิด"
              value={
                contract.tenantId?.profile?.birthDate
                  ? formatDateOnly(contract.tenantId.profile.birthDate)
                  : "—"
              }
            />
          </div>
        </SectionCard>

        {/* ─── Section: Room Info ─── */}
        <SectionCard icon={<DoorOpen size={16} />} title="ข้อมูลห้องพัก">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <InfoField
              label="หมายเลขห้อง"
              value={contract.roomId?.roomNumber}
              highlight
            />
            <InfoField label="ชั้น" value={contract.roomId?.floor} />
            <InfoField label="ประเภทห้อง" value={contract.roomId?.roomType} />
            <InfoField
              label="ราคา"
              value={formatMoney(contract.roomId?.prices)}
            />
            <div>
              <p className="ea-help mb-2">สถานะห้อง</p>
              <StatusBadge
                status={contract.roomId?.status || "unknown"}
                kind="room"
              />
            </div>
            <InfoField
              label="สิ่งอำนวยความสะดวก"
              value={contract.roomId?.amenities?.join(", ")}
            />
            <InfoField
              label="มิเตอร์น้ำล่าสุด"
              value={contract.roomId?.lastMeterReading?.water}
            />
            <InfoField
              label="มิเตอร์ไฟล่าสุด"
              value={contract.roomId?.lastMeterReading?.electric}
            />
          </div>
        </SectionCard>

        {/* ─── Section: Editable Fields ─── */}
        <SectionCard
          icon={<CalendarDays size={16} />}
          title="ช่วงเวลาสัญญาและการเงิน"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Start Date */}
            <div className="space-y-1.5">
              <label htmlFor="contract-startDate" className="ea-label">
                วันเริ่มสัญญา
              </label>
              <input
                type="date"
                id="contract-startDate"
                name="startDate"
                value={contract.startDate?.split("T")[0] || ""}
                disabled={!isEditing || saving}
                onChange={handleChange}
                className={inputClass(isEditing)}
              />
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <label htmlFor="contract-endDate" className="ea-label">
                วันสิ้นสุดสัญญา
              </label>
              <input
                type="date"
                id="contract-endDate"
                name="endDate"
                value={contract.endDate?.split("T")[0] || ""}
                disabled={!isEditing || saving}
                onChange={handleChange}
                className={inputClass(isEditing)}
              />
            </div>

            {/* Deposit */}
            <div className="space-y-1.5">
              <label htmlFor="contract-deposit" className="ea-label">
                เงินมัดจำ (บาท)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">
                  ฿
                </span>
                <input
                  type="number"
                  id="contract-deposit"
                  name="deposit"
                  value={contract.financials?.deposit ?? 0}
                  disabled={!isEditing || saving}
                  onChange={handleChange}
                  className={`${inputClass(isEditing)} pl-7`}
                />
              </div>
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <label htmlFor="contract-status" className="ea-label">
                สถานะสัญญา
              </label>
              <select
                id="contract-status"
                name="status"
                value={contract.status}
                disabled={!isEditing || saving}
                onChange={handleChange}
                className={inputClass(isEditing)}
              >
                <option value="active">ใช้งานอยู่</option>
                <option value="completed">ครบกำหนด</option>
                <option value="cancelled">ยกเลิกแล้ว</option>
              </select>
            </div>
          </div>

          {isEditing && (
            <div className="mt-5 pt-5 border-t border-slate-100 flex justify-end gap-3">
              <button
                disabled={saving}
                onClick={() => {
                  setContract(savedContract);
                  setIsEditing(false);
                }}
                className="ea-btn ea-btn-secondary"
              >
                ยกเลิก
              </button>
              <button
                disabled={saving}
                onClick={handleUpdate}
                className="ea-btn ea-btn-primary"
              >
                <Save size={14} /> บันทึกการเปลี่ยนแปลง
              </button>
            </div>
          )}
        </SectionCard>
      </div>
      <ModalAlert
        open={modalOpen}
        type={modalType}
        message={modalMessage}
        onClose={() => {
          setModalOpen(false);
          setConfirmAction(null);
        }}
        onConfirm={confirmAction ?? undefined}
      />
    </div>
  );
}

/* ─────────────────────────────────────────── */
/*  Helper: input class                        */
/* ─────────────────────────────────────────── */
function inputClass(isEditing: boolean) {
  return [
    "ea-field",
    isEditing
      ? "border-slate-300 bg-white text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
      : "border-slate-200 bg-slate-50 text-slate-700 cursor-default",
  ].join(" ");
}

/* ─────────────────────────────────────────── */
/*  Subcomponent: SectionCard                  */
/* ─────────────────────────────────────────── */
function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="ea-panel">
      <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="text-slate-400">{icon}</span>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      </div>
      <div>{children}</div>
    </section>
  );
}

/* ─────────────────────────────────────────── */
/*  Subcomponent: InfoField                    */
/* ─────────────────────────────────────────── */
function InfoField({
  label,
  value,
  mono = false,
  highlight = false,
}: {
  label: string;
  value?: string | number | null;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p className="ea-help">{label}</p>
      <p
        className={[
          "text-sm break-words min-w-0",
          mono
            ? "font-mono text-slate-600 text-xs bg-slate-100 px-2 py-1 rounded-md inline-block"
            : "",
          highlight
            ? "text-lg font-bold text-slate-800"
            : "text-slate-700 font-medium",
          value == null || value === "" ? "text-slate-500" : "",
        ].join(" ")}
      >
        {value ?? "—"}
      </p>
    </div>
  );
}
