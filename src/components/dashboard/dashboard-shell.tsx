"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  LayoutDashboard,
  FileText,
  Users,
  Shield,
  LogOut,
  Clock,
  UploadCloud,
  BarChart3,
  Layers,
  Calendar as CalendarIcon,
  ScrollText,
  BookOpen,
  Menu,
  X,
  ChevronDown,
  ShieldCheck,
  ExternalLink,
  User as UserIcon,
} from "lucide-react"

interface DashboardShellProps {
  defaultTab: string
  adminName: string
  tierLabel: string
  campusName: string | null
  currentUserRole: "SUPER_ADMIN" | "ADMIN_SECUNDARIO"
  allowedModules: string[]
  children: React.ReactNode
}

function LiveInstitutionalDateTime() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(timer)
  }, [])

  const dateStr = now
    ? new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
        .format(now)
        .replace(/\./g, "")
        .replace(/\s+de\s+/gi, "-")
        .replace(/\s+/g, "-")
    : "-- --- ----"

  const timeStr = now
    ? new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
        .format(now)
        .toUpperCase()
    : "--:--"

  return (
    <div className="flex flex-wrap items-center gap-4 sm:gap-6 shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#F4F4F2] border border-[#F0D010]/40 flex items-center justify-center text-[#080A08]">
          <CalendarIcon size={18} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#080A08]/55">
            Fecha Actual
          </p>
          <p className="text-xs sm:text-sm font-black text-[#080A08] tabular-nums">
            {dateStr}
          </p>
        </div>
      </div>

      <div className="hidden sm:block h-8 w-px bg-[#F0D010]/40" />

      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#F4F4F2] border border-[#F0D010]/40 flex items-center justify-center text-[#080A08]">
          <Clock size={18} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#080A08]/55">
            Hora
          </p>
          <p className="text-xs sm:text-sm font-black text-[#080A08] tabular-nums">
            {timeStr}
          </p>
        </div>
      </div>
    </div>
  )
}

