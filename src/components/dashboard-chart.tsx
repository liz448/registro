"use client"
import { Line, LineChart, CartesianGrid, XAxis, Tooltip, ResponsiveContainer, YAxis } from "recharts"
import { ChartConfig, ChartContainer, ChartTooltipContent } from "@/components/ui/chart"

export function DashboardChart({ data }: { data: any[] }) {
  const chartConfig = {
    total: {
      label: "Asistencias",
      color: "#F0D010",
    },
  } satisfies ChartConfig

  return (
    <ChartContainer config={chartConfig} className="h-[230px] w-full mt-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 18, right: 20, left: -12, bottom: 4 }}>
          <CartesianGrid
            vertical={true}
            horizontal={true}
            strokeDasharray="3 3"
            opacity={0.7}
            stroke="#E5E5DF"
          />

          <XAxis
            dataKey="date"
            tickLine={false}
            tickMargin={12}
            axisLine={{ stroke: "#D4D4CE" }}
            tick={{ fill: "#080A08", fontSize: 12, fontWeight: 700 }}
          />

          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={{ stroke: "#D4D4CE" }}
            tick={{ fill: "#52524E", fontSize: 12, fontWeight: 700 }}
            tickMargin={10}
            width={40}
          />

          <Tooltip content={<ChartTooltipContent />} />

          <Line
            type="monotone"
            dataKey="total"
            stroke="#F0D010"
            strokeWidth={3.5}
            dot={{ fill: "#F0D010", stroke: "#080A08", strokeWidth: 1.5, r: 5 }}
            activeDot={{ r: 7, fill: "#E65020", stroke: "#F0D010", strokeWidth: 3 }}
            animationDuration={1200}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  )
}
