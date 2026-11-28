"use client";
import { changePassword } from "@/lib/auth";
import { useEffect, useState } from "react";
import { getProfile } from "@/lib/auth";
import { useRouter } from "next/navigation";
import PageState from "@/components/PageState";
import { uiError } from "@/lib/ui-error";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";
import api from "@/lib/api";
import { getMyContract } from "@/services/contracts.service";
import ModalAlert from "@/components/ModalAlert";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatMoney, formatDateOnly } from "@/lib/format";
import {
  UserRound,
  ShieldCheck,
  FileText,
  Pencil,
  Save,
  Upload,
} from "lucide-react";

type AccountUser = {
  email?: string | null;
  profile?: {
    fullName?: string | null;
    phone?: string | null;
    avatar?: { url?: string | null } | null;
  } | null;
};
type AccountContract = {
  roomId?: { roomNumber?: string | null } | null;
  status?: string;
  startDate?: string | null;
  endDate?: string | null;
  financials?: { deposit?: number | string | null } | null;
};

export default function Account() {
  const { setUser: setAuthUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [contractError, setContractError] = useState("");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  const [contract, setContract] = useState<AccountContract | null>(null);
  const [contractLoading, setContractLoading] = useState(true);

  // password state
  const [oldPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewpassword, setconfirmNewpassword] = useState("");
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const router = useRouter();

  // avatar
  const [uploading, setUploading] = useState(false);
  async function handleAvatarUpload(file: File) {
    if (uploading) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setAlertType("error");
      setAlertMessage("กรุณาเลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB");
      setAlertOpen(true);
      return;
    }
    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const { data } = await api.post("/upload/avatars", formData);

      // update user state ทันทีจาก response backend
      setUser((previous) =>
        previous
          ? {
              ...previous,
              profile: { ...previous.profile, avatar: data.avatar },
            }
          : previous,
      );
      setAuthUser((previous) =>
        previous
          ? {
              ...previous,
              profile: { ...previous.profile, avatar: data.avatar },
            }
          : previous,
      );
      setAlertType("success");
      setAlertMessage("อัปโหลดรูปโปรไฟล์สำเร็จ");
      setAlertOpen(true);
    } catch (err) {
      console.error("Upload failed", err);
      setAlertType("error");
      setAlertMessage(uiError(err, "อัปโหลดรูปโปรไฟล์ไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    async function fetchUser() {
      try {
        const profile = await getProfile();
        const resolvedUser = profile?.user ? profile.user : profile;
        setUser(resolvedUser);
      } catch (error) {
        console.error("Failed to fetch profile:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchUser();

    async function fetchContract() {
      try {
        const data = await getMyContract();
        setContract(data);
      } catch (error) {
        if (!axios.isAxiosError(error) || error.response?.status !== 404)
          setContractError(uiError(error));
      } finally {
        setContractLoading(false);
      }
    }

    fetchContract();
  }, []);

  if (loading) return <div className="p-6">กำลังโหลดบัญชี…</div>;
  if (!user) return <PageState error message="โหลดข้อมูลบัญชีไม่สำเร็จ" />;

  async function saveProfile() {
    if (saving) return;
    if (
      !fullName.trim() ||
      !/^(?=.*[0-9])[0-9+() -]{7,20}$/.test(phone.trim())
    ) {
      setAlertType("error");
      setAlertMessage("กรุณากรอกชื่อและเบอร์โทรให้ถูกต้อง");
      setAlertOpen(true);
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch("/users/me/profile", {
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setUser((previous) =>
        previous ? { ...previous, profile: data.profile } : previous,
      );
      setAuthUser((previous) =>
        previous ? { ...previous, profile: data.profile } : previous,
      );
      setEditMode(false);
      setAlertType("success");
      setAlertMessage("บันทึกข้อมูลส่วนตัวแล้ว");
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error));
    } finally {
      setSaving(false);
      setAlertOpen(true);
    }
  }

  /* ============== เปลี่ยนรหัสผ่าน ======================= */
  async function handleChangePassword() {
    if (passwordBusy) return;
    if (!oldPassword || newPassword.length < 8) {
      setAlertType("error");
      setAlertMessage(
        "กรุณากรอกรหัสผ่านปัจจุบันและรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร",
      );
      setAlertOpen(true);
      return;
    }
    if (newPassword !== confirmNewpassword) {
      setAlertType("error");
      setAlertMessage("รหัสผ่านใหม่ไม่ตรงกัน");
      setAlertOpen(true);
      return;
    }

    setPasswordBusy(true);
    try {
      const res = await changePassword(
        oldPassword,
        newPassword,
        confirmNewpassword,
      );
      setAlertType("success");
      setAlertMessage(res.message || "เปลี่ยนรหัสผ่านสำเร็จ");
      setAlertOpen(true);
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error, "เปลี่ยนรหัสผ่านไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <div className="ea-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        eyebrow="พื้นที่ผู้เช่า"
        title="บัญชีของฉัน"
        description="ดูแลข้อมูลส่วนตัว ความปลอดภัย และข้อมูลสัญญาเช่า"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="ea-panel" aria-labelledby="profile-heading">
            <h2
              id="profile-heading"
              className="flex items-center gap-2 text-lg font-semibold text-slate-900"
            >
              <UserRound
                size={20}
                aria-hidden="true"
                className="text-blue-700"
              />
              ข้อมูลส่วนตัว
            </h2>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-2xl font-semibold text-blue-700">
                {user.profile?.avatar?.url ? (
                  <img
                    src={user.profile.avatar.url}
                    alt="รูปโปรไฟล์ของคุณ"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.profile?.fullName?.charAt(0) || (
                    <UserRound aria-hidden="true" size={30} />
                  )
                )}
              </div>
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="account-avatar"
                  className="ea-label flex items-center gap-2"
                >
                  <Upload size={15} aria-hidden="true" />
                  {uploading ? "กำลังอัปโหลด..." : "เปลี่ยนรูปโปรไฟล์"}
                </label>
                <input
                  id="account-avatar"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  aria-describedby="avatar-help"
                  className="ea-field w-full file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2 file:py-1 file:text-blue-700"
                  onChange={(event) => {
                    if (event.target.files?.[0])
                      handleAvatarUpload(event.target.files[0]);
                  }}
                />
                <p id="avatar-help" className="ea-help mt-2">
                  JPG, PNG หรือ WEBP ไม่เกิน 5 MB
                </p>
              </div>
            </div>
            {editMode ? (
              <div className="mt-6 space-y-4">
                <div>
                  <label htmlFor="account-fullname" className="ea-label">
                    ชื่อ-นามสกุล
                  </label>
                  <input
                    id="account-fullname"
                    className="ea-field w-full"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={120}
                    aria-label="ชื่อ-นามสกุล"
                    placeholder="ชื่อ-นามสกุล"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label htmlFor="account-phone" className="ea-label">
                    เบอร์โทร
                  </label>
                  <input
                    id="account-phone"
                    type="tel"
                    className="ea-field w-full"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    maxLength={20}
                    aria-label="เบอร์โทร"
                    placeholder="เบอร์โทร"
                    autoComplete="tel"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="ea-btn ea-btn-primary"
                    disabled={saving}
                    onClick={saveProfile}
                  >
                    <Save size={16} aria-hidden="true" />
                    {saving ? "กำลังบันทึก…" : "บันทึก"}
                  </button>
                  <button
                    type="button"
                    className="ea-btn ea-btn-secondary"
                    disabled={saving}
                    onClick={() => setEditMode(false)}
                  >
                    ยกเลิก
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6">
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">ชื่อ-นามสกุล</dt>
                    <dd className="mt-1 break-words font-medium text-slate-900">
                      {user.profile?.fullName || "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">เบอร์โทร</dt>
                    <dd className="mt-1 text-slate-900">
                      {user.profile?.phone || "-"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">อีเมล</dt>
                    <dd className="mt-1 break-all text-slate-900">
                      {user.email}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className="ea-btn ea-btn-secondary mt-6"
                  onClick={() => {
                    setFullName(user.profile?.fullName ?? "");
                    setPhone(user.profile?.phone ?? "");
                    setEditMode(true);
                  }}
                >
                  <Pencil size={16} aria-hidden="true" />
                  แก้ไขข้อมูล
                </button>
              </div>
            )}
          </section>
          <section className="ea-panel" aria-labelledby="password-heading">
            <h2
              id="password-heading"
              className="flex items-center gap-2 text-lg font-semibold text-slate-900"
            >
              <ShieldCheck
                size={20}
                aria-hidden="true"
                className="text-blue-700"
              />
              จัดการรหัสผ่าน
            </h2>
            <p id="password-help" className="ea-help mt-2">
              ใช้รหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร
              หลังเปลี่ยนสำเร็จให้เข้าสู่ระบบอีกครั้ง
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="account-current-password" className="ea-label">
                  รหัสผ่านปัจจุบัน
                </label>
                <input
                  id="account-current-password"
                  type="password"
                  placeholder="รหัสผ่านปัจจุบัน"
                  autoComplete="current-password"
                  className="ea-field w-full"
                  value={oldPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="account-new-password" className="ea-label">
                  รหัสผ่านใหม่
                </label>
                <input
                  id="account-new-password"
                  type="password"
                  placeholder="รหัสผ่านใหม่"
                  autoComplete="new-password"
                  aria-describedby="password-help"
                  className="ea-field w-full"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="account-confirm-password" className="ea-label">
                  ยืนยันรหัสผ่านใหม่
                </label>
                <input
                  id="account-confirm-password"
                  type="password"
                  placeholder="ยืนยันรหัสผ่านใหม่"
                  autoComplete="new-password"
                  className="ea-field w-full"
                  value={confirmNewpassword}
                  onChange={(event) =>
                    setconfirmNewpassword(event.target.value)
                  }
                />
              </div>
              <button
                type="button"
                disabled={
                  passwordBusy ||
                  !oldPassword ||
                  newPassword.length < 8 ||
                  !confirmNewpassword
                }
                aria-busy={passwordBusy}
                onClick={handleChangePassword}
                className="ea-btn ea-btn-primary"
              >
                {passwordBusy ? "กำลังเปลี่ยนรหัสผ่าน…" : "เปลี่ยนรหัสผ่าน"}
              </button>
            </div>
          </section>
        </div>
        <section className="ea-panel" aria-labelledby="contract-heading">
          <h2
            id="contract-heading"
            className="flex items-center gap-2 text-lg font-semibold text-slate-900"
          >
            <FileText size={20} aria-hidden="true" className="text-blue-700" />
            ข้อมูลสัญญาเช่า
          </h2>
          {contractLoading ? (
            <PageState message="กำลังโหลดข้อมูลสัญญา..." />
          ) : contractError ? (
            <PageState error message={contractError} />
          ) : contract ? (
            <>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-2xl font-semibold text-slate-900">
                  ห้อง {contract.roomId?.roomNumber || "-"}
                </p>
                <StatusBadge status={contract.status || ""} kind="contract" />
              </div>
              <dl className="mt-6 space-y-5 text-sm">
                <div>
                  <dt className="text-slate-500">วันเริ่มสัญญา</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatDateOnly(contract.startDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">วันหมดสัญญา</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatDateOnly(contract.endDate)}
                  </dd>
                </div>
                <div className="border-t border-slate-100 pt-5">
                  <dt className="text-slate-500">เงินประกัน</dt>
                  <dd className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {formatMoney(contract.financials?.deposit)}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <PageState message="ไม่มีสัญญาที่ใช้งานอยู่" />
          )}
        </section>
      </div>
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => setAlertOpen(false)}
      />
    </div>
  );
}
