"use client";

import { FormEvent, useState } from "react";
import axios from "axios";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { uiError } from "@/lib/ui-error";

// Same limits as backend/src/database/limits.ts.
const MONEY_MAX = 9_999_999_999.99;
const METER_MAX = 999_999_999.999;

const emptyForm = {
  roomNumber: "",
  floor: "1",
  roomType: "standard",
  prices: "",
  amenities: "",
  water: "0",
  electric: "0",
};

export default function AddRoomForm<Room>({
  saving,
  onSavingChange,
  onCreated,
  onCancel,
}: {
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onCreated: (room: Room) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const field = (name: keyof typeof emptyForm) => ({
    id: `add-room-${name}`,
    name,
    value: form[name],
    disabled: saving,
    className: "ea-field",
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ) => {
      const { value } = event.target;
      setForm((previous) => ({ ...previous, [name]: value }));
    },
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const roomNumber = form.roomNumber.trim();
    if (!roomNumber) {
      setError("กรุณากรอกเลขห้อง");
      return;
    }
    const amenities = form.amenities
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    setError("");
    onSavingChange(true);
    try {
      const room: Room = await fetchWithAuth("/rooms", {
        method: "POST",
        data: {
          roomNumber,
          floor: Number(form.floor),
          roomType: form.roomType,
          prices: Number(form.prices),
          amenities: [...new Set(amenities)],
          lastMeterReading: {
            water: Number(form.water),
            electric: Number(form.electric),
          },
        },
      });
      onCreated(room);
    } catch (caught) {
      setError(
        axios.isAxiosError(caught) && caught.response?.status === 409
          ? `มีห้อง ${roomNumber} อยู่แล้ว กรุณาใช้เลขห้องอื่น`
          : uiError(caught, "เพิ่มห้องไม่สำเร็จ กรุณาลองอีกครั้ง"),
      );
    } finally {
      onSavingChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="pr-10">
        <h2 className="text-xl font-semibold text-slate-900">เพิ่มห้องพัก</h2>
        <p className="ea-help mt-1">
          ห้องใหม่จะมีสถานะว่าง และเลือกได้ทันทีตอนลงทะเบียนผู้เช่า
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="add-room-roomNumber" className="ea-label">
            เลขห้อง
          </label>
          <input
            {...field("roomNumber")}
            required
            maxLength={30}
            autoComplete="off"
            placeholder="เช่น 201"
          />
        </div>
        <div>
          <label htmlFor="add-room-floor" className="ea-label">
            ชั้น
          </label>
          <input
            {...field("floor")}
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={999}
            step={1}
          />
        </div>
        <div>
          <label htmlFor="add-room-roomType" className="ea-label">
            ประเภทห้อง
          </label>
          <select {...field("roomType")}>
            <option value="standard">ห้องมาตรฐาน</option>
            <option value="deluxe">ห้องดีลักซ์</option>
            <option value="suite">ห้องสวีท</option>
          </select>
        </div>
        <div>
          <label htmlFor="add-room-prices" className="ea-label">
            ค่าเช่าต่อเดือน (บาท)
          </label>
          <input
            {...field("prices")}
            type="number"
            inputMode="decimal"
            required
            min={0}
            max={MONEY_MAX}
            step={0.01}
            placeholder="เช่น 3500"
          />
        </div>
        <div>
          <label htmlFor="add-room-water" className="ea-label">
            มิเตอร์น้ำเริ่มต้น (หน่วย)
          </label>
          <input
            {...field("water")}
            type="number"
            inputMode="decimal"
            required
            min={0}
            max={METER_MAX}
            step={0.001}
          />
        </div>
        <div>
          <label htmlFor="add-room-electric" className="ea-label">
            มิเตอร์ไฟเริ่มต้น (หน่วย)
          </label>
          <input
            {...field("electric")}
            type="number"
            inputMode="decimal"
            required
            min={0}
            max={METER_MAX}
            step={0.001}
          />
        </div>
      </div>
      <div>
        <label htmlFor="add-room-amenities" className="ea-label">
          สิ่งอำนวยความสะดวก (ไม่บังคับ)
        </label>
        <input
          {...field("amenities")}
          autoComplete="off"
          placeholder="เช่น แอร์, ตู้เย็น, WiFi"
          aria-describedby="add-room-amenities-help"
        />
        <p id="add-room-amenities-help" className="ea-help mt-1">
          คั่นแต่ละรายการด้วยเครื่องหมายจุลภาค (,)
        </p>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="ea-btn ea-btn-secondary"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={saving}
          className="ea-btn ea-btn-primary"
        >
          {saving ? "กำลังบันทึก…" : "บันทึกห้อง"}
        </button>
      </div>
    </form>
  );
}
