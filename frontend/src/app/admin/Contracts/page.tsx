"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FilePlus2,
  Search,
  FileText,
  Eye,
  Pencil,
  XCircle,
} from "lucide-react";
import { getAllContracts, deleteContract } from "@/services/contracts.service";
import PageState from "@/components/PageState";
import { PageHeader, StatusBadge } from "@/components/ui";
import { formatDateOnly } from "@/lib/format";
import { uiError } from "@/lib/ui-error";
import ModalAlert from "@/components/ModalAlert";

type Contract = {
  _id: string;
  type: string;
  startDate: string;
  endDate: string;
  status: string;
  roomId?: { roomNumber?: string };
  tenantId?: { email?: string; profile?: { fullName?: string } };
};

export default function ContractsPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertMessage, setAlertMessage] = useState("");
  const [alertConfirmAction, setAlertConfirmAction] = useState<
    (() => void) | undefined
  >(undefined);

  const fetchContracts = async () => {
    try {
      setLoading(true);
      setError(null);
      setContracts(await getAllContracts());
    } catch (err) {
      setError(uiError(err, "โหลดสัญญาไม่สำเร็จ"));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchContracts();
  }, []);

  const handleDelete = (id: string) => {
    setAlertType("info");
    setAlertMessage("ต้องการยกเลิกสัญญานี้หรือไม่?");
    setAlertConfirmAction(() => async () => {
      try {
        await deleteContract(id);
        await fetchContracts();
        setAlertType("success");
        setAlertMessage("ยกเลิกสัญญาสำเร็จ");
        setAlertConfirmAction(undefined);
      } catch (err) {
        setAlertType("error");
        setAlertMessage(uiError(err, "ยกเลิกสัญญาไม่สำเร็จ"));
        setAlertConfirmAction(undefined);
      }
    });
    setAlertOpen(true);
  };
  const query = search.trim().toLocaleLowerCase();
  const filtered = contracts.filter(
    (contract) =>
      (status === "all" || contract.status === status) &&
      [
        contract._id,
        contract.roomId?.roomNumber,
        contract.tenantId?.profile?.fullName,
        contract.tenantId?.email,
      ].some((value) => value?.toLocaleLowerCase().includes(query)),
  );
  const typeLabel = (type: string) =>
    type === "monthly" ? "รายเดือน" : type === "yearly" ? "รายปี" : type;
  const actions = (contract: Contract) => (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => router.push(`/admin/Contracts/${contract._id}`)}
        className="ea-btn ea-btn-secondary"
      >
        <Eye size={16} aria-hidden="true" />
        ดูรายละเอียด
      </button>
      <button
        type="button"
        onClick={() =>
          router.push(`/admin/Contracts/${contract._id}?edit=true`)
        }
        className="ea-btn ea-btn-secondary"
      >
        <Pencil size={16} aria-hidden="true" />
        แก้ไข
      </button>
      <button
        type="button"
        disabled={contract.status === "cancelled"}
        onClick={() => handleDelete(contract._id)}
        className="ea-btn ea-btn-danger"
      >
        <XCircle size={16} aria-hidden="true" />
        ยกเลิกสัญญา
      </button>
    </div>
  );

  return (
    <div className="ea-page">
      <PageHeader
        title="จัดการสัญญา"
        eyebrow="สัญญาเช่า"
        description="ตรวจสอบผู้เช่า ระยะเวลาสัญญา และสถานะของแต่ละห้อง"
        action={
          <button
            type="button"
            onClick={() => router.push("/admin/Register")}
            className="ea-btn ea-btn-primary"
          >
            <FilePlus2 size={18} aria-hidden="true" />
            สร้างสัญญา
          </button>
        }
      />
      <section className="ea-panel" aria-label="ค้นหาและกรองสัญญา">
        <div className="ea-filter-bar">
          <div className="min-w-0 flex-1">
            <label className="ea-label" htmlFor="contract-search">
              ค้นหาสัญญา
            </label>
            <div className="relative">
              <Search
                size={18}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="contract-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาห้อง ผู้เช่า อีเมล หรือรหัสสัญญา"
                className="ea-field pl-10"
              />
            </div>
          </div>
          <div className="min-w-0 sm:w-48">
            <label className="ea-label" htmlFor="contract-status">
              สถานะสัญญา
            </label>
            <select
              id="contract-status"
              className="ea-field"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">ทุกสถานะ</option>
              <option value="active">ใช้งานอยู่</option>
              <option value="completed">ครบกำหนด</option>
              <option value="cancelled">ยกเลิกแล้ว</option>
            </select>
          </div>
        </div>
        {!loading && !error && (
          <p role="status" className="ea-help mt-3">
            แสดง {filtered.length} จาก {contracts.length} สัญญา
          </p>
        )}
      </section>
      {loading && <PageState message="กำลังโหลดสัญญา..." />}
      {error && <PageState message={error} error retry={fetchContracts} />}
      {!loading && !error && filtered.length === 0 && (
        <section className="ea-panel text-center">
          <FileText
            size={32}
            className="mx-auto mb-3 text-slate-400"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-slate-900">
            {contracts.length ? "ไม่พบสัญญาที่ตรงกับตัวกรอง" : "ยังไม่มีสัญญา"}
          </h2>
          <p className="ea-help mt-2">
            {contracts.length
              ? "ลองค้นหาด้วยชื่อ ห้อง หรือสถานะอื่น"
              : "เริ่มต้นด้วยการสร้างสัญญาและลงทะเบียนผู้เช่า"}
          </p>
          {contracts.length > 0 && (
            <button
              type="button"
              className="ea-btn ea-btn-secondary mt-4"
              onClick={() => {
                setSearch("");
                setStatus("all");
              }}
            >
              ล้างตัวกรอง
            </button>
          )}
        </section>
      )}
      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="grid gap-4 md:hidden">
            {filtered.map((contract) => (
              <article key={contract._id} className="ea-panel">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="ea-help">หมายเลขห้อง</p>
                    <h2 className="text-xl font-semibold text-slate-900">
                      {contract.roomId?.roomNumber || "—"}
                    </h2>
                  </div>
                  <StatusBadge status={contract.status} kind="contract" />
                </div>
                <p className="font-medium text-slate-800 break-words">
                  {contract.tenantId?.profile?.fullName || "ไม่ระบุชื่อผู้เช่า"}
                </p>
                <p className="ea-help mt-1 break-all">
                  {contract.tenantId?.email || "—"}
                </p>
                <dl className="my-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="ea-help">เริ่มสัญญา</dt>
                    <dd>{formatDateOnly(contract.startDate)}</dd>
                  </div>
                  <div>
                    <dt className="ea-help">สิ้นสุดสัญญา</dt>
                    <dd>{formatDateOnly(contract.endDate)}</dd>
                  </div>
                </dl>
                {actions(contract)}
              </article>
            ))}
          </div>
          <div className="ea-panel hidden overflow-x-auto md:block">
            <table className="ea-table">
              <thead>
                <tr>
                  <th>ห้อง</th>
                  <th>ผู้เช่า</th>
                  <th>ประเภท</th>
                  <th>เริ่มสัญญา</th>
                  <th>สิ้นสุดสัญญา</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((contract) => (
                  <tr key={contract._id}>
                    <td className="font-semibold">
                      {contract.roomId?.roomNumber || "—"}
                    </td>
                    <td>
                      <p className="font-medium">
                        {contract.tenantId?.profile?.fullName || "—"}
                      </p>
                      <p className="ea-help break-all">
                        {contract.tenantId?.email || ""}
                      </p>
                    </td>
                    <td>{typeLabel(contract.type)}</td>
                    <td className="whitespace-nowrap">
                      {formatDateOnly(contract.startDate)}
                    </td>
                    <td className="whitespace-nowrap">
                      {formatDateOnly(contract.endDate)}
                    </td>
                    <td>
                      <StatusBadge status={contract.status} kind="contract" />
                    </td>
                    <td>{actions(contract)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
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
    </div>
  );
}
