"use client";

import { useRef, useState } from "react";
import { Upload, X, Wrench, ImagePlus, Info } from "lucide-react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { uiError } from "@/lib/ui-error";
import { PageHeader } from "@/components/ui";
import ModalAlert from "@/components/ModalAlert";

const priorities = [
  { value: "high", label: "เร่งด่วน", description: "กระทบการใช้งานหลัก" },
  { value: "medium", label: "ปกติ", description: "ควรตรวจสอบและแก้ไข" },
  { value: "low", label: "ไม่เร่งด่วน", description: "ยังใช้งานส่วนอื่นได้" },
] as const;
type Priority = (typeof priorities)[number]["value"];
export default function MaintenancePage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setAlertType("error");
      setAlertMessage("กรุณาเลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB");
      setAlertOpen(true);
      event.target.value = "";
      return;
    }
    setImage(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };
  const removeImage = () => {
    if (fileInput.current) fileInput.current.value = "";
    setImage(null);
    setImagePreview(null);
  };
  const handleSubmit = async () => {
    if (loading) return;
    if (!title.trim() || !description.trim()) {
      setAlertType("error");
      setAlertMessage("กรุณากรอกข้อมูลให้ครบถ้วนครับ");
      setAlertOpen(true);
      return;
    }
    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("priority", priority);
      if (image) formData.append("images", image);
      await fetchWithAuth("/maintenance", {
        method: "POST",
        data: formData,
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAlertType("success");
      setAlertMessage("ส่งคำร้องแจ้งซ่อมเรียบร้อยแล้ว");
      setAlertOpen(true);
      setTitle("");
      setDescription("");
      setPriority("medium");
      removeImage();
    } catch (error) {
      setAlertType("error");
      setAlertMessage(uiError(error, "ส่งคำร้องแจ้งซ่อมไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="ea-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        eyebrow="บริการสำหรับผู้เช่า"
        title="แจ้งซ่อมบำรุง"
        description="อธิบายปัญหาภายในห้องพัก พร้อมแนบภาพเพื่อช่วยให้ผู้ดูแลตรวจสอบได้ง่ายขึ้น"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <form
          className="ea-panel space-y-6"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <div>
            <label htmlFor="maintenance-title" className="ea-label">
              หัวข้อปัญหา <span className="text-rose-600">*</span>
            </label>
            <input
              id="maintenance-title"
              aria-required="true"
              disabled={loading}
              type="text"
              placeholder="เช่น แอร์ไม่เย็น, ก๊อกน้ำรั่ว"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="ea-field w-full"
            />
          </div>
          <div>
            <label htmlFor="maintenance-description" className="ea-label">
              รายละเอียด <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="maintenance-description"
              aria-required="true"
              aria-describedby="maintenance-description-help"
              disabled={loading}
              placeholder="อธิบายอาการ..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="ea-field w-full resize-y"
              rows={5}
            />
            <p id="maintenance-description-help" className="ea-help mt-2">
              ระบุจุดที่เกิดปัญหา อาการ และช่วงเวลาที่พบ
            </p>
          </div>
          <fieldset>
            <legend className="ea-label">ระดับความสำคัญ</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {priorities.map((level) => (
                <button
                  key={level.value}
                  type="button"
                  disabled={loading}
                  onClick={() => setPriority(level.value)}
                  aria-pressed={priority === level.value}
                  className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${priority === level.value ? "border-blue-500 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  <span className="block text-sm font-semibold">
                    {level.label}
                  </span>
                  <span className="mt-1 block text-xs leading-5">
                    {level.description}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label
              htmlFor="maintenance-image"
              className="ea-label flex items-center gap-2"
            >
              <ImagePlus size={17} aria-hidden="true" />
              แนบรูปภาพ (ถ้ามี)
            </label>
            <input
              id="maintenance-image"
              ref={fileInput}
              disabled={loading}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageChange}
              aria-describedby="maintenance-image-help"
              className="ea-field w-full file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700"
            />
            <p id="maintenance-image-help" className="ea-help mt-2">
              JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB
            </p>
            {imagePreview && (
              <div className="relative mt-4 overflow-hidden rounded-xl border border-slate-200">
                <img
                  src={imagePreview}
                  alt="ภาพปัญหาที่เลือกแนบ"
                  className="max-h-64 w-full object-contain bg-slate-50"
                />
                <button
                  type="button"
                  disabled={loading}
                  aria-label="นำภาพที่แนบออก"
                  onClick={removeImage}
                  className="ea-btn ea-btn-secondary absolute right-2 top-2"
                >
                  <X size={17} aria-hidden="true" />
                  นำออก
                </button>
              </div>
            )}
          </div>
          <div className="border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="ea-btn ea-btn-primary w-full sm:w-auto"
            >
              <Upload size={17} aria-hidden="true" />
              {loading ? "กำลังส่ง..." : "ส่งเรื่องแจ้งซ่อม"}
            </button>
          </div>
        </form>
        <aside className="space-y-4">
          <section className="ea-panel">
            <span className="inline-flex rounded-xl bg-blue-50 p-3 text-blue-700">
              <Wrench size={23} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              รายละเอียดชัด ช่วยตรวจสอบได้เร็วขึ้น
            </h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
              <li>บอกอุปกรณ์หรือบริเวณที่มีปัญหา</li>
              <li>อธิบายอาการที่สังเกตได้ ไม่ต้องวินิจฉัยสาเหตุเอง</li>
              <li>แนบภาพที่เห็นจุดเสียหาย โดยไม่ติดข้อมูลส่วนตัว</li>
            </ul>
          </section>
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600">
            <Info
              className="mt-0.5 shrink-0 text-slate-400"
              size={18}
              aria-hidden="true"
            />
            <p>
              หลังส่งคำร้องแล้ว ผู้ดูแลจะตรวจสอบข้อมูล หากต้องการติดตามเพิ่มเติม
              ติดต่อสำนักงานอพาร์ตเมนต์
            </p>
          </div>
        </aside>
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
