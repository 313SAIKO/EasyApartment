"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Building2,
  DoorOpen,
  Layers3,
  RotateCcw,
  Search,
  SearchX,
} from "lucide-react";
import { formatMoney } from "@/lib/format";

type Room = {
  _id: string;
  roomNumber: string;
  status: string;
  monthlyPrice?: number;
  roomType?: string;
};
type Floor = { floor: number; rooms: Room[] };
const statuses = [
  { value: "all", label: "ทั้งหมด" },
  { value: "available", label: "ว่าง" },
  { value: "occupied", label: "มีผู้เช่า" },
  { value: "cleaning", label: "ทำความสะอาด" },
  { value: "maintenance", label: "ซ่อมบำรุง" },
];
const tones: Record<
  string,
  { strip: string; icon: string; text: string; dot: string }
> = {
  available: {
    strip: "bg-emerald-400",
    icon: "bg-emerald-50 text-emerald-700",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
  },
  occupied: {
    strip: "bg-[#7772ed]",
    icon: "bg-[#efedff] text-[#514ac0]",
    text: "text-[#514ac0]",
    dot: "bg-[#7772ed]",
  },
  cleaning: {
    strip: "bg-amber-400",
    icon: "bg-amber-50 text-amber-800",
    text: "text-amber-800",
    dot: "bg-amber-500",
  },
  maintenance: {
    strip: "bg-[#ef9c78]",
    icon: "bg-[#fff1e9] text-[#a24725]",
    text: "text-[#a24725]",
    dot: "bg-[#e58255]",
  },
};
const fallbackTone = {
  strip: "bg-slate-300",
  icon: "bg-slate-100 text-slate-600",
  text: "text-slate-600",
  dot: "bg-slate-400",
};
const roomTypes: Record<string, string> = {
  standard: "ห้องมาตรฐาน",
  deluxe: "ห้องดีลักซ์",
  suite: "ห้องสวีท",
};

