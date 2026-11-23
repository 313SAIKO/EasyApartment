"use client";
import { useState } from "react";
import { Building2, Search, ArrowUpRight } from "lucide-react";

type Room = { _id: string; roomNumber: string; status: string };
type Floor = { floor: number; rooms: Room[] };
const statuses = [
  { value: "all", label: "ทั้งหมด" },
  { value: "available", label: "ว่าง" },
  { value: "occupied", label: "มีผู้เช่า" },
  { value: "cleaning", label: "ทำความสะอาด" },
  { value: "maintenance", label: "ซ่อมบำรุง" },
];
const styles: Record<string, string> = {
  available:
    "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400",
  occupied: "border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400",
  cleaning:
    "border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400",
  maintenance:
    "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-400",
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
  const rooms = floors.flatMap((floor) => floor.rooms);
  const visibleFloors = floors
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
  return (
    <section
      aria-label="ภาพรวมห้องพัก"
      className="ui-card rounded-3xl bg-white p-4 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Building2 aria-hidden="true" size={20} className="text-blue-600" />
            ภาพรวมห้องพัก
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            เลือกห้องเพื่อดูรายละเอียดและสิ่งอำนวยความสะดวก
          </p>
        </div>
        <span
          role="status"
          className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
        >
          {count} / {rooms.length} ห้อง
        </span>
      </div>
      <label className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
        <Search
          aria-hidden="true"
          size={17}
          className="shrink-0 text-slate-400"
        />
        <input
          aria-label="ค้นหาเลขห้อง"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ค้นหาเลขห้อง…"
          className="w-full bg-transparent py-3 text-sm outline-none"
        />
      </label>
      <div
        role="group"
        aria-label="กรองสถานะห้อง"
        className="mb-6 flex flex-wrap gap-2"
      >
        {statuses.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={status === item.value}
            onClick={() => setStatus(item.value)}
            className={`min-h-10 rounded-full border px-3 py-2 text-xs font-medium ${status === item.value ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="space-y-6">
        {visibleFloors.map((floor) => (
          <div key={floor.floor}>
            <div className="mb-3 flex items-center gap-3">
              <h3 className="text-xs font-semibold text-slate-500">
                ชั้น {floor.floor}
              </h3>
              <span className="h-px flex-1 bg-slate-100" />
            </div>
            <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 xl:grid-cols-4 gap-3">
              {floor.rooms.map((room) => (
                <button
                  type="button"
                  key={room._id}
                  aria-label={room.roomNumber}
                  aria-describedby={`room-status-${room._id}`}
                  onClick={() => onRoomClick(room)}
                  className={`ui-room group relative flex min-h-24 flex-col items-start justify-center rounded-2xl border p-3 text-left ${styles[room.status] || styles.maintenance}`}
                >
                  <span className="text-lg font-bold tabular-nums">
                    {room.roomNumber}
                  </span>
                  <span id={`room-status-${room._id}`} className="mt-1 text-xs">
                    {statuses.find((item) => item.value === room.status)
                      ?.label || room.status}
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    size={15}
                    className="absolute right-2 top-2 opacity-40 group-hover:opacity-100"
                  />
                </button>
              ))}
            </div>
          </div>
        ))}
        {count === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm text-slate-600">ไม่พบห้องที่ตรงกับการค้นหา</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatus("all");
              }}
              className="ui-button mt-3 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              ล้างตัวกรอง
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
