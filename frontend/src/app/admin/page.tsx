"use client";

import PageState from "@/components/PageState";
import Link from "next/link";
import { uiError } from "@/lib/ui-error";

import { useEffect, useState } from "react";
import RoomMatrix from "@/components/RoomMatrix";
import PaymentTable from "@/components/PaymentTable";
import RevenueChart from "@/components/RevenueChart";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  X,
  Trash2,
  User,
  FileText,
  BedDouble,
  Zap,
  Droplets,
  Phone,
  Plus,
  Wallet,
  Users,
  Wrench,
  ArrowUpRight,
  ScanLine,
  Sparkles,
  ArrowRight,
  Building2,
} from "lucide-react";
import AddRoomForm from "@/components/AddRoomForm";
import Modal from "@/components/Modal";
import ModalAlert from "@/components/ModalAlert";
import { StatusBadge } from "@/components/ui";
import { formatMoney, formatDateOnly } from "@/lib/format";

type Room = {
  _id: string;
  roomNumber: string;
  status: string;
  floor?: number;
  roomType?: string;
  monthlyPrice?: number;
  furniture?: string[];
  amenities?: string[];
  lastMeterReading?: { electric: number; water: number };
  tenantInfo?: { fullName: string; phone: string };
  contractDetails?: { startDate: string; deposit: number };
};
type Summary = {
  stats: {
    monthlyRevenue: number;
    occupancyRate: number;
    pendingMaintenance: number;
    availableRooms: number;
  };
  revenueChart: { month: string; revenue: number }[];
};

