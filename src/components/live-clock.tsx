"use client"
import { useState, useEffect } from "react"
import { Clock } from "lucide-react"

export default function LiveClock({ compact = false }: { compact?: boolean }) {
  const [time, setTime] = useState<Date | null>(null)

  useEffect(() => {
    setTime(new Date())
    const interval = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  if (!time) {
    return compact ? (
      <div className="h-9 w-48 bg-white/10 animate-pulse rounded-full" />
    ) : (
      <div className="h-[120px] w-[230px] bg-[#071A0B] border border-[#D4AF37]/40 animate-pulse rounded-2xl" />
    )
  }

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#071A0B] border border-[#D4AF37]/70 text-[#FFFFFF] shadow-sm">
        <Clock size={14} className="text-[#FFD700] shrink-0" />
        <span className="text-sm sm:text-base font-black tabular-nums tracking-tight text-[#FFD700]">
          {time.toLocaleTimeString("es-PE", { hour12: false })}
        </span>
        <span className="text-[#D4AF37]/50">&bull;</span>
        <span className="text-[11px] sm:text-xs text-[#FFFFFF]/80 capitalize font-medium truncate max-w-[175px] sm:max-w-none">
          {time.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" })}
        </span>
      </div>
    )
  }

  return (
    <div className="bg-[#050B06] border-2 border-[#D4AF37] rounded-2xl p-5 text-[#FFFFFF] shadow-[0_20px_40px_-10px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center transition-all duration-300 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#FFD700] via-[#D4AF37] to-[#E87525]" />
      <Clock size={22} className="text-[#FFD700] mb-1.5" />
      <div className="text-3xl font-black tracking-tight tabular-nums text-[#FFFFFF]">
        {time.toLocaleTimeString("es-PE", { hour12: false })}
      </div>
      <div className="text-[#FFD700]/85 mt-1 text-xs capitalize font-semibold tracking-wide text-center">
        {time.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </div>
    </div>
  )
}
