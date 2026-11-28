"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ChartNoAxesCombined } from "lucide-react";
import { formatMoney } from "@/lib/format";

export default function RevenueChart({
  data,
}: {
  data: { month: string; revenue: number }[];
}) {
  return (
    <section aria-label="กราฟรายได้" className="ea-panel">
      <div className="mb-5 flex items-start gap-3">
        <span className="rounded-xl bg-[#eeedff] p-2.5 text-[#6656bb]">
          <ChartNoAxesCombined aria-hidden="true" size={21} />
        </span>
        <div>
          <h2 className="text-base font-semibold text-[#343759]">
            รายรับแต่ละเดือน
          </h2>
          <p className="mt-1 text-xs text-[#74768f]">
            ภาพรวมรายรับแยกตามเดือน · หน่วยบาท
          </p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 text-sm text-slate-500">
          <ChartNoAxesCombined aria-hidden="true" size={28} />
          <p>ยังไม่มีข้อมูลรายรับสำหรับแสดงกราฟ</p>
        </div>
      ) : (
        <>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data}>
                <CartesianGrid
                  vertical={false}
                  stroke="#eeedf6"
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis
                  width={48}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickFormatter={(value: number) =>
                    value >= 1000 ? `${value / 1000}k` : String(value)
                  }
                />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }}
                  formatter={(value) => [
                    Number(value).toLocaleString("th-TH") + " บาท",
                    "รายรับ",
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#7770de"
                  strokeWidth={3}
                  dot={{ r: 3, strokeWidth: 2, fill: "white" }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>รายรับแยกตามเดือน</caption>
            <thead>
              <tr>
                <th scope="col">เดือน</th>
                <th scope="col">รายรับ</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item, index) => (
                <tr key={`${item.month}-${index}`}>
                  <th scope="row">{item.month}</th>
                  <td>{formatMoney(item.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