export default function AdminDashboard() {
  const [saving, setSaving] = useState(false);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [floors, setFloors] = useState<{ floor: number; rooms: Room[] }[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [newFurniture, setNewFurniture] = useState("");
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [roomsData, summaryData] = await Promise.all([
          fetchWithAuth("/rooms"),
          fetchWithAuth("/dashboard-admin/summary"),
        ]);

        if (Array.isArray(roomsData)) {
          const grouped = roomsData.reduce<Record<string, Room[]>>(
            (acc, room: Room) => {
              const floor = String(room.floor);
              if (!acc[floor]) acc[floor] = [];
              acc[floor].push(room);
              return acc;
            },
            {},
          );

          const formatted = Object.keys(grouped)
            .sort((a, b) => Number(b) - Number(a))
            .map((floor) => ({ floor: Number(floor), rooms: grouped[floor] }));
          setFloors(formatted);
        }
        setSummary(summaryData);
      } catch (error) {
        setLoadError(uiError(error));
        console.error("Dashboard Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleRoomClick = (room: Room) => {
    setNewFurniture("");
    setSelectedRoom(room);
    setIsModalOpen(true);
  };

  // The change is already saved; a failed refresh only leaves older totals.
  const refreshSummary = () => {
    fetchWithAuth("/dashboard-admin/summary")
      .then(setSummary)
      .catch((error) => console.error("Summary Refresh Error:", error));
  };

  const handleRoomCreated = (room: Room) => {
    const floor = Number(room.floor);
    setFloors((previous) => {
      const rooms = [
        ...(previous.find((item) => item.floor === floor)?.rooms ?? []),
        room,
      ].sort((a, b) => (a.roomNumber < b.roomNumber ? -1 : 1));
      return [
        ...previous.filter((item) => item.floor !== floor),
        { floor, rooms },
      ].sort((a, b) => b.floor - a.floor);
    });
    setAddRoomOpen(false);
    setAlertType("success");
    setAlertMessage(`เพิ่มห้อง ${room.roomNumber} แล้ว`);
    setAlertOpen(true);
    refreshSummary();
  };

  const handleDeleteRoom = async () => {
    if (saving || !selectedRoom) return;
    const { _id, roomNumber } = selectedRoom;
    setSaving(true);
    try {
      await fetchWithAuth(`/rooms/${_id}`, { method: "DELETE" });
      setFloors((previous) =>
        previous
          .map((item) => ({
            ...item,
            rooms: item.rooms.filter((room) => room._id !== _id),
          }))
          .filter((item) => item.rooms.length > 0),
      );
      setIsModalOpen(false);
      setAlertType("success");
      setAlertMessage(`ลบห้อง ${roomNumber} แล้ว`);
      refreshSummary();
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error, "ลบห้องไม่สำเร็จ"));
    } finally {
      setSaving(false);
      setConfirmDelete(false);
      setAlertOpen(true);
    }
  };

  // ✅ ฟังก์ชันอัปเดตเฟอร์นิเจอร์ (รักษาข้อมูลเก่าไว้ครบถ้วน)
  const handleUpdateFurniture = async (updatedList: string[]) => {
    if (saving || !selectedRoom) return;
    setSaving(true);
    try {
      const response = await fetchWithAuth(
        `/rooms/${selectedRoom._id}/amenities`,
        {
          method: "PATCH",
          data: {
            amenities: updatedList,
          },
        },
      );

      if (response) {
        // 1. อัปเดตข้อมูลใน Modal (ใช้ ...selectedRoom เพื่อไม่ให้มิเตอร์และสัญญาหาย)
        setSelectedRoom({
          ...selectedRoom,
          furniture: updatedList,
          amenities: updatedList, // อัปเดตทั้งคู่เพื่อความชัวร์
        });

        // 2. อัปเดตข้อมูลใน floors หลัก (ใช้ ...r เพื่อรักษาข้อมูลห้องอื่นๆ)
        setFloors((prevFloors) =>
          prevFloors.map((f) => ({
            ...f,
            rooms: f.rooms.map((r) =>
              r._id === selectedRoom._id
                ? { ...r, furniture: updatedList, amenities: updatedList }
                : r,
            ),
          })),
        );

        setNewFurniture("");
        setAlertType("success");
        setAlertMessage("บันทึกข้อมูลสำเร็จ");
        setAlertOpen(true);
      }
    } catch (error) {
      console.error("Update Error:", error);
      setAlertType("error");
      setAlertMessage(uiError(error, "บันทึกสิ่งอำนวยความสะดวกไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ea-page">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[#686b86]">
            <span
              className="h-2 w-2 rounded-full bg-[#8a84ef]"
              aria-hidden="true"
            />{" "}
            พื้นที่ผู้ดูแล
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#252a4d] sm:text-4xl">
            ศูนย์งานวันนี้<span className="text-[#ef9a6d]">.</span>
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#73758c]">
            เริ่มจากสิ่งที่ต้องดูแล แล้วค่อยไปต่อกับทุกเรื่องของอาคาร
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setAddRoomOpen(true)}
            disabled={loading || !!loadError}
            className="ea-btn ea-btn-secondary"
          >
            <BedDouble size={18} aria-hidden="true" />
            เพิ่มห้อง
          </button>
          <Link href="/admin/Register" className="ea-btn ea-btn-primary">
            <Plus size={18} aria-hidden="true" />
            เพิ่มผู้เช่าใหม่
          </Link>
        </div>
      </header>
      {loadError && <PageState error message={loadError} />}
      <section
        aria-label="ภาพรวมและงานสำคัญ"
        className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]"
      >
        <div className="ea-on-dark relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-[26px] bg-[#292d68] p-6 text-white sm:p-8">
          <div className="relative z-10 max-w-sm sm:max-w-[62%]">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-[#e0dfff]">
              <Sparkles size={14} aria-hidden="true" />
              ทุกวันดีขึ้นได้ ในพื้นที่เดียว
            </span>
            <h2 className="mt-6 text-2xl font-semibold leading-relaxed tracking-tight sm:text-3xl">
              อาคารพร้อมอยู่
              <br />
              ทุกเรื่องพร้อมดูแล
            </h2>
            <p className="mt-3 max-w-64 text-sm leading-6 text-[#c3c4e7]">
              ห้องพัก ผู้เช่า และการเงิน
              <br />
              มองเห็นภาพรวม พร้อมเริ่มงานถัดไป
            </p>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 250 250"
            className="pointer-events-none absolute -right-4 top-8 hidden w-60 opacity-95 min-[500px]:block 2xl:right-3 2xl:w-72"
          >
            <ellipse cx="134" cy="229" rx="107" ry="13" fill="#1e2254" />
            <path d="M65 63 153 29l62 36v151l-89 24-61-35Z" fill="#5b58ad" />
            <path d="m65 63 61 38v139l-61-35Z" fill="#7670d6" />
            <path d="m126 101 89-36v151l-89 24Z" fill="#e9e6ff" />
            <path d="m65 63 88-34 62 36-89 36Z" fill="#a49af2" />
            {[0, 1, 2].map((row) =>
              [0, 1, 2].map((col) => (
                <path
                  key={`${row}-${col}`}
                  d={`M${140 + col * 23} ${109 + row * 32 - col * 9}l14-5v20l-14 5Z`}
                  fill={row === 1 && col === 1 ? "#f5bc79" : "#8581bc"}
                />
              )),
            )}
            <path
              d="m86 103 19 11v22l-19-11Zm0 40 19 11v22l-19-11Z"
              fill="#bcb2fd"
            />
            <path d="m163 203 21-8v32l-21 6Z" fill="#575382" />
            <circle cx="45" cy="190" r="21" fill="#a7c9aa" />
            <path d="M45 193v34" stroke="#707b69" strokeWidth="5" />
            <path
              d="M203 31v19m-9-10h19M42 89v13m-6-6h13"
              stroke="#f4c397"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <div className="relative z-10 mt-8 grid max-w-lg grid-cols-[minmax(0,1fr)_auto] items-end gap-4 border-t border-white/15 pt-5">
            <div>
              <p className="flex items-center gap-2 text-sm text-[#c3c4e7]">
                <Wallet size={16} aria-hidden="true" />
                รายรับเดือนนี้
              </p>
              <p className="mt-2 break-words text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                {summary ? formatMoney(summary.stats.monthlyRevenue) : "—"}
              </p>
            </div>
            <Link
              href="/admin/reports"
              aria-label="ดูรายงานรายรับ"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white text-[#4842ae] hover:bg-[#ecebff]"
            >
              <ArrowUpRight size={23} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="grid gap-3" aria-label="ทางลัดงานที่ต้องดูแล">
          <a
            href="#payment-queue"
            className="group flex min-w-0 items-center gap-4 rounded-[22px] border border-[#e7ddff] bg-[#eee9ff] p-5 transition-colors hover:border-[#c3adef]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#7153b6]">
              <ScanLine size={23} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#4a386d]">
                ตรวจหลักฐานการชำระเงิน
              </p>
              <p className="mt-1 text-xs text-[#685a7d]">
                รายการที่ส่งสลิปเข้ามาแล้ว
              </p>
            </div>
            <span className="text-3xl font-semibold tabular-nums text-[#57427d]">
              {reviewCount ?? "—"}
            </span>
            <ArrowUpRight
              size={17}
              aria-hidden="true"
              className="text-[#89799d]"
            />
          </a>
          <Link
            href="/admin/maintenance"
            className="group flex min-w-0 items-center gap-4 rounded-[22px] border border-[#f3dfcd] bg-[#fff0e2] p-5 hover:border-[#e9c4a5]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#b77840]">
              <Wrench size={23} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#744f30]">
                ติดตามงานแจ้งซ่อม
              </p>
              <p className="mt-1 text-xs text-[#826149]">
                งานที่ยังรอการดำเนินการ
              </p>
            </div>
            <span className="text-3xl font-semibold tabular-nums text-[#93673e]">
              {summary?.stats.pendingMaintenance ?? "—"}
            </span>
            <ArrowUpRight
              size={17}
              aria-hidden="true"
              className="text-[#aa8767]"
            />
          </Link>
          <Link
            href="/admin/billing"
            className="group flex min-w-0 items-center gap-4 rounded-[22px] border border-[#cfe6de] bg-[#e7f3ed] p-5 hover:border-[#acd2c2]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#478069]">
              <FileText size={23} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#3d6856]">
                ออกบิลประจำเดือน
              </p>
              <p className="mt-1 text-xs text-[#526f60]">
                บันทึกมิเตอร์และสรุปค่าใช้จ่าย
              </p>
            </div>
            <ArrowRight
              size={22}
              aria-hidden="true"
              className="text-[#56816b]"
            />
          </Link>
        </div>
      </section>
      <section
        aria-label="สถานะอาคาร"
        className="grid grid-cols-2 gap-4 rounded-[22px] border border-[#e4e5f0] bg-white p-5 sm:grid-cols-3 sm:p-6"
      >
        {[
          {
            label: "อัตราการเข้าพัก",
            value: summary ? `${summary.stats.occupancyRate}%` : "—",
            icon: Users,
            color: "bg-[#eeedff] text-[#6258c0]",
          },
          {
            label: "ห้องว่างพร้อมดูแล",
            value: summary?.stats.availableRooms ?? "—",
            icon: BedDouble,
            color: "bg-[#e8f4ee] text-[#51876c]",
          },
          {
            label: "ห้องพักทั้งหมด",
            value:
              loading || loadError
                ? "—"
                : floors.reduce(
                    (total, floor) => total + floor.rooms.length,
                    0,
                  ),
            icon: Building2,
            color: "bg-[#fff0e4] text-[#ad7d51]",
          },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex min-w-0 items-center gap-3">
            <span
              className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:flex ${color}`}
            >
              <Icon size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs leading-5 text-[#686d84]">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#343759]">
                {value}
              </p>
            </div>
          </div>
        ))}
      </section>
      <div id="payment-queue" className="scroll-mt-6">
        <PaymentTable onCountChange={setReviewCount} />
      </div>
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {loading ? (
            <div
              role="status"
              className="ea-panel py-12 text-center text-sm text-slate-500"
            >
              กำลังโหลดห้องพัก…
            </div>
          ) : loadError ? null : floors.length === 0 ? (
            <PageState message="ยังไม่มีข้อมูลห้องพัก" />
          ) : (
            <RoomMatrix floors={floors} onRoomClick={handleRoomClick} />
          )}
        </div>
        <RevenueChart data={summary?.revenueChart || []} />
      </div>

      {addRoomOpen && (
        <Modal
          isOpen
          label="เพิ่มห้องพัก"
          panelClassName="max-w-2xl p-5 sm:p-7"
          onClose={() => {
            if (!saving) setAddRoomOpen(false);
          }}
        >
          <AddRoomForm<Room>
            saving={saving}
            onSavingChange={setSaving}
            onCreated={handleRoomCreated}
            onCancel={() => setAddRoomOpen(false)}
          />
        </Modal>
      )}

      {/* --- Modal รายละเอียดห้องพัก --- */}
      {isModalOpen && selectedRoom && (
        <Modal
          panelClassName="max-w-2xl p-0"
          isOpen={isModalOpen}
          onClose={() => {
            if (!saving) setIsModalOpen(false);
          }}
        >
          <div className="w-full bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 p-5 pr-14 sm:p-6 sm:pr-14">
              <div>
                <h3 className="text-2xl font-semibold text-slate-900">
                  ห้อง {selectedRoom.roomNumber}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedRoom.roomType || "ห้องมาตรฐาน"} · ชั้น{" "}
                  {selectedRoom.floor}
                </p>
              </div>
              <StatusBadge status={selectedRoom.status} kind="room" />
            </div>

            <div className="p-4 sm:p-8 space-y-6 custom-scrollbar">
              {/* ราคาเช่า */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-5">
                <div>
                  <p className="text-sm font-medium text-slate-600">
                    ราคาเช่ารายเดือน
                  </p>
                  <p className="ea-amount mt-2 text-3xl text-slate-900">
                    {formatMoney(selectedRoom.monthlyPrice)}
                  </p>
                </div>
                <div className="text-sm text-blue-700">ต่อเดือน</div>
              </div>

              {/* มิเตอร์น้ำไฟ (ข้อมูลจะไม่หายแล้ว) */}
              {selectedRoom.lastMeterReading && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 flex items-center gap-3">
                    <div className="bg-amber-500 p-2 rounded-xl text-white">
                      <Zap size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-600 leading-none mb-1">
                        ไฟฟ้าล่าสุด
                      </p>
                      <p className="text-lg font-semibold text-slate-700">
                        {selectedRoom.lastMeterReading.electric} หน่วย
                      </p>
                    </div>
                  </div>
                  <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 flex items-center gap-3">
                    <div className="bg-blue-500 p-2 rounded-xl text-white">
                      <Droplets size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-blue-600 leading-none mb-1">
                        ประปาล่าสุด
                      </p>
                      <p className="text-lg font-semibold text-slate-700">
                        {selectedRoom.lastMeterReading.water} หน่วย
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ข้อมูลผู้เช่า */}
              {selectedRoom.tenantInfo && (
                <div className="bg-indigo-50 p-5 rounded-2xl border border-indigo-100 flex items-center gap-4 shadow-sm">
                  <div className="bg-indigo-600 p-3 rounded-2xl text-white shadow-lg">
                    <User size={24} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-indigo-600">
                      ข้อมูลผู้เช่า
                    </p>
                    <p className="font-semibold text-indigo-900 text-xl leading-tight">
                      {selectedRoom.tenantInfo.fullName}
                    </p>
                    <p className="text-xs text-indigo-600 font-bold">
                      <Phone size={10} className="inline mr-1" />{" "}
                      {selectedRoom.tenantInfo.phone}
                    </p>
                  </div>
                </div>
              )}

              {/* สัญญาเช่า */}
              {selectedRoom.contractDetails && (
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <p className="text-xs font-semibold text-rose-700 flex items-center gap-2 px-1">
                    <FileText size={14} /> รายละเอียดสัญญา
                  </p>
                  <div className="border-2 border-rose-100 p-6 rounded-2xl grid grid-cols-2 gap-6 bg-rose-50/20">
                    <div>
                      <p className="text-xs text-slate-500 mb-1 font-bold">
                        เริ่มสัญญา
                      </p>
                      <p className="text-sm font-semibold text-slate-700">
                        {formatDateOnly(selectedRoom.contractDetails.startDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1 font-bold">
                        มัดจำ
                      </p>
                      <p className="text-lg font-semibold text-rose-600">
                        {formatMoney(selectedRoom.contractDetails.deposit)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ส่วนจัดการเฟอร์นิเจอร์ */}
              <div className="space-y-4">
                <p className="text-xs font-semibold text-slate-500 flex items-center gap-2 px-1">
                  <BedDouble size={14} /> สิ่งอำนวยความสะดวก
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFurniture}
                    onChange={(e) => setNewFurniture(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newFurniture.trim()) {
                        handleUpdateFurniture([
                          ...(selectedRoom.furniture || []),
                          newFurniture.trim(),
                        ]);
                      }
                    }}
                    placeholder="เพิ่มรายการ..."
                    aria-label="ชื่อสิ่งอำนวยความสะดวก"
                    disabled={saving}
                    className="ea-field min-w-0 flex-1"
                  />
                  <button
                    disabled={saving}
                    aria-label="เพิ่มสิ่งอำนวยความสะดวก"
                    onClick={() => {
                      if (newFurniture.trim()) {
                        handleUpdateFurniture([
                          ...(selectedRoom.furniture || []),
                          newFurniture.trim(),
                        ]);
                      }
                    }}
                    className="ea-btn ea-btn-primary"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(selectedRoom.furniture || []).map(
                    (item: string, i: number) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 text-xs rounded-2xl font-semibold border border-slate-200"
                      >
                        {item}
                        <button
                          disabled={saving}
                          aria-label={`ลบ ${item}`}
                          onClick={() => {
                            const newList = (
                              selectedRoom.furniture || []
                            ).filter((_, idx) => idx !== i);
                            handleUpdateFurniture(newList);
                          }}
                          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ),
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                <p
                  id="delete-room-help"
                  className="ea-help min-w-0 flex-1 basis-56"
                >
                  {selectedRoom.status === "occupied"
                    ? "ห้องนี้มีผู้เช่าอยู่ จึงลบไม่ได้"
                    : "ลบได้เฉพาะห้องที่ไม่เคยมีสัญญา บิล หรืองานแจ้งซ่อม"}
                </p>
                <button
                  type="button"
                  disabled={saving || selectedRoom.status === "occupied"}
                  aria-describedby="delete-room-help"
                  onClick={() => setConfirmDelete(true)}
                  className="ea-btn ea-btn-danger"
                >
                  <Trash2 size={17} aria-hidden="true" />
                  ลบห้อง
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
      <ModalAlert
        open={confirmDelete}
        title="ยืนยันการลบห้อง"
        message={`ลบห้อง ${selectedRoom?.roomNumber ?? ""} ถาวร ลบแล้วกู้คืนไม่ได้`}
        onConfirm={handleDeleteRoom}
        onClose={() => setConfirmDelete(false)}
      />
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => setAlertOpen(false)}
      />
    </div>
  );
}
