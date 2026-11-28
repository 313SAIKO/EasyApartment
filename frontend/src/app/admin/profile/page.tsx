"use client";

import React, { useState, useEffect } from "react";
import api from "@/lib/api";
import { getProfile } from "@/lib/auth";
import { Save, Trash2, UserRound, ImagePlus, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui";
import PageState from "@/components/PageState";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";

export default function AdminProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");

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
  }, []);

  const previewUrl = React.useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const onSelect = (f: File | null) => {
    if (
      f &&
      (!["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 5 * 1024 * 1024)
    ) {
      setAlertType("error");
      setAlertMessage("กรุณาเลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB");
      setAlertOpen(true);
      return;
    }
    setFile(f);
  };

  const handleSave = async () => {
    if (!file || uploading) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await api.post("/upload/avatars", formData);

      setUser((prev: any) => ({
        ...prev,
        profile: {
          ...prev.profile,
          avatar: data.avatar,
        },
      }));

      setFile(null);
      setAlertType("success");
      setAlertMessage("บันทึกรูปโปรไฟล์สำเร็จ");
      setAlertOpen(true);
    } catch (err) {
      console.error("Failed to upload avatar", err);
      setAlertType("error");
      setAlertMessage(uiError(err, "อัปโหลดรูปโปรไฟล์ไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (uploading) return;
    setUploading(true);
    try {
      await api.delete("/upload/avatars");

      setUser((prev: any) => ({
        ...prev,
        profile: {
          ...prev.profile,
          avatar: { url: null, publicId: null },
        },
      }));
      setAlertType("success");
      setAlertMessage("ลบรูปโปรไฟล์สำเร็จ");
      setAlertOpen(true);
    } catch (err) {
      console.error("Failed to remove avatar", err);
      setAlertType("error");
      setAlertMessage(uiError(err, "ลบรูปโปรไฟล์ไม่สำเร็จ"));
      setAlertOpen(true);
    }

    setFile(null);
    setUploading(false);
  };

  if (loading) return <PageState message="กำลังโหลดข้อมูล..." />;
  if (!user)
    return <PageState message="โหลดข้อมูลผู้ดูแลระบบไม่สำเร็จ" error />;

  return (
    <section className="ea-page">
      <PageHeader
        eyebrow="บัญชีผู้ดูแล"
        title="โปรไฟล์ผู้ดูแล"
        description="ตรวจสอบข้อมูลบัญชีและจัดการรูปโปรไฟล์ของคุณ"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)]">
        <aside className="ea-panel text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {user?.profile?.avatar?.url ? (
              <img
                src={user.profile.avatar.url}
                alt="รูปโปรไฟล์ผู้ดูแล"
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound
                size={36}
                className="text-slate-400"
                aria-hidden="true"
              />
            )}
          </div>
          <h2 className="mt-5 break-words text-xl font-semibold text-slate-900">
            {user?.profile?.fullName || "ผู้ดูแลระบบ"}
          </h2>
          <p className="mt-2 break-all text-sm text-slate-600">
            {user?.email || "ไม่ระบุอีเมล"}
          </p>
          <span className="mt-4 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            ผู้ดูแลอพาร์ตเมนต์
          </span>
        </aside>
        <div className="ea-panel space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">รูปโปรไฟล์</h2>
            <p className="ea-help mt-1">เลือกรูปและตรวจสอบตัวอย่างก่อนบันทึก</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="file-input" className="ea-label">
              เลือกรูปโปรไฟล์
            </label>
            <input
              id="file-input"
              type="file"
              disabled={uploading}
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => onSelect(e.target.files?.[0] ?? null)}
              aria-describedby="profile-file-help"
              className="ea-field file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700"
            />
            <p id="profile-file-help" className="ea-help">
              รองรับ JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB
            </p>
          </div>
          <div className="space-y-2">
            <p className="ea-label">ตัวอย่างรูปภาพ</p>
            <div className="flex min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="ตัวอย่างรูปโปรไฟล์ที่เลือก"
                  className="max-h-64 max-w-full rounded-xl object-contain"
                />
              ) : user?.profile?.avatar?.url ? (
                <img
                  src={user.profile.avatar.url}
                  alt="รูปโปรไฟล์ปัจจุบัน"
                  className="max-h-64 max-w-full rounded-xl object-contain"
                />
              ) : (
                <div className="text-center text-slate-500">
                  <ImagePlus
                    size={30}
                    className="mx-auto mb-3 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="text-sm">ยังไม่มีรูปโปรไฟล์</p>
                </div>
              )}
            </div>
          </div>
          {file && (
            <p role="status" className="break-all text-sm text-slate-600">
              เลือกแล้ว: {file.name}
            </p>
          )}
          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleSave}
              disabled={!file || uploading}
              className="ea-btn ea-btn-primary"
            >
              {uploading ? (
                <Loader2
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save size={17} aria-hidden="true" />
              )}
              <span>บันทึกรูปโปรไฟล์</span>
            </button>
            <button
              type="button"
              disabled={uploading || !user?.profile?.avatar?.url}
              onClick={handleRemove}
              className="ea-btn ea-btn-danger"
            >
              <Trash2 size={17} aria-hidden="true" />
              <span>ลบรูปโปรไฟล์</span>
            </button>
          </div>
          <p className="ea-help">
            กดบันทึกรูปโปรไฟล์เพื่อใช้รูปที่เลือกกับบัญชีของคุณ
          </p>
        </div>
      </div>
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => setAlertOpen(false)}
      />
    </section>
  );
}
