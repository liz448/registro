import AttendanceForm from "@/components/attendance-form"
import LiveClock from "@/components/live-clock"
import { getCachedCampusesList } from "@/actions/attendance"
import { GraduationCap, Shield } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"

export default async function Home() {
  const campuses = await getCachedCampusesList()

  return (
    <main className="min-h-[100dvh] relative flex flex-col items-center justify-between overflow-x-hidden overflow-y-auto bg-[#050B06] px-3 py-4 sm:px-5 sm:py-6 md:p-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      {/* Fondo elegante negro profundo (#050B06) con líneas diagonales doradas sutiles */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none z-0"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="portal-gold-diagonals"
            width="72"
            height="72"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="72"
              stroke="#D4AF37"
              strokeWidth="1"
              strokeOpacity="0.08"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#portal-gold-diagonals)" />
        <line x1="-5%" y1="26%" x2="34%" y2="-6%" stroke="#FFD700" strokeWidth="1.8" strokeOpacity="0.35" />
        <line x1="-5%" y1="30%" x2="38%" y2="-6%" stroke="#E87525" strokeWidth="1.2" strokeOpacity="0.3" />
        <line x1="66%" y1="106%" x2="105%" y2="70%" stroke="#FFD700" strokeWidth="1.8" strokeOpacity="0.35" />
        <line x1="62%" y1="106%" x2="105%" y2="66%" stroke="#E87525" strokeWidth="1.2" strokeOpacity="0.3" />
      </svg>

      {/* Acceso discreto al Panel Administrativo (esquina superior izquierda en desktop) */}
      <div className="w-full max-w-[1280px] flex items-center justify-between z-20 mb-2">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#071A0B] hover:bg-[#FFD700] text-[#FFFFFF]/85 hover:text-[#050B06] border border-[#D4AF37]/60 text-[11px] sm:text-xs font-bold transition-all"
        >
          <Shield size={13} className="text-[#FFD700] group-hover:text-[#050B06]" />
          Acceso Administrativo
        </Link>
      </div>

      {/* Reloj flotante solo en pantallas de escritorio grandes (xl+) */}
      <div className="hidden xl:block fixed top-8 right-8 z-20">
        <LiveClock />
      </div>

      <div className="w-full max-w-[760px] mx-auto flex flex-col items-center z-10 relative my-auto">
        {/* Encabezado Institucional */}
        <div className="flex flex-col items-center mb-4 sm:mb-5 md:mb-6 w-full animate-fade-in-up">
          <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 mb-2.5 flex justify-center items-center">
            <img
              src="/logo-transparent.png"
              alt="Escudo Oficial I.E.P. El Buen Maestro"
              className="w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(255,215,0,0.28)]"
            />
          </div>

          <div className="text-center space-y-1">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#FFFFFF] tracking-tight leading-tight">
              I.E.P. El Buen Maestro
            </h1>
            <div className="inline-flex items-center gap-2.5 px-4 sm:px-5 py-1.5 rounded-full bg-[#071A0B] border border-[#D4AF37]/80 mt-1">
              <GraduationCap size={17} className="text-[#FFD700] shrink-0" />
              <div className="text-left">
                <p className="text-[11px] sm:text-xs font-black text-[#FFFFFF] leading-tight">
                  Sistema Institucional de Gestión Educativa
                </p>
                <p className="text-[9px] sm:text-[11px] italic text-[#FFFFFF]/70 leading-tight">
                  Control Académico, Asistencia y Gestión Educativa.
                </p>
              </div>
            </div>
          </div>

          {/* Reloj compacto integrado para celulares y tablets (< xl) */}
          <div className="xl:hidden mt-3">
            <LiveClock compact />
          </div>
        </div>

        {/* Contenedor Principal: Formulario de Marcación de Asistencia */}
        <div className="w-full animate-fade-in-up" style={{ animationDelay: "0.08s" }}>
          <AttendanceForm campuses={campuses} />
        </div>
      </div>

      {/* Pie de Página Institucional */}
      <div className="w-full flex justify-center z-10 mt-5 pt-2 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
        <div className="flex items-center gap-2.5 px-5 py-2 rounded-full bg-[#071A0B]/80 border border-[#D4AF37]/40">
          <img src="/logo-transparent.png" alt="" className="w-4 h-4 object-contain" />
          <p className="text-[#FFFFFF]/75 text-[10px] sm:text-xs font-medium tracking-wide text-center">
            <strong className="text-[#FFFFFF]">I.E.P. El Buen Maestro</strong> &bull; Sistema Institucional &copy; {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </main>
  )
}
