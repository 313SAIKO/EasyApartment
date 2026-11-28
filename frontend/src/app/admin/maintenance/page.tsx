"use client";

import { PageHeader, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import {
  Search,
  Wrench,
  Clock3,
  CheckCircle2,
  Check,
  Trash2,
  X,
  FileImage,
} from "lucide-react";
import PageState from "@/components/PageState";
import { uiError } from "@/lib/ui-error";

import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import ModalAlert from "@/components/ModalAlert";
import api from "@/lib/api";

interface MaintenanceItem {
  id: string;
  tenant: string;
  room: string;
  issue: string;
  description: string;
  priority: "urgent" | "high" | "medium";
  date: string;
  status: "pending" | "in_progress" | "resolved";
  images: {
    url: string;
    publicId: string;
  }[];
  repairLogs: {
    status: string;
    note: string;
    updatedAt: string;
  }[];
}

export default function AdminMaintenancePage() {
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [data, setData] = useState<MaintenanceItem[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<MaintenanceItem | null>(
    null,
  );
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const [alertConfirmAction, setAlertConfirmAction] = useState<
    (() => void) | undefined
  >(undefined);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoadError("");
    setLoading(true);
    try {
      const { data: result } = await api.get("/maintenance");

      const formatted: MaintenanceItem[] = result.map((item: any) => ({
        id: item._id,
        tenant:
          item.reportedBy?.profile?.fullName ||
          item.reportedBy?.email ||
          "ไม่ระบุผู้แจ้ง",
        room: item.roomId?.roomNumber
          ? `ห้อง ${item.roomId.roomNumber} · ชั้น ${item.roomId.floor}`
          : "-",
        issue: item.title,
        description: item.description,
        priority: item.priority,
        date: formatDateTime(item.createdAt),
        status: item.status === "completed" ? "resolved" : item.status,
        images: item.images || [],
        repairLogs: item.repairLogs || [],
      }));

      setData(formatted);
    } catch (error) {
      setLoadError(uiError(error, "โหลดรายการแจ้งซ่อมไม่สำเร็จ"));
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (id: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await api.patch(`/maintenance/${id}/status`, { status: "completed" });

      setData((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "resolved" } : item,
        ),
      );

      setSelectedItem((prev) =>
        prev ? { ...prev, status: "resolved" } : prev,
      );
      setAlertType("success");
      setAlertMessage("อัปเดตสถานะสำเร็จ");
      setAlertOpen(true);
    } catch (error) {
      console.error(error);
      setAlertType("error");
      setAlertMessage(uiError(error, "อัปเดตสถานะไม่สำเร็จ"));
      setAlertOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    setAlertType("info");
    setAlertMessage("คุณแน่ใจหรือไม่ว่าต้องการลบงานนี้?");
    setAlertConfirmAction(() => async () => {
      try {
        await api.delete(`/maintenance/${id}`);

        setData((prev) => prev.filter((item) => item.id !== id));
        setSelectedItem(null);

        setAlertType("success");
        setAlertMessage("ลบงานสำเร็จ");
        setAlertConfirmAction(undefined);
      } catch (error) {
        console.error(error);
        setAlertType("error");
        setAlertMessage(uiError(error, "ลบงานไม่สำเร็จ"));
        setAlertConfirmAction(undefined);
      }
    });
    setAlertOpen(true);
  };

  const visibleItems = data.filter(
    (item) =>
      (statusFilter === "all" || item.status === statusFilter) &&
      `${item.issue} ${item.room} ${item.tenant}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const maintenanceStatus = (status: string) =>
    status === "resolved" ? "completed" : status;

  return (
    <section className="ea-page">
      <PageHeader
        eyebrow="ดูแลอาคาร"
        title="งานแจ้งซ่อม"
        description="ตรวจสอบคำร้อง รายละเอียดปัญหา และติดตามงานจนเสร็จเรียบร้อย"
      />
      {loadError && <PageState message={loadError} error retry={fetchData} />}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "รอรับเรื่อง", status: "pending", icon: Clock3 },
          { label: "กำลังดำเนินการ", status: "in_progress", icon: Wrench },
          { label: "เสร็จสิ้น", status: "resolved", icon: CheckCircle2 },
        ].map(({ label, status, icon: Icon }) => (
          <div key={status} className="ea-panel">
            <Icon
              size={19}
              className="mb-3 text-slate-400"
              aria-hidden="true"
            />
            <p className="text-xs text-slate-600 sm:text-sm">{label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
              {loading
                ? "—"
                : data.filter((item) => item.status === status).length}
            </p>
          </div>
        ))}
      </div>
      <div className="ea-panel">
        <div className="ea-filter-bar mb-5">
          <label className="grid min-w-0 flex-1 gap-2">
            <span className="ea-label">ค้นหางานแจ้งซ่อม</span>
            <div className="relative">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-3.5 text-slate-400"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="หัวข้อ ห้องพัก หรือผู้แจ้ง"
                className="ea-field pl-10"
              />
            </div>
          </label>
          <div className="grid gap-2">
            <label htmlFor="maintenance-status" className="ea-label">
              สถานะงาน
            </label>
            <select
              id="maintenance-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="ea-field"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="pending">รอรับเรื่อง</option>
              <option value="in_progress">กำลังดำเนินการ</option>
              <option value="resolved">เสร็จสิ้น</option>
            </select>
          </div>
        </div>
        {loading ? (
          <PageState message="กำลังโหลดข้อมูล..." />
        ) : loadError ? null : data.length === 0 ? (
          <PageState message="ไม่มีรายการแจ้งซ่อมในขณะนี้" />
        ) : visibleItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
            <p className="text-sm text-slate-600">ไม่พบงานที่ตรงกับการค้นหา</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
              className="ea-btn ea-btn-ghost mt-3"
            >
              ล้างตัวกรอง
            </button>
          </div>
        ) : (
          <>
            <p role="status" className="ea-help mb-4">
              แสดง {visibleItems.length} จาก {data.length} งาน
            </p>
            <div className="hidden overflow-x-auto md:block">
              <table className="ea-table w-full text-left">
                <thead>
                  <tr>
                    {[
                      "งานแจ้งซ่อม",
                      "ผู้แจ้ง / ห้องพัก",
                      "ความสำคัญ",
                      "วันที่แจ้ง",
                      "สถานะ",
                    ].map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="cursor-pointer"
                    >
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="text-left font-medium text-blue-700 underline-offset-4 hover:underline"
                        >
                          {item.issue}
                        </button>
                        <p className="mt-1 max-w-64 truncate text-xs text-slate-500">
                          {item.description}
                        </p>
                      </td>
                      <td>
                        <p className="break-words text-slate-800">
                          {item.tenant}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.room}
                        </p>
                      </td>
                      <td>
                        <StatusBadge kind="priority" status={item.priority} />
                      </td>
                      <td className="whitespace-nowrap text-sm">{item.date}</td>
                      <td>
                        <StatusBadge
                          kind="maintenance"
                          status={maintenanceStatus(item.status)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
              {visibleItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="min-h-10 text-left font-semibold text-blue-700"
                    >
                      {item.issue}
                    </button>
                    <StatusBadge
                      kind="maintenance"
                      status={maintenanceStatus(item.status)}
                    />
                  </div>
                  <p className="text-sm text-slate-600">{item.room}</p>
                  <p className="mt-1 break-all text-sm text-slate-500">
                    {item.tenant}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                    {item.description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge kind="priority" status={item.priority} />
                    <span className="text-xs text-slate-500">{item.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
      {selectedItem && (
        <Modal
          panelClassName="max-w-2xl p-0"
          isOpen={!!selectedItem}
          onClose={() => {
            if (!saving) setSelectedItem(null);
          }}
        >
          <div className="space-y-6 p-5 sm:p-7">
            <div className="pr-8">
              <p className="mb-2 text-xs font-medium text-blue-700">
                รายละเอียดงานแจ้งซ่อม
              </p>
              <h2 className="break-words text-xl font-semibold text-slate-900">
                {selectedItem.issue}
              </h2>
              <p className="mt-2 break-all text-xs text-slate-500">
                เลขอ้างอิง {selectedItem.id}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <p className="ea-label">ผู้แจ้ง</p>
                <p className="mt-1 break-all text-sm text-slate-800">
                  {selectedItem.tenant}
                </p>
              </div>
              <div>
                <p className="ea-label">ห้องพัก</p>
                <p className="mt-1 text-sm text-slate-800">
                  {selectedItem.room}
                </p>
              </div>
              <div>
                <p className="ea-label mb-2">สถานะงาน</p>
                <StatusBadge
                  kind="maintenance"
                  status={maintenanceStatus(selectedItem.status)}
                />
              </div>
              <div>
                <p className="ea-label mb-2">ความสำคัญ</p>
                <StatusBadge kind="priority" status={selectedItem.priority} />
              </div>
            </div>
            <div>
              <h3 className="ea-label">รายละเอียดปัญหา</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                {selectedItem.description}
              </p>
              <p className="ea-help mt-3">แจ้งเมื่อ {selectedItem.date}</p>
            </div>
            {selectedItem.images.length > 0 && (
              <section aria-label="รูปภาพประกอบ">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileImage size={17} aria-hidden="true" />
                  รูปภาพประกอบ
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selectedItem.images.map((img, index) => (
                    <div
                      key={img.publicId || index}
                      className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={img.url}
                        alt={`รูปประกอบงานแจ้งซ่อม ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}
            {selectedItem.repairLogs.length > 0 && (
              <section aria-label="ประวัติการดำเนินงาน">
                <h3 className="mb-4 text-sm font-semibold text-slate-900">
                  ประวัติการดำเนินงาน
                </h3>
                <ol className="space-y-4 border-l-2 border-slate-200 pl-4">
                  {selectedItem.repairLogs.map((log, index) => (
                    <li key={`${log.updatedAt}-${index}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          kind="maintenance"
                          status={maintenanceStatus(log.status)}
                        />
                        <span className="text-xs text-slate-500">
                          {formatDateTime(log.updatedAt)}
                        </span>
                      </div>
                      {log.note && (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                          {log.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
              {selectedItem.status !== "resolved" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleComplete(selectedItem.id)}
                  className="ea-btn ea-btn-primary"
                >
                  <Check size={17} aria-hidden="true" />
                  ทำงานเสร็จแล้ว
                </button>
              )}
              {selectedItem.status === "resolved" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDelete(selectedItem.id)}
                  className="ea-btn ea-btn-danger"
                >
                  <Trash2 size={17} aria-hidden="true" />
                  ลบงาน
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedItem(null)}
                className="ea-btn ea-btn-secondary"
              >
                <X size={17} aria-hidden="true" />
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </Modal>
      )}
      <ModalAlert
        open={alertOpen}
        type={alertType}
        message={alertMessage}
        onClose={() => {
          setAlertOpen(false);
          setAlertConfirmAction(undefined);
        }}
        onConfirm={alertConfirmAction}
      />
    </section>
  );
}
