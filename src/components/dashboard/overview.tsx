"use client"

import { useState, useMemo, useEffect } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Users,
  Check,
  LogOut,
  X,
  BarChart3,
  GraduationCap,
  UserCog,
  Loader2,
  ClipboardList,
} from "lucide-react"
import { DashboardChart } from "@/components/dashboard-chart"
import { limaDayKey, formatLimaTime } from "@/lib/timezone"
import { regularizeMissingExitAction } from "@/actions/attendance"
import { toast } from "sonner"

function KpiCornerAccent() {
  return (
    <svg
      className="pointer-events-none absolute bottom-0 right-0 w-24 h-12"
      viewBox="0 0 100 50"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M22,50 Q68,42 100,12 L100,50 Z" fill="#F0D010" fillOpacity="0.9" />
      <path d="M52,50 Q80,44 100,26 L100,50 Z" fill="#E65020" fillOpacity="0.92" />
    </svg>
  )
}

export function DashboardOverview({
  records,
  weekly,
}: {
  records: any[]
  weekly: { label: string; total: number }[]
}) {
  const [localRecords, setLocalRecords] = useState<any[]>(records)

  useEffect(() => {
    setLocalRecords(records)
  }, [records])

  const todayKey = limaDayKey(new Date())
  const todayRecords = useMemo(
    () => localRecords.filter((r) => limaDayKey(new Date(r.timestamp)) === todayKey),
    [localRecords, todayKey]
  )

  // Identificar qué registros de ENTRADA de hoy siguen abiertos (sin SALIDA posterior del mismo usuario hoy)
  const openEntryIds = useMemo(() => {
    const asc = [...todayRecords].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    )
    const openByUser = new Map<string, string>()
    for (const r of asc) {
      const uid = r.user?.id || r.userId
      if (!uid) continue
      if (r.type === "ENTRADA") {
        openByUser.set(uid, r.id)
      } else if (r.type === "SALIDA") {
        openByUser.delete(uid)
      }
    }
    return new Set<string>(openByUser.values())
  }, [todayRecords])

  const [regModalRecord, setRegModalRecord] = useState<any | null>(null)
  const [regExitTime, setRegExitTime] = useState<string>("")
  const [regReason, setRegReason] = useState<string>("Olvidó marcar salida")
  const [isSubmittingReg, setIsSubmittingReg] = useState<boolean>(false)

  const openRegularizeModal = (record: any) => {
    setRegModalRecord(record)
    const nowHHMM = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date())
    setRegExitTime(nowHHMM)
    setRegReason("Olvidó marcar salida")
  }

  const handleConfirmRegularize = async () => {
    if (!regModalRecord) return
    const uid = regModalRecord.user?.id || regModalRecord.userId
    if (!uid) return

    setIsSubmittingReg(true)
    try {
      const res = await regularizeMissingExitAction({
        userId: uid,
        entryRecordId: regModalRecord.id,
        exitTimeHHMM: regExitTime,
        dateStr: todayKey,
        campusName: regModalRecord.campus?.name,
        courseName: regModalRecord.course?.name,
        reason: regReason,
      })

      if (res.success && res.createdRecord) {
        toast.success(res.message)
        const newRow = {
          id: res.createdRecord.id,
          type: res.createdRecord.type,
          status: res.createdRecord.status,
          timestamp: res.createdRecord.timestamp,
          userId: uid,
          user: regModalRecord.user,
          campus: regModalRecord.campus,
          course: regModalRecord.course,
        }
        setLocalRecords((prev) => [newRow, ...prev])
        setRegModalRecord(null)
      } else {
        toast.error(res.message)
      }
    } catch {
      toast.error("Error al regularizar la salida.")
    } finally {
      setIsSubmittingReg(false)
    }
  }

  const totalHoy = todayRecords.length
  const entradas = todayRecords.filter((r) => r.type === "ENTRADA").length
  const salidas = todayRecords.filter((r) => r.type === "SALIDA").length

  const docentes = todayRecords.filter((r) => r.user?.role === "DOCENTE").length
  const administrativos = todayRecords.filter((r) => r.user?.role === "ADMINISTRATIVO").length

  const roleTotal = docentes + administrativos
  const docentesPct = roleTotal > 0 ? Math.round((docentes / roleTotal) * 100) : 0
  const adminPct = roleTotal > 0 ? 100 - docentesPct : 0
  const attendanceGeneralPct = entradas > 0 ? Math.min(100, Math.round((salidas / entradas) * 100)) : 0
  const donutPct = roleTotal > 0 ? Math.max(docentesPct, attendanceGeneralPct) : 0

  const radius = 42
  const circumference = 2 * Math.PI * radius
  const docentesStroke = roleTotal > 0 ? (docentes / roleTotal) * circumference : 0
  const adminStroke = roleTotal > 0 ? (administrativos / roleTotal) * circumference : 0

  const chartData = weekly.map((d, i) => ({
    date: i === weekly.length - 1 ? "Hoy" : d.label,
    total: d.total,
  }))

  return (
    <div className="space-y-6">
      {/* 4 TARJETAS KPI PRINCIPALES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-5 animate-fade-in-up">
        {/* Flujo Total Hoy */}
        <div className="relative overflow-hidden rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 p-5 shadow-[0_6px_22px_-8px_rgba(8,10,8,0.1)] hover:shadow-[0_12px_28px_-8px_rgba(8,10,8,0.16)] transition-all">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#080A08] border-2 border-[#F0D010] flex items-center justify-center text-[#F0D010] shrink-0 shadow-sm">
              <Users size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-[#080A08] tracking-tight">
                Flujo Total Hoy
              </p>
              <p className="text-3xl sm:text-4xl font-black text-[#080A08] mt-1 tabular-nums leading-none">
                {totalHoy}
              </p>
              <p className="text-[11px] font-medium text-[#080A08]/55 mt-1.5">
                Que hayan pasado
              </p>
            </div>
          </div>
          <KpiCornerAccent />
        </div>

        {/* Entradas */}
        <div className="relative overflow-hidden rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 p-5 shadow-[0_6px_22px_-8px_rgba(8,10,8,0.1)] hover:shadow-[0_12px_28px_-8px_rgba(8,10,8,0.16)] transition-all">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#080A08] border-2 border-[#F0D010] flex items-center justify-center text-[#F0D010] shrink-0 shadow-sm">
              <Check size={24} strokeWidth={3} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-[#080A08] tracking-tight">
                Entradas
              </p>
              <p className="text-3xl sm:text-4xl font-black text-[#080A08] mt-1 tabular-nums leading-none">
                {entradas}
              </p>
              <p className="text-[11px] font-medium text-[#080A08]/55 mt-1.5">
                Registros de ingreso
              </p>
            </div>
          </div>
          <KpiCornerAccent />
        </div>

        {/* Salidas */}
        <div className="relative overflow-hidden rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 p-5 shadow-[0_6px_22px_-8px_rgba(8,10,8,0.1)] hover:shadow-[0_12px_28px_-8px_rgba(8,10,8,0.16)] transition-all">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#080A08] border-2 border-[#F0D010] flex items-center justify-center text-[#F0D010] shrink-0 shadow-sm">
              <LogOut size={21} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-[#080A08] tracking-tight">
                Salidas
              </p>
              <p className="text-3xl sm:text-4xl font-black text-[#080A08] mt-1 tabular-nums leading-none">
                {salidas}
              </p>
              <p className="text-[11px] font-medium text-[#080A08]/55 mt-1.5">
                Registros de salida
              </p>
            </div>
          </div>
          <KpiCornerAccent />
        </div>

        {/* Sin Salida Hoy */}
        <div className="relative overflow-hidden rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 p-5 shadow-[0_6px_22px_-8px_rgba(8,10,8,0.1)] hover:shadow-[0_12px_28px_-8px_rgba(8,10,8,0.16)] transition-all">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#080A08] border-2 border-[#F0D010] flex items-center justify-center text-[#F0D010] shrink-0 shadow-sm">
              <X size={23} strokeWidth={3} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-[#080A08] tracking-tight">
                Sin Salida Hoy
              </p>
              <p
                className={`text-3xl sm:text-4xl font-black mt-1 tabular-nums leading-none ${
                  openEntryIds.size > 0 ? "text-[#E65020]" : "text-[#080A08]"
                }`}
              >
                {openEntryIds.size}
              </p>
              <p className="text-[11px] font-medium text-[#080A08]/55 mt-1.5">
                Usuarios sin registro
              </p>
            </div>
          </div>
          <KpiCornerAccent />
        </div>
      </div>

      {/* FLUJO SEMANAL + ASISTENCIA POR ROL (HOY) */}
      <div
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-in-up"
        style={{ animationDelay: "0.08s" }}
      >
        {/* Flujo Semanal */}
        <section className="lg:col-span-7 xl:col-span-7 rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 shadow-[0_8px_24px_-8px_rgba(8,10,8,0.1)] overflow-hidden flex flex-col">
          <div className="bg-[#080A08] px-5 py-3.5 border-b-2 border-[#F0D010] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BarChart3 size={19} className="text-[#F0D010]" />
              <h3 className="text-sm sm:text-base font-black text-[#FFFFFF] tracking-tight">
                Flujo Semanal
              </h3>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-[#F0D010]/70 text-[11px] font-bold text-[#FFFFFF]">
              Esta Semana
            </span>
          </div>
          <div className="p-4 sm:p-5 flex-1">
            <DashboardChart data={chartData} />
          </div>
        </section>

        {/* Asistencia por Rol (Hoy) */}
        <section className="lg:col-span-5 xl:col-span-5 rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 shadow-[0_8px_24px_-8px_rgba(8,10,8,0.1)] overflow-hidden flex flex-col">
          <div className="bg-[#080A08] px-5 py-3.5 border-b-2 border-[#F0D010] flex items-center gap-2.5">
            <Users size={19} className="text-[#F0D010]" />
            <h3 className="text-sm sm:text-base font-black text-[#FFFFFF] tracking-tight">
              Asistencia por Rol (Hoy)
            </h3>
          </div>

          <div className="p-5 flex-1 flex flex-col sm:flex-row items-center justify-between gap-6">
            {/* Lista Docentes / Administrativos */}
            <div className="w-full sm:flex-1 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#F4F4F2]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F4F4F2] border border-[#F0D010]/45 flex items-center justify-center text-[#080A08]">
                    <GraduationCap size={20} />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-[#080A08] block">
                      Docentes
                    </span>
                    <span className="text-[11px] font-semibold text-[#080A08]/55">
                      {docentesPct}% del total
                    </span>
                  </div>
                </div>
                <span className="text-2xl font-black text-[#080A08] tabular-nums">
                  {docentes}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F4F4F2] border border-[#E65020]/35 flex items-center justify-center text-[#080A08]">
                    <UserCog size={20} />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-[#080A08] block">
                      Administrativos
                    </span>
                    <span className="text-[11px] font-semibold text-[#080A08]/55">
                      {adminPct}% del total
                    </span>
                  </div>
                </div>
                <span className="text-2xl font-black text-[#080A08] tabular-nums">
                  {administrativos}
                </span>
              </div>
            </div>

            {/* Gráfico Circular de Porcentajes */}
            <div className="flex flex-col items-center shrink-0">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 110 110">
                  <circle
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke="#080A08"
                    strokeWidth="12"
                  />
                  {roleTotal > 0 && (
                    <>
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="none"
                        stroke="#F0D010"
                        strokeWidth="12"
                        strokeDasharray={`${docentesStroke} ${circumference}`}
                        strokeLinecap="butt"
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="none"
                        stroke="#E65020"
                        strokeWidth="12"
                        strokeDasharray={`${adminStroke} ${circumference}`}
                        strokeDashoffset={-docentesStroke}
                        strokeLinecap="butt"
                      />
                    </>
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-[#080A08] tabular-nums">
                    {roleTotal > 0 ? `${donutPct}%` : "0%"}
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold text-[#080A08]/70 mt-1">
                Asistencia General
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* MARCACIONES DEL DÍA */}
      <section
        className="rounded-2xl bg-[#FFFFFF] border border-[#F0D010]/70 shadow-[0_8px_24px_-8px_rgba(8,10,8,0.1)] overflow-hidden animate-fade-in-up"
        style={{ animationDelay: "0.14s" }}
      >
        <div className="bg-[#080A08] px-6 py-4 border-b-2 border-[#F0D010] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ClipboardList size={19} className="text-[#F0D010]" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#FFFFFF] tracking-tight">
                Marcaciones del Día
              </h3>
              <p className="text-[11px] font-medium text-[#FFFFFF]/65">
                Registros de asistencia procesados hoy. Si alguien olvidó marcar su salida, regularízala desde su fila de entrada.
              </p>
            </div>
          </div>
          <span className="self-start sm:self-center px-3 py-1 rounded-full bg-[#F0D010] text-[#080A08] text-xs font-black">
            {todayRecords.length} registro{todayRecords.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F4F4F2]">
              <TableRow className="border-[#E5E5DF] hover:bg-transparent">
                <TableHead className="px-6 font-black text-xs uppercase tracking-wider text-[#080A08]/70">
                  Nombre
                </TableHead>
                <TableHead className="font-black text-xs uppercase tracking-wider text-[#080A08]/70">
                  Rol
                </TableHead>
                <TableHead className="font-black text-xs uppercase tracking-wider text-[#080A08]/70">
                  Tipo / Acción
                </TableHead>
                <TableHead className="px-6 text-right font-black text-xs uppercase tracking-wider text-[#080A08]/70">
                  Hora de Registro
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {todayRecords.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center py-10 text-[#080A08]/55 font-medium"
                  >
                    Aún no se han registrado marcaciones el día de hoy.
                  </TableCell>
                </TableRow>
              ) : (
                todayRecords.map((record) => {
                  const isOpenEntry = openEntryIds.has(record.id)
                  return (
                    <TableRow
                      key={record.id}
                      className="border-[#F4F4F2] transition-colors hover:bg-[#F4F4F2]/60"
                    >
                      <TableCell className="px-6 py-3.5">
                        <p className="font-bold text-[#080A08]">{record.user.name}</p>
                        <p className="text-xs text-[#080A08]/50 font-medium">
                          DNI: {record.user.dni}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#F4F4F2] text-[#080A08] border border-[#F0D010]/40">
                          {record.user?.role}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-widest ${
                              record.type === "ENTRADA"
                                ? "bg-[#080A08] text-[#F0D010] border border-[#F0D010]/60"
                                : "bg-[#F4F4F2] text-[#080A08] border border-[#080A08]/20"
                            }`}
                          >
                            {record.type}
                          </span>
                          {isOpenEntry && (
                            <button
                              type="button"
                              onClick={() => openRegularizeModal(record)}
                              className="px-2.5 py-1 rounded-full bg-[#E65020]/10 hover:bg-[#E65020] text-[#E65020] hover:text-[#FFFFFF] border border-[#E65020]/40 text-[10px] font-black flex items-center gap-1 transition-colors cursor-pointer"
                              title="Registrar manualmente la salida si olvidó marcarla"
                            >
                              <LogOut size={11} /> Regularizar Salida
                            </button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-6 text-right text-[#080A08] text-sm font-black tabular-nums">
                        {formatLimaTime(new Date(record.timestamp))}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Modal de Regularización Manual de Salida */}
      {regModalRecord && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#080A08]/65 backdrop-blur-xs p-4 animate-fade-in-up">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFFFF] p-6 shadow-2xl border-2 border-[#F0D010] space-y-4">
            <div className="flex items-start justify-between border-b border-[#F4F4F2] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#080A08] text-[#F0D010] border border-[#F0D010] flex items-center justify-center">
                  <LogOut size={17} />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#080A08]">
                    Regularizar Salida Manualmente
                  </h3>
                  <p className="text-xs font-medium text-[#080A08]/60">
                    {regModalRecord.user?.name} (DNI: {regModalRecord.user?.dni})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRegModalRecord(null)}
                className="p-1.5 rounded-xl text-[#080A08]/50 hover:text-[#080A08] hover:bg-[#F4F4F2] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="rounded-xl bg-[#F4F4F2] border border-[#F0D010]/40 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="font-bold text-[#080A08]/60">Entrada registrada:</span>
                <span className="font-black text-[#080A08]">
                  {formatLimaTime(new Date(regModalRecord.timestamp))}
                </span>
              </div>
              {regModalRecord.campus?.name && (
                <div className="flex justify-between">
                  <span className="font-bold text-[#080A08]/60">Sede:</span>
                  <span className="font-bold text-[#080A08]">{regModalRecord.campus.name}</span>
                </div>
              )}
              {regModalRecord.course?.name && (
                <div className="flex justify-between">
                  <span className="font-bold text-[#080A08]/60">Curso:</span>
                  <span className="font-bold text-[#080A08] truncate max-w-[220px]">
                    {regModalRecord.course.name}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-[#080A08] block mb-1">
                  Hora de Salida a Registrar
                </label>
                <Input
                  type="time"
                  value={regExitTime}
                  onChange={(e) => setRegExitTime(e.target.value)}
                  className="h-11 rounded-xl bg-[#F4F4F2] border-[#080A08]/20 font-black text-[#080A08] text-base"
                />
              </div>
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-[#080A08] block mb-1">
                  Observación / Motivo
                </label>
                <Input
                  value={regReason}
                  onChange={(e) => setRegReason(e.target.value)}
                  placeholder="Ej. Olvidó marcar salida"
                  className="h-10 rounded-xl bg-[#F4F4F2] border-[#080A08]/20 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F4F4F2]">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmittingReg}
                onClick={() => setRegModalRecord(null)}
                className="h-10 px-4 rounded-xl text-xs font-bold border-[#080A08]/20 text-[#080A08] cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={isSubmittingReg || !regExitTime}
                onClick={handleConfirmRegularize}
                className="h-10 px-5 rounded-xl bg-[#080A08] hover:bg-[#080A08]/90 text-[#FFFFFF] border-2 border-[#F0D010] font-black text-xs cursor-pointer flex items-center gap-1.5"
              >
                {isSubmittingReg ? (
                  <Loader2 size={14} className="animate-spin text-[#F0D010]" />
                ) : (
                  <LogOut size={14} className="text-[#F0D010]" />
                )}
                Guardar Salida ({regExitTime})
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
