"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import PageState from "@/components/PageState";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";
import { Droplets, House, Receipt, Zap } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { formatBillingPeriod, formatMoney } from "@/lib/format";

export default function BillingPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [contracts, setContracts] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");

  const currentRoom = contracts.find((c) => c.roomId?._id === selectedRoomId);

  // ----- DTO FIELDS (อ้างอิง create-invoice.dto ฝั่ง BE) -----

  const rent = Number(currentRoom?.roomId?.prices || 0);

  const [waterCurrent, setWaterCurrent] = useState<string>("");

  const [electricCurrent, setElectricCurrent] = useState<string>("");

  const [serviceFee, setServiceFee] = useState(0);

  const [billingPeriod, setBillingPeriod] = useState("");
  const [contractId, setContractId] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"success" | "error">("success");
  const [modalMessage, setModalMessage] = useState("");

  useEffect(() => {
    const fetchContracts: () => Promise<void> = async () => {
      try {
        const res = await api.get("/contracts");

        const activeContracts = res.data.filter(
          (c: any) => c.status === "active",
        );

        setContracts(activeContracts);

        if (activeContracts.length > 0) {
          setSelectedRoomId(activeContracts[0].roomId._id);
          setContractId(activeContracts[0]._id);
        }
      } catch (err) {
        setLoadError(uiError(err, "โหลดข้อมูลห้องไม่สำเร็จ"));
      } finally {
        setLoading(false);
      }
    };

    fetchContracts();
  }, []);

  const previousWater = Number(
    currentRoom?.roomId?.lastMeterReading?.water || 0,
  );
  const waterUsedRaw = Number(waterCurrent || 0) - previousWater;
  const waterUsed = waterUsedRaw > 0 ? waterUsedRaw : 0;

  const previousElectric = Number(
    currentRoom?.roomId?.lastMeterReading?.electric || 0,
  );
  const electricUsedRaw = Number(electricCurrent || 0) - previousElectric;
  const electricUsed = electricUsedRaw > 0 ? electricUsedRaw : 0;

  const grandTotal =
    Number(rent) + Number(serviceFee) + waterUsed * 10 + electricUsed * 8;

  // ✅ แก้ไขส่วนนี้: ส่งเฉพาะฟิลด์ที่ Backend อนุญาต (ตัดฟิลด์ที่เกินออก)
  const handleCreateInvoice = async () => {
    if (saving) return;
    if (
      !contractId ||
      !billingPeriod ||
      !waterCurrent ||
      !electricCurrent ||
      Number(waterCurrent) < previousWater ||
      Number(electricCurrent) < previousElectric ||
      serviceFee < 0
    ) {
      setModalType("error");
      setModalMessage(
        "กรุณาเลือกห้องและรอบบิล กรอกมิเตอร์ไม่น้อยกว่าครั้งก่อน และค่าบริการไม่ติดลบ",
      );
      setModalOpen(true);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        contractId,
        billingPeriod,
        meters: {
          water: {
            current: Number(waterCurrent || 0),
          },
          electric: {
            current: Number(electricCurrent || 0),
          },
        },
        amounts: {
          rent: Number(rent),
          serviceFee: Number(serviceFee || 0),
          // ❌ ห้ามส่ง waterTotal, electricTotal, grandTotal มาที่นี่ เพราะ DTO ไม่รองรับ
        },
      };

      const res = await api.post("/invoices", payload);

      setContracts((items) =>
        items.map((contract) =>
          contract._id === contractId
            ? { ...contract, roomId: res.data.roomId }
            : contract,
        ),
      );

      setModalType("success");
      setModalMessage("สร้างใบแจ้งหนี้สำเร็จ");
      setModalOpen(true);

      // reset meter inputs after success
      setWaterCurrent("");
      setElectricCurrent("");
      setServiceFee(0);
    } catch (error: any) {
      console.error("Create invoice failed:", error.response?.data || error);
      setModalType("error");
      setModalMessage(uiError(error, "สร้างใบแจ้งหนี้ไม่สำเร็จ"));
      setModalOpen(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageState message="กำลังโหลดข้อมูลห้อง..." />;
  if (loadError) return <PageState message={loadError} error />;
  if (!contracts.length)
    return (
      <PageState message="ยังไม่มีห้องที่มีสัญญาใช้งาน กรุณาลงทะเบียนผู้เช่าและสร้างสัญญาก่อนออกใบแจ้งหนี้" />
    );

  return (
    <div className="ea-page">
      <PageHeader
        eyebrow="การเงิน"
        title="สร้างใบแจ้งหนี้"
        description="เลือกห้องและรอบบิล บันทึกมิเตอร์ แล้วตรวจสอบค่าใช้จ่ายก่อนสร้างใบแจ้งหนี้"
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section className="ea-panel" aria-labelledby="billing-room-title">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <House size={20} aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="billing-room-title"
                  className="text-base font-semibold text-slate-900"
                >
                  ห้องและผู้เช่า
                </h2>
                <p className="ea-help">แสดงเฉพาะห้องที่มีสัญญาใช้งาน</p>
              </div>
            </div>
            <div className="ea-form-grid">
              <div>
                <label htmlFor="billing-room" className="ea-label">
                  เลือกห้อง
                </label>
                <select
                  id="billing-room"
                  value={selectedRoomId}
                  disabled={saving}
                  onChange={(e) => {
                    const roomId = e.target.value;
                    setSelectedRoomId(roomId);
                    setWaterCurrent("");
                    setElectricCurrent("");
                    const found = contracts.find(
                      (c) => c.roomId._id === roomId,
                    );
                    if (found) setContractId(found._id);
                  }}
                  className="ea-field"
                >
                  {contracts.map((contract) => (
                    <option
                      key={contract.roomId._id}
                      value={contract.roomId._id}
                    >
                      ห้อง {contract.roomId.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="billing-period" className="ea-label">
                  รอบเก็บเงิน
                </label>
                <input
                  id="billing-period"
                  type="month"
                  value={billingPeriod}
                  disabled={saving}
                  onChange={(e) => setBillingPeriod(e.target.value)}
                  className="ea-field"
                />
              </div>
            </div>
            <dl className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="ea-help">ผู้เช่า</dt>
                <dd className="mt-1 break-words text-sm font-medium text-slate-900">
                  {currentRoom?.tenantId?.profile?.fullName || "—"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="ea-help">อีเมล</dt>
                <dd className="mt-1 break-all text-sm text-slate-700">
                  {currentRoom?.tenantId?.email || "—"}
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="billing-meters-title">
            <div className="mb-4">
              <h2
                id="billing-meters-title"
                className="text-base font-semibold text-slate-900"
              >
                บันทึกมิเตอร์
              </h2>
              <p className="ea-help mt-1">
                กรอกเลขมิเตอร์ล่าสุด ระบบจะคำนวณจำนวนหน่วยและค่าใช้จ่ายให้
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="ea-panel">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                    <Droplets
                      size={19}
                      className="text-blue-600"
                      aria-hidden="true"
                    />
                    ค่าน้ำ
                  </h3>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
                    10 บาท / หน่วย
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="water-previous" className="ea-label">
                      มิเตอร์ครั้งก่อน
                    </label>
                    <input
                      id="water-previous"
                      type="number"
                      value={previousWater}
                      disabled
                      className="ea-field tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="water-current" className="ea-label">
                      มิเตอร์ล่าสุด
                    </label>
                    <input
                      id="water-current"
                      type="number"
                      min={previousWater}
                      value={waterCurrent}
                      disabled={saving}
                      onChange={(e) => setWaterCurrent(e.target.value)}
                      aria-describedby="water-meter-help"
                      className="ea-field tabular-nums"
                    />
                  </div>
                </div>
                <p id="water-meter-help" className="ea-help mt-2">
                  ต้องไม่น้อยกว่า {previousWater.toLocaleString("th-TH")}
                </p>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-sm text-slate-600">
                    ใช้ {waterUsed.toLocaleString("th-TH")} หน่วย
                  </span>
                  <span className="text-lg font-semibold tabular-nums text-slate-900">
                    {formatMoney(waterUsed * 10)}
                  </span>
                </div>
              </div>
              <div className="ea-panel">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                    <Zap
                      size={19}
                      className="text-amber-600"
                      aria-hidden="true"
                    />
                    ค่าไฟ
                  </h3>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                    8 บาท / หน่วย
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="electric-previous" className="ea-label">
                      มิเตอร์ครั้งก่อน
                    </label>
                    <input
                      id="electric-previous"
                      type="number"
                      value={previousElectric}
                      disabled
                      className="ea-field tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="electric-current" className="ea-label">
                      มิเตอร์ล่าสุด
                    </label>
                    <input
                      id="electric-current"
                      type="number"
                      min={previousElectric}
                      value={electricCurrent}
                      disabled={saving}
                      onChange={(e) => setElectricCurrent(e.target.value)}
                      aria-describedby="electric-meter-help"
                      className="ea-field tabular-nums"
                    />
                  </div>
                </div>
                <p id="electric-meter-help" className="ea-help mt-2">
                  ต้องไม่น้อยกว่า {previousElectric.toLocaleString("th-TH")}
                </p>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-sm text-slate-600">
                    ใช้ {electricUsed.toLocaleString("th-TH")} หน่วย
                  </span>
                  <span className="text-lg font-semibold tabular-nums text-slate-900">
                    {formatMoney(electricUsed * 8)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="ea-panel" aria-labelledby="billing-fees-title">
            <h2
              id="billing-fees-title"
              className="mb-5 text-base font-semibold text-slate-900"
            >
              ค่าเช่าและค่าบริการ
            </h2>
            <div className="ea-form-grid">
              <div>
                <label htmlFor="billing-rent" className="ea-label">
                  ค่าเช่าห้อง (บาท)
                </label>
                <input
                  id="billing-rent"
                  type="number"
                  value={rent}
                  disabled
                  className="ea-field tabular-nums"
                />
                <p className="ea-help mt-2">อ้างอิงจากข้อมูลห้อง</p>
              </div>
              <div>
                <label htmlFor="billing-service-fee" className="ea-label">
                  ค่าบริการอื่น ๆ (บาท)
                </label>
                <input
                  id="billing-service-fee"
                  type="number"
                  min="0"
                  value={serviceFee}
                  disabled={saving}
                  onChange={(e) => setServiceFee(Number(e.target.value))}
                  className="ea-field tabular-nums"
                />
                <p className="ea-help mt-2">
                  กรอก 0 หากไม่มีค่าใช้จ่ายเพิ่มเติม
                </p>
              </div>
            </div>
          </section>
        </div>

        <aside
          className="ea-panel xl:sticky xl:top-6"
          aria-labelledby="billing-summary-title"
        >
          <div className="mb-5 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Receipt size={20} aria-hidden="true" />
            </span>
            <div>
              <h2
                id="billing-summary-title"
                className="text-base font-semibold text-slate-900"
              >
                สรุปใบแจ้งหนี้
              </h2>
              <p className="ea-help">
                ห้อง {currentRoom?.roomId?.roomNumber || "—"}
              </p>
            </div>
          </div>
          <div className="mb-5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            {billingPeriod
              ? formatBillingPeriod(billingPeriod)
              : "กรุณาเลือกรอบบิล"}
          </div>
          <dl className="space-y-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-600">ค่าเช่าห้อง</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatMoney(rent)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-600">ค่าน้ำ</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatMoney(waterUsed * 10)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-600">ค่าไฟ</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatMoney(electricUsed * 8)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-600">ค่าบริการอื่น ๆ</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatMoney(serviceFee)}
              </dd>
            </div>
          </dl>
          <div
            className="mt-5 rounded-xl bg-slate-900 p-4 text-white"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="text-sm text-slate-300">ยอดรวมทั้งหมด</p>
            <p className="mt-2 break-words text-3xl font-semibold tabular-nums">
              {formatMoney(grandTotal)}
            </p>
          </div>
          <p className="ea-help my-4">
            ตรวจสอบห้อง รอบบิล และเลขมิเตอร์ให้ถูกต้องก่อนสร้างใบแจ้งหนี้
          </p>
          <button
            disabled={saving}
            onClick={handleCreateInvoice}
            className="ea-btn ea-btn-primary w-full"
            aria-busy={saving}
          >
            <Receipt size={18} aria-hidden="true" />
            {saving ? "กำลังสร้างใบแจ้งหนี้..." : "สร้างใบแจ้งหนี้"}
          </button>
        </aside>
      </div>
      <ModalAlert
        open={modalOpen}
        type={modalType}
        message={modalMessage}
        duration={5000}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