export function DashboardShell({
  defaultTab,
  adminName,
  tierLabel,
  campusName,
  currentUserRole,
  allowedModules,
  children,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  const hasAccess = (moduleId: string) => allowedModules.includes(moduleId)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const navItemClass =
    "group w-full justify-start gap-3.5 px-4 py-3 text-sm font-bold rounded-full text-[#FFFFFF]/90 hover:bg-white/10 hover:text-[#FFFFFF] data-[state=active]:bg-[#F0D010] data-[state=active]:text-[#080A08] data-[state=active]:shadow-[0_6px_20px_-4px_rgba(240,208,16,0.45)] transition-all duration-200 outline-none cursor-pointer"

  const navIconClass =
    "shrink-0 text-[#F0D010] group-data-[state=active]:text-[#080A08] transition-colors"

  const sidebarContent = (
    <div className="relative h-full w-full bg-[#080A08] text-[#FFFFFF] flex flex-col overflow-hidden border-r-2 border-[#F0D010]">
      {/* Detalle decorativo inferior izquierdo inspirado en la insignia (amarillo dorado + naranja) */}
      <svg
        className="pointer-events-none absolute bottom-0 left-0 w-full h-44 z-0 opacity-95"
        viewBox="0 0 280 180"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,115 Q95,155 245,180 L0,180 Z"
          fill="#F0D010"
          fillOpacity="0.92"
        />
        <path
          d="M0,142 Q85,168 200,180 L0,180 Z"
          fill="#E65020"
          fillOpacity="0.95"
        />
        <path
          d="M0,162 Q60,174 135,180 L0,180 Z"
          fill="#080A08"
        />
      </svg>

      {/* Cabecera Institucional con Escudo */}
      <div className="relative z-10 px-6 pt-6 pb-5 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden absolute top-4 right-4 p-1.5 rounded-full bg-white/10 text-white hover:bg-[#F0D010] hover:text-[#080A08] transition-colors"
          aria-label="Cerrar menú"
        >
          <X size={18} />
        </button>

        <div className="w-20 h-20 mb-2.5 flex items-center justify-center">
          <img
            src="/logo-transparent.png"
            alt="Escudo Oficial I.E.P. El Buen Maestro"
            className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(240,208,16,0.25)]"
          />
        </div>
        <p className="text-sm font-bold tracking-[0.22em] text-[#FFFFFF] uppercase leading-tight">
          I.E.P.
        </p>
        <h2 className="text-lg font-black tracking-tight text-[#FFFFFF] leading-snug mt-0.5">
          El Buen Maestro
        </h2>
        <div className="w-full h-px bg-gradient-to-r from-transparent via-[#F0D010] to-transparent mt-4" />
      </div>

      {/* Menú de Navegación */}
      <div className="relative z-10 flex-1 px-4 py-1 overflow-y-auto no-scrollbar">
        <TabsList className="flex flex-col items-stretch justify-start h-auto bg-transparent p-0 w-full gap-1.5">
          {hasAccess("overview") && (
            <TabsTrigger
              value="overview"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <LayoutDashboard size={18} className={navIconClass} />
              <span>Resumen</span>
            </TabsTrigger>
          )}

          {hasAccess("analytics") && (
            <TabsTrigger
              value="analytics"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <BarChart3 size={18} className={navIconClass} />
              <span>Métricas</span>
            </TabsTrigger>
          )}

          <TabsTrigger id="trigger-upload" value="upload" className="hidden">
            <UploadCloud size={18} /> Carga Masiva
          </TabsTrigger>

          {hasAccess("reports") && (
            <TabsTrigger
              value="reports"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <FileText size={18} className={navIconClass} />
              <span>Exportación</span>
            </TabsTrigger>
          )}

          {hasAccess("rules") && (
            <TabsTrigger
              value="rules"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <Clock size={18} className={navIconClass} />
              <span>Horarios y Tolerancias</span>
            </TabsTrigger>
          )}

          {(hasAccess("rules") || hasAccess("users")) && (
            <TabsTrigger
              value="schedules"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <CalendarIcon size={18} className={navIconClass} />
              <span>Cronograma de Turnos</span>
            </TabsTrigger>
          )}

          {/* Separador fino dorado */}
          <div className="my-2 h-px w-full bg-gradient-to-r from-transparent via-[#F0D010]/40 to-transparent" />

          {hasAccess("users") && (
            <TabsTrigger
              value="users"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <Users size={18} className={navIconClass} />
              <span>Personal Operativo</span>
            </TabsTrigger>
          )}

          {hasAccess("catalogs") && (
            <TabsTrigger
              value="catalogs"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <Layers size={18} className={navIconClass} />
              <span>Sedes & Cursos</span>
            </TabsTrigger>
          )}

          {(hasAccess("admins") || hasAccess("kiosk")) && (
            <TabsTrigger
              value="admins"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <Shield size={18} className={navIconClass} />
              <span>Control de Acceso</span>
            </TabsTrigger>
          )}

          {currentUserRole === "SUPER_ADMIN" && (
            <TabsTrigger
              value="logs"
              onClick={() => setMobileMenuOpen(false)}
              className={navItemClass}
            >
              <ScrollText size={18} className={navIconClass} />
              <span>Informe de Logs</span>
            </TabsTrigger>
          )}

          <TabsTrigger
            value="manuals"
            onClick={() => setMobileMenuOpen(false)}
            className={navItemClass}
          >
            <BookOpen size={18} className={navIconClass} />
            <span>Manuales PDF</span>
          </TabsTrigger>
        </TabsList>
      </div>

      {/* Botón Cerrar Sesión en la parte inferior */}
      <div className="relative z-10 px-6 pb-8 pt-4">
        <form action="/api/logout" method="POST">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-bold text-[#FFFFFF] bg-[#080A08]/90 hover:bg-[#F0D010] hover:text-[#080A08] border border-[#F0D010]/85 rounded-full shadow-md transition-all duration-200 cursor-pointer group"
          >
            <LogOut
              size={17}
              className="text-[#F0D010] group-hover:text-[#080A08] transition-colors"
            />
            <span>Cerrar Sesión</span>
          </button>
        </form>
      </div>
    </div>
  )

  return (
    <Tabs
      defaultValue={defaultTab}
      orientation="vertical"
      className="flex flex-row h-screen w-full bg-[#F4F4F2] overflow-hidden font-sans text-[#080A08]"
    >
      {/* SIDEBAR ESCRITORIO */}
      <aside className="hidden lg:block w-72 shrink-0 h-full z-20 shadow-2xl">
        {sidebarContent}
      </aside>

      {/* SIDEBAR MÓVIL / TABLET (DRAWER) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#080A08]/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl animate-fade-in-up">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* ÁREA PRINCIPAL DERECHA */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#F4F4F2] relative">
        {/* Ola decorativa superior derecha en Negro + Dorado + Naranja (igual a la referencia) */}
        <div className="pointer-events-none absolute top-0 right-0 w-[340px] sm:w-[460px] lg:w-[560px] h-28 overflow-hidden z-0">
          <svg
            viewBox="0 0 560 120"
            className="w-full h-full"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M55,0 C135,88 265,112 560,115 L560,0 Z"
              fill="#F0D010"
              fillOpacity="0.88"
            />
            <path
              d="M78,0 C155,82 285,104 560,108 L560,0 Z"
              fill="#E65020"
              fillOpacity="0.85"
            />
            <path
              d="M92,0 C168,78 295,100 560,104 L560,0 Z"
              fill="#080A08"
            />
          </svg>
        </div>

        {/* ENCABEZADO SUPERIOR */}
        <header className="relative z-20 px-4 sm:px-8 lg:px-10 pt-5 pb-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl bg-[#080A08] text-[#F0D010] border border-[#F0D010]/60 flex items-center justify-center shrink-0 shadow-sm cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu size={20} />
            </button>

            {/* Línea vertical dorada institucional */}
            <div className="w-1.5 h-11 bg-[#F0D010] rounded-full shrink-0 shadow-[0_0_10px_rgba(240,208,16,0.45)]" />

            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#080A08] tracking-tight leading-tight truncate">
                Centro de Control
              </h1>
              <p className="text-xs sm:text-sm font-medium italic text-[#080A08]/65 truncate">
                Gestión y Monitoreo en Tiempo Real —{" "}
                {campusName ? `Sede: ${campusName}` : "Todas las Sedes"}
              </p>
            </div>
          </div>

          {/* Perfil del Administrador con menú desplegable */}
          <div className="relative shrink-0" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 sm:gap-3 bg-[#FFFFFF] py-1.5 pl-2 pr-3 sm:pr-4 rounded-full border-2 border-[#F0D010]/80 shadow-[0_6px_18px_-4px_rgba(8,10,8,0.28)] hover:border-[#F0D010] transition-all cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-[#080A08] text-[#F0D010] font-black text-xs flex items-center justify-center border border-[#F0D010]/70 shrink-0">
                {adminName ? (
                  adminName.slice(0, 2).toUpperCase()
                ) : (
                  <UserIcon size={16} />
                )}
              </div>
              <div className="text-right hidden sm:block max-w-[200px]">
                <p className="text-xs font-black text-[#080A08] uppercase tracking-tight truncate">
                  {adminName || "Administrador"}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#080A08]/60 font-bold truncate">
                  {tierLabel} {campusName ? `(${campusName})` : ""}
                </p>
              </div>
              <ChevronDown
                size={15}
                className={`text-[#080A08]/70 transition-transform ${
                  profileMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#FFFFFF] border-2 border-[#F0D010] shadow-xl p-3 z-50 animate-fade-in-up">
                <div className="px-3 py-2.5 border-b border-[#F4F4F2]">
                  <p className="text-xs font-black text-[#080A08] uppercase truncate">
                    {adminName}
                  </p>
                  <p className="text-[11px] font-semibold text-[#080A08]/60 mt-0.5">
                    {tierLabel} • {campusName || "Todas las Sedes"}
                  </p>
                </div>
                <div className="pt-2 space-y-1">
                  <Link
                    href="/"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#080A08] hover:bg-[#F4F4F2] transition-colors"
                  >
                    <ExternalLink size={14} className="text-[#E65020]" />
                    Ir al Portal de Marcación
                  </Link>
                  <form action="/api/logout" method="POST">
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#E65020] hover:bg-[#E65020]/10 transition-colors cursor-pointer"
                    >
                      <LogOut size={14} />
                      Cerrar Sesión
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* CONTENIDO PRINCIPAL CON SCROLL */}
        <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 lg:px-10 pb-10 no-scrollbar">
          <div className="max-w-[1400px] mx-auto space-y-6">
            {/* Banner Institucional "Sistema de Asistencia Educativa" + Fecha y Hora en Vivo */}
            <div className="rounded-2xl bg-gradient-to-r from-[#F0D010]/20 via-[#FFFFFF] to-[#FFFFFF] border border-[#F0D010]/70 px-4 sm:px-6 py-3.5 shadow-[0_6px_22px_-8px_rgba(8,10,8,0.1)] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#080A08] border-2 border-[#F0D010] flex items-center justify-center text-[#F0D010] shadow-sm shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#080A08] leading-tight">
                    Sistema de Asistencia Educativa
                  </h2>
                  <p className="text-xs italic font-medium text-[#080A08]/65">
                    Control eficiente, gestión inteligente
                  </p>
                </div>
              </div>

              <LiveInstitutionalDateTime />
            </div>

            {children}
          </div>
        </main>
      </div>
    </Tabs>
  )
}
