"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function RevenueChart({ data }: any) {
  return (
    <div className="ui-card bg-white p-5 sm:p-6 rounded-2xl">
      <h2 className="text-lg font-bold text-slate-900 mb-1">
        กราฟรายได้ทั้งหมด
      </h2>
      <p className="mb-5 text-xs text-slate-500">
        ภาพรวมรายรับแยกตามเดือน · หน่วยบาท
      </p>

      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data}>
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
            tick={{ fontSize: 11, fill: "#64748b" }}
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
            stroke="#2563eb"
            strokeWidth={3}
            dot={{ r: 3, strokeWidth: 2, fill: "white" }}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