export default function RoomMatrix({
  floors,
  onRoomClick,
}: {
  floors: Floor[];
  onRoomClick: (room: Room) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const rooms = floors.flatMap((floor) => floor.rooms);
  const visibleFloors = floors
    .filter((floor) => selectedFloor === null || floor.floor === selectedFloor)
    .map((floor) => ({
      ...floor,
      rooms: floor.rooms.filter(
        (room) =>
          (status === "all" || room.status === status) &&
          room.roomNumber.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    }))
    .filter((floor) => floor.rooms.length > 0);
  const count = visibleFloors.reduce(
    (sum, floor) => sum + floor.rooms.length,
    0,
  );
  const filtered = !!query || status !== "all" || selectedFloor !== null;
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setSelectedFloor(null);
  };

  return (
    <section
      aria-label="ภาพรวมห้องพัก"
      className="min-w-0 overflow-hidden rounded-[24px] border border-[#e5e5ef] bg-white shadow-[0_5px_24px_#252a6305]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ededf5] px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#eeedff] text-[#5653ec]">
            <Building2 aria-hidden="true" size={23} />
          </span>
          <div>
            <h2 className="text-lg font-bold text-[#252a63]">ภาพรวมห้องพัก</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              พื้นที่ดูแลทุกห้องของคุณ
            </p>
          </div>
        </div>
        <span className="rounded-xl bg-[#f3f3fa] px-3 py-2 text-sm font-semibold text-[#55547b]">
          {rooms.length} ห้อง{" "}
          <span className="mx-1 font-normal text-[#8d8ca7]">/</span>{" "}
          {floors.length} ชั้น
        </span>
      </div>

      <div className="space-y-5 px-5 py-5 sm:px-6 sm:py-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <label className="flex min-w-0 items-center gap-2 rounded-xl border border-[#ddddeb] bg-[#f8f8fc] px-3.5 focus-within:border-[#7772ed] focus-within:ring-2 focus-within:ring-[#eeedff]">
            <Search
              aria-hidden="true"
              size={18}
              className="shrink-0 text-[#8483a2]"
            />
            <input
              aria-label="ค้นหาเลขห้อง"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาเลขห้อง…"
              className="min-h-12 w-full min-w-0 bg-transparent py-3 text-sm text-slate-800 outline-none"
            />
          </label>
          <div
            role="group"
            aria-label="เลือกชั้น"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedFloor === null}
              onClick={() => setSelectedFloor(null)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${selectedFloor === null ? "border-[#252a63] bg-[#252a63] text-white" : "border-[#e1e1ee] bg-white text-[#626180] hover:bg-[#f3f2ff]"}`}
            >
              <Layers3 aria-hidden="true" size={16} />
              ทุกชั้น
            </button>
            {floors.map((floor) => (
              <button
                key={floor.floor}
                type="button"
                aria-label={`ชั้น ${floor.floor}`}
                aria-pressed={selectedFloor === floor.floor}
                onClick={() => setSelectedFloor(floor.floor)}
                className={`min-h-11 min-w-11 rounded-xl border px-3 text-sm font-semibold tabular-nums ${selectedFloor === floor.floor ? "border-[#252a63] bg-[#252a63] text-white" : "border-[#e1e1ee] bg-white text-[#626180] hover:bg-[#f3f2ff]"}`}
              >
                {floor.floor}
              </button>
            ))}
          </div>
        </div>

        <div
          role="group"
          aria-label="กรองสถานะห้อง"
          className="flex flex-wrap gap-2"
        >
          {statuses.map((item) => {
            const total =
              item.value === "all"
                ? rooms.length
                : rooms.filter((room) => room.status === item.value).length;
            return (
              <button
                key={item.value}
                type="button"
                aria-label={item.label}
                aria-pressed={status === item.value}
                onClick={() => setStatus(item.value)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium ${status === item.value ? "border-[#d5d2ff] bg-[#eeedff] text-[#514ac0]" : "border-transparent bg-[#f7f7fb] text-slate-600 hover:border-[#dedbf7] hover:bg-[#f2f0ff]"}`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`min-w-5 text-xs tabular-nums ${status === item.value ? "text-[#514ac0]" : "text-slate-500"}`}
                >
                  {total}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t border-[#f0f0f6] pt-4">
          <p role="status" className="text-sm text-slate-500">
            แสดง <span className="font-semibold text-[#252a63]">{count}</span>{" "}
            จาก {rooms.length} ห้อง
          </p>
          {filtered && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[#5653c7] hover:bg-[#f1efff]"
            >
              <RotateCcw aria-hidden="true" size={15} />
              ล้างตัวกรอง
            </button>
          )}
        </div>

        <div className="space-y-6">
          {visibleFloors.map((floor) => (
            <div key={floor.floor}>
              <div className="mb-3 flex items-center gap-3">
                <h3 className="text-sm font-semibold text-[#626180]">
                  ชั้น {floor.floor}
                </h3>
                <span className="h-px flex-1 bg-[#eeeef6]" />
                <span className="text-xs text-slate-500">
                  {floor.rooms.length} ห้อง
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {floor.rooms.map((room) => {
                  const tone = tones[room.status] || fallbackTone;
                  const hasPrice =
                    typeof room.monthlyPrice === "number" &&
                    Number.isFinite(room.monthlyPrice);
                  return (
                    <button
                      type="button"
                      key={room._id}
                      aria-label={room.roomNumber}
                      aria-describedby={`room-status-${room._id}`}
                      onClick={() => onRoomClick(room)}
                      className="ui-room group relative flex min-h-48 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e4e4ef] bg-white text-left hover:border-[#b6b2ee] hover:bg-[#fbfaff]"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-1 ${tone.strip}`}
                      />
                      <span className="flex w-full items-center justify-between gap-2 px-4 pt-4">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone.icon}`}
                        >
                          <DoorOpen aria-hidden="true" size={17} />
                        </span>
                        <ArrowUpRight
                          aria-hidden="true"
                          size={16}
                          className="text-[#aaa8c2] transition-colors group-hover:text-[#5653ec]"
                        />
                      </span>
                      <span className="mt-3 max-w-full break-words px-4 text-[28px] font-bold leading-9 tracking-tight text-[#252a63] tabular-nums">
                        {room.roomNumber}
                      </span>
                      <span
                        id={`room-status-${room._id}`}
                        className={`mt-1 inline-flex items-start gap-1.5 px-4 text-xs font-medium leading-5 ${tone.text}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`}
                        />
                        <span className="min-w-0 break-words">
                          {statuses.find((item) => item.value === room.status)
                            ?.label ||
                            room.status ||
                            "ไม่ระบุสถานะ"}
                        </span>
                      </span>
                      <span className="mt-auto block w-full px-4 pt-4 pb-4">
                        {hasPrice ? (
                          <span className="block border-t border-[#eeedf5] pt-3">
                            <span className="block text-sm font-semibold text-slate-800 tabular-nums">
                              {formatMoney(room.monthlyPrice)}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              ต่อเดือน
                              {room.roomType && (
                                <>
                                  {" "}
                                  ·{" "}
                                  {roomTypes[room.roomType.toLowerCase()] ||
                                    room.roomType}
                                </>
                              )}
                            </span>
                          </span>
                        ) : room.roomType ? (
                          <span className="block border-t border-[#eeedf5] pt-3 text-xs leading-5 text-slate-500">
                            {roomTypes[room.roomType.toLowerCase()] ||
                              room.roomType}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {count === 0 && (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#deddec] bg-[#fafafe] px-4 py-10 text-center">
              <SearchX
                aria-hidden="true"
                size={29}
                className="text-[#a19bc9]"
              />
              <p className="mt-3 text-sm font-medium text-slate-700">
                ไม่พบห้องที่ตรงกับการค้นหา
              </p>
              <p className="mt-1 text-xs leading-6 text-slate-500">
                ลองเปลี่ยนเลขห้อง ชั้น หรือสถานะที่เลือก
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
