"use client";
import { useState, useEffect } from "react";
import {
  UserPlus,
  Lock,
  Home,
  ChevronRight,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import { PageHeader } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import PageState from "@/components/PageState";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";
import axios from "axios";
import api from "@/lib/api";

export default function RegisterTenantPage() {
  const [formData, setFormData] = useState({
    roomNumber: "",
    fullName: "",
    idCard: "",
    phone: "",
    startDate: "",
    endDate: "",
    deposit: "",
    birthDate: "",
    email: "",
  });

  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  const [createdAccount, setCreatedAccount] = useState<any>(null);
  const [completed, setCompleted] = useState(false);
  const [rooms, setRooms] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [registrationResult, setRegistrationResult] = useState<{
    username: string;
    tempPassword: string;
  } | null>(null);

  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const { data: result } = await api.get("/rooms");

        // ดักจับข้อมูลจากหลายรูปแบบ
        const data = Array.isArray(result)
          ? result
          : result.data || result.rooms || [];

        if (data.length > 0) {
          const availableRooms = data.filter(
            (room: any) =>
              room.status &&
              room.status.toString().toLowerCase().trim() === "available",
          );
          setRooms(availableRooms);
        }
      } catch (error) {
        setRoomsError(uiError(error, "โหลดห้องว่างไม่สำเร็จ"));
      } finally {
        setRoomsLoading(false);
      }
    };
    fetchRooms();
    const now = new Date().toISOString().split("T")[0];
    setFormData((prev) => ({ ...prev, startDate: now, endDate: now }));
  }, []);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "idCard") {
      const onlyNums = value.replace(/[^0-9]/g, "");
      if (onlyNums.length <= 13)
        setFormData((prev) => ({ ...prev, [name]: onlyNums }));
      return;
    }
    if (name === "phone") {
      const onlyNums = value.replace(/[^0-9]/g, "");
      if (onlyNums.length <= 10)
        setFormData((prev) => ({ ...prev, [name]: onlyNums }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || completed) return;

    if (formData.idCard.length !== 13 || formData.phone.length !== 10) {
      setAlertType("error");
      setAlertMessage("กรุณากรอกข้อมูลเลขบัตรและเบอร์โทรให้ครบถ้วน");
      setAlertOpen(true);
      return;
    }

    setIsLoading(true);
    try {
      const selectedRoom = rooms.find(
        (r) => r.roomNumber === formData.roomNumber,
      );
      if (!selectedRoom) throw new Error("กรุณาเลือกห้องพักที่ว่าง");
      if (formData.endDate < formData.startDate || Number(formData.deposit) < 0)
        throw new Error("กรุณาตรวจสอบวันสิ้นสุดสัญญาและเงินประกัน");
      // --- STEP 1: สร้าง USER ---
      const userPayload = {
        email: formData.email,
        role: "tenant",
        profile: {
          fullName: formData.fullName,
          phone: formData.phone,
          idCardNumber: formData.idCard,
          birthDate: formData.birthDate,
          avatarUrl: null,
          avatarPublicId: null,
        },
      };

      const userResult =
        createdAccount ||
        (await api.post("/users/admin/create-user", userPayload)).data;
      setCreatedAccount(userResult);
      setRegistrationResult({
        username: userResult.user?.email || formData.email,
        tempPassword: userResult.temporaryPassword,
      });

      const newUserId = userResult.user?._id;
      const tempPass = userResult.temporaryPassword;

      // --- STEP 2: ค้นหาห้อง ---

      // --- STEP 3: สร้าง CONTRACT ---
      const contractPayload = {
        roomId: selectedRoom._id,
        tenantId: newUserId,
        type: "monthly",
        startDate: formData.startDate,
        endDate: formData.endDate,
        status: "active",
        financials: {
          deposit: Number(formData.deposit),
          advancePayment: 0,
        },
        createdAt: new Date().toISOString(),
      };

      await api.post("/contracts", contractPayload);
      setCompleted(true);

      setRegistrationResult({
        username: userResult.user?.email || formData.email,
        tempPassword: tempPass,
      });
      setAlertType("success");
      setAlertMessage("ลงทะเบียนผู้เช่าสำเร็จ!");
      setAlertOpen(true);
    } catch (error: unknown) {
      setAlertType("error");
      setAlertMessage(
        axios.isAxiosError(error)
          ? uiError(error)
          : error instanceof Error
            ? error.message
            : "ลงทะเบียนไม่สำเร็จ",
      );
      setAlertOpen(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="ea-page">
      <PageHeader
        eyebrow="ผู้เช่าและสัญญา"
        title="ลงทะเบียนผู้เช่าและจัดทำสัญญา"
        description="สร้างบัญชี เลือกห้องว่าง และกำหนดข้อมูลสัญญาในขั้นตอนเดียว"
      />
      {roomsLoading && <PageState message="กำลังโหลดห้องว่าง..." />}
      {roomsError && <PageState message={roomsError} error />}
      {!roomsLoading && !roomsError && !rooms.length && (
        <PageState message="ยังไม่มีห้องว่างสำหรับลงทะเบียนผู้เช่า" />
      )}
      {createdAccount && !completed && (
        <PageState message="สร้างบัญชีผู้เช่าแล้ว แต่สัญญายังไม่สำเร็จ กรุณาเก็บรหัสผ่านชั่วคราว ตรวจสอบข้อมูลห้องและสัญญา แล้วกดยืนยันอีกครั้งในหน้านี้ ระบบจะใช้บัญชีเดิม" />
      )}
      {completed && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900"
        >
          ลงทะเบียนสำเร็จ กรุณาเก็บรหัสผ่านชั่วคราวก่อนออกจากหน้านี้{" "}
          <button
            type="button"
            className="ml-2 font-semibold underline underline-offset-4"
            onClick={() => window.location.reload()}
          >
            ลงทะเบียนผู้เช่ารายถัดไป
          </button>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]"
      >
        <div className="ea-panel space-y-7">
          <section
            aria-labelledby="tenant-registration-heading"
            className="space-y-5"
          >
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                <UserCheck size={20} aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="tenant-registration-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  ข้อมูลผู้เช่า
                </h2>
                <p className="ea-help mt-1">
                  ข้อมูลสำหรับสร้างบัญชีและติดต่อผู้เช่า
                </p>
              </div>
            </div>
            <div className="ea-form-grid">
              <div className="space-y-2">
                <label htmlFor="registration-name" className="ea-label">
                  ชื่อ-นามสกุล
                </label>
                <input
                  id="registration-name"
                  autoComplete="name"
                  name="fullName"
                  disabled={!!createdAccount || isLoading}
                  value={formData.fullName}
                  required
                  onChange={handleInputChange}
                  placeholder="ชื่อจริง - นามสกุล"
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-email" className="ea-label">
                  อีเมล (Username)
                </label>
                <input
                  id="registration-email"
                  autoComplete="email"
                  type="email"
                  name="email"
                  disabled={!!createdAccount || isLoading}
                  value={formData.email}
                  required
                  onChange={handleInputChange}
                  placeholder="example@email.com"
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-idcard" className="ea-label">
                  เลขบัตรประชาชน (13 หลัก)
                </label>
                <input
                  id="registration-idcard"
                  inputMode="numeric"
                  name="idCard"
                  disabled={!!createdAccount || isLoading}
                  value={formData.idCard}
                  required
                  onChange={handleInputChange}
                  placeholder="เลขบัตรประชาชน 13 หลัก"
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-phone" className="ea-label">
                  เบอร์โทรศัพท์ (10 หลัก)
                </label>
                <input
                  id="registration-phone"
                  inputMode="tel"
                  autoComplete="tel"
                  name="phone"
                  disabled={!!createdAccount || isLoading}
                  value={formData.phone}
                  required
                  onChange={handleInputChange}
                  placeholder="08XXXXXXXX"
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-birthdate" className="ea-label">
                  วันเกิด
                </label>
                <input
                  id="registration-birthdate"
                  autoComplete="bday"
                  type="date"
                  name="birthDate"
                  disabled={!!createdAccount || isLoading}
                  value={formData.birthDate}
                  required
                  onChange={handleInputChange}
                  className="ea-field"
                />
              </div>
            </div>
          </section>
          <section
            aria-labelledby="contract-registration-heading"
            className="space-y-5 border-t border-slate-100 pt-6"
          >
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                <Home size={20} aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="contract-registration-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  ห้องพักและสัญญา
                </h2>
                <p className="ea-help mt-1">
                  ตรวจสอบห้อง ระยะเวลา และเงินประกันก่อนยืนยัน
                </p>
              </div>
            </div>
            <div className="ea-form-grid">
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="registration-room" className="ea-label">
                  หมายเลขห้องพัก (ว่าง)
                </label>
                <select
                  id="registration-room"
                  aria-label="หมายเลขห้องพัก"
                  name="roomNumber"
                  value={formData.roomNumber}
                  required
                  onChange={handleInputChange}
                  className="ea-field"
                >
                  <option value="">-- เลือกห้องพัก --</option>
                  {rooms.map((room) => (
                    <option key={room._id} value={room.roomNumber}>
                      ห้อง {room.roomNumber} · {room.roomType || "Standard"} ·{" "}
                      {formatMoney(room.monthlyPrice || room.prices || 0)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-start" className="ea-label">
                  วันเริ่มสัญญา
                </label>
                <input
                  id="registration-start"
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  required
                  onChange={handleInputChange}
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-end" className="ea-label">
                  วันหมดสัญญา
                </label>
                <input
                  id="registration-end"
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  min={formData.startDate}
                  required
                  onChange={handleInputChange}
                  className="ea-field"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="registration-deposit" className="ea-label">
                  เงินประกัน (บาท)
                </label>
                <input
                  id="registration-deposit"
                  type="number"
                  min="0"
                  name="deposit"
                  value={formData.deposit}
                  required
                  onChange={handleInputChange}
                  placeholder="0.00"
                  className="ea-field"
                />
              </div>
            </div>
          </section>
          <div className="border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={
                isLoading ||
                roomsLoading ||
                !!roomsError ||
                !rooms.length ||
                completed
              }
              className="ea-btn ea-btn-primary w-full sm:w-auto"
            >
              <UserPlus size={18} aria-hidden="true" />
              {isLoading ? "กำลังบันทึกข้อมูล..." : "ยืนยันการลงทะเบียน"}
              {!isLoading && <ChevronRight size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="ea-panel space-y-5">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                <Lock size={20} aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold text-slate-900">
                รหัสผ่านชั่วคราว
              </h2>
            </div>
            <p className="ea-help">
              บัญชีและรหัสผ่านจะปรากฏหลังสร้างผู้เช่า
              กรุณาส่งมอบให้เจ้าของบัญชีโดยตรง
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="ea-label">อีเมลเข้าสู่ระบบ</p>
              <p className="mt-2 break-all text-base font-medium text-slate-900">
                {registrationResult?.username || "รอการบันทึก..."}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${registrationResult ? "border-blue-200 bg-blue-50" : "border-slate-200 bg-slate-50"}`}
            >
              <p className="ea-label">รหัสผ่านชั่วคราว</p>
              <p className="mt-2 break-all font-mono text-xl font-semibold text-blue-700">
                {registrationResult?.tempPassword || "********"}
              </p>
            </div>
          </div>
          <div className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-600">
            <ShieldCheck
              size={21}
              className="mt-0.5 shrink-0 text-blue-700"
              aria-hidden="true"
            />
            <p>
              เมื่อได้รับรหัสผ่านแล้ว ให้ผู้เช่าเปลี่ยนรหัสผ่านในหน้า
              “บัญชีของฉัน” หลังเข้าสู่ระบบ
            </p>
          </div>
        </aside>
      </form>
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => setAlertOpen(false)}
      />
    </section>
  );
}
