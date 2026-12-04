"use client"
import { useState } from "react"
import { loginAction } from "@/actions/auth"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Lock,
  User,
  ArrowLeft,
  Eye,
  EyeOff,
  GraduationCap,
  LogIn,
  Wifi,
  MapPin,
  Users,
} from "lucide-react"
import Link from "next/link"

export default function LoginPage() {
  const [dni, setDni] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await loginAction(dni, password)
      if (res && res.success) {
        toast.success("¡Bienvenido al Sistema Institucional de la I.E.P. El Buen Maestro!")
        window.location.href = "/dashboard"
      } else {
        toast.error(res?.message || "Credenciales incorrectas. Verifique sus datos.")
        setLoading(false)
      }
    } catch {
      toast.error("Ocurrió un error de conexión. Intente nuevamente.")
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#050B06] flex flex-col justify-between relative overflow-hidden">
      {/* Fondo elegante negro profundo (#050B06) con líneas diagonales doradas sutiles */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-0"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="login-gold-diagonals"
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
              strokeOpacity="0.09"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#login-gold-diagonals)" />

        {/* Trazos diagonales dorados y destello sutil */}
        <line x1="-5%" y1="30%" x2="36%" y2="-6%" stroke="#FFD700" strokeWidth="2" strokeOpacity="0.4" />
        <line x1="-5%" y1="34%" x2="40%" y2="-6%" stroke="#E87525" strokeWidth="1.2" strokeOpacity="0.35" />
        <line x1="66%" y1="106%" x2="105%" y2="68%" stroke="#FFD700" strokeWidth="2" strokeOpacity="0.4" />
        <line x1="62%" y1="106%" x2="105%" y2="64%" stroke="#E87525" strokeWidth="1.2" strokeOpacity="0.35" />
      </svg>

      {/* Enlace discreto para volver al portal de marcación */}
      <div className="relative z-20 px-4 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between">
        <Link
          href="/"
          className="text-[#FFFFFF]/75 hover:text-[#FFD700] flex items-center gap-2 text-xs sm:text-sm font-semibold transition-colors"
        >
          <ArrowLeft size={17} /> Volver al Registro de Asistencia
        </Link>
      </div>

      {/* Contenido Central */}
      <div className="relative z-10 w-full max-w-[520px] mx-auto px-4 py-4 sm:py-6 flex flex-col items-center my-auto animate-fade-in-up">
        {/* Escudo Oficial */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 mb-2.5 flex items-center justify-center">
          <img
            src="/logo-transparent.png"
            alt="Escudo Oficial I.E.P. El Buen Maestro"
            className="w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(255,215,0,0.28)]"
          />
        </div>

        {/* Nombre Institucional */}
        <div className="text-center mb-3.5">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#FFFFFF] tracking-tight leading-tight">
            I.E.P. El Buen Maestro
          </h1>
          <div className="flex items-center justify-center gap-3 mt-1.5">
            <span className="h-px w-10 sm:w-14 bg-gradient-to-r from-transparent to-[#D4AF37]" />
            <p className="text-xs sm:text-sm italic text-[#FFFFFF]/80 font-medium">
              &ldquo;Formando hoy, los líderes del mañana&rdquo;
            </p>
            <span className="h-px w-10 sm:w-14 bg-gradient-to-l from-transparent to-[#D4AF37]" />
          </div>
        </div>

        {/* Banner Píldora Institucional */}
        <div className="w-full rounded-full bg-gradient-to-r from-[#071A0B] via-[#050B06] to-[#071A0B] border border-[#D4AF37] px-4 sm:px-6 py-2.5 mb-5 shadow-[0_10px_28px_-10px_rgba(255,215,0,0.22)] flex items-center justify-center gap-3">
          <GraduationCap size={24} className="text-[#FFD700] shrink-0" />
          <div className="text-center sm:text-left">
            <p className="text-xs sm:text-sm font-black text-[#FFFFFF] leading-tight">
              Sistema Institucional de Gestión Educativa
            </p>
            <p className="text-[10px] sm:text-xs italic text-[#FFFFFF]/70">
              Control Académico, Asistencia y Gestión Educativa.
            </p>
          </div>
        </div>

        {/* Tarjeta Central Blanca con Borde Dorado */}
        <div className="w-full bg-[#FFFFFF] rounded-3xl border-2 border-[#D4AF37] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] px-5 py-6 sm:px-9 sm:py-8">
          {/* Estado e Identificación de Sede */}
          <div className="flex items-center justify-center gap-3 mb-4 pb-3 border-b border-[#050B06]/10 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#071A0B]/10 text-[#071A0B] border border-[#071A0B]/20">
              <Wifi size={12} className="text-[#071A0B]" /> En Línea
            </span>
            <span className="h-4 w-px bg-[#D4AF37]/60" />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD700]/15 text-[#050B06] border border-[#D4AF37]/60">
              <MapPin size={12} className="text-[#E87525]" /> Sede Institucional
            </span>
          </div>

          <div className="text-center mb-6">
            <div className="flex items-center justify-center gap-2.5">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4AF37]" />
              <div className="flex items-center gap-2">
                <Users size={20} className="text-[#050B06]" />
                <h2 className="text-lg sm:text-xl font-black text-[#050B06] tracking-tight">
                  Acceso al Sistema
                </h2>
              </div>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4AF37]" />
            </div>
            <p className="text-xs sm:text-sm italic text-[#050B06]/65 font-medium mt-1">
              Ingresa tus credenciales seguras
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative flex items-center">
              <div className="absolute left-2.5 w-8 h-8 rounded-full bg-[#050B06] border border-[#FFD700] flex items-center justify-center text-[#FFD700] pointer-events-none">
                <User size={15} />
              </div>
              <Input
                placeholder="DNI o Usuario"
                className="pl-13 h-12 sm:h-13 bg-[#FFFFFF] border-[#D4AF37]/80 text-[#050B06] placeholder:text-[#050B06]/45 font-semibold rounded-full focus-visible:border-[#FFD700] focus-visible:ring-[#FFD700]/40"
                value={dni}
                onChange={(e) => setDni(e.target.value)}
                required
              />
            </div>

            <div className="relative flex items-center">
              <div className="absolute left-2.5 w-8 h-8 rounded-full bg-[#050B06] border border-[#FFD700] flex items-center justify-center text-[#FFD700] pointer-events-none">
                <Lock size={15} />
              </div>
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Contraseña"
                className="pl-13 pr-12 h-12 sm:h-13 bg-[#FFFFFF] border-[#D4AF37]/80 text-[#050B06] placeholder:text-[#050B06]/45 font-semibold rounded-full focus-visible:border-[#FFD700] focus-visible:ring-[#FFD700]/40"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-4 text-[#050B06]/55 hover:text-[#050B06] focus:outline-none transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 sm:h-13 text-sm sm:text-base font-black bg-[#050B06] hover:bg-[#071A0B] text-[#FFFFFF] border-2 border-[#FFD700] rounded-full shadow-[0_10px_24px_-8px_rgba(5,11,6,0.55)] transition-all hover:-translate-y-0.5 cursor-pointer mt-2 flex items-center justify-center gap-2"
            >
              <LogIn size={18} className="text-[#FFD700]" />
              {loading ? "Verificando identidad..." : "Iniciar Sesión"}
            </Button>
          </form>
        </div>
      </div>

      {/* Pie de Página Institucional */}
      <footer className="relative z-10 w-full border-t border-[#D4AF37]/40 bg-[#050B06]/90 py-3 px-4">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-2.5 text-[11px] sm:text-xs text-[#FFFFFF]/75 font-medium">
          <img
            src="/logo-transparent.png"
            alt=""
            className="w-5 h-5 object-contain"
          />
          <span>
            <strong className="text-[#FFFFFF]">I.E.P. El Buen Maestro</strong> | Sistema Institucional &copy; {new Date().getFullYear()}
          </span>
        </div>
      </footer>
    </div>
  )
}
