"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { loginAction } from "@/actions/auth"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Lock, User, ArrowLeft, Eye, EyeOff } from "lucide-react"
import Link from "next/link"

export default function LoginPage() {
  const router = useRouter()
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
        toast.success("¡Bienvenido al Panel Administrativo!")
        window.location.href = "/dashboard"
      } else {
        toast.error(res?.message || "Error desconocido al iniciar sesión")
        setLoading(false)
      }
    } catch (error) {
      toast.error("Ocurrió un error grave de conexión.")
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#001000] flex flex-col items-center justify-center px-4 py-16 sm:p-8 relative overflow-hidden">
      {/* Fondo decorativo: líneas diagonales en amarillo dorado (#F0E010) */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-0"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="diagonal-gold-lines"
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="64"
              stroke="#F0E010"
              strokeWidth="1"
              strokeOpacity="0.08"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#diagonal-gold-lines)" />

        {/* Líneas diagonales de acento institucional */}
        <line
          x1="-5%"
          y1="22%"
          x2="38%"
          y2="-8%"
          stroke="#F0E010"
          strokeWidth="1.5"
          strokeOpacity="0.35"
        />
        <line
          x1="-5%"
          y1="26%"
          x2="42%"
          y2="-8%"
          stroke="#F0E010"
          strokeWidth="1"
          strokeOpacity="0.18"
        />
        <line
          x1="62%"
          y1="108%"
          x2="105%"
          y2="74%"
          stroke="#F0E010"
          strokeWidth="1.5"
          strokeOpacity="0.35"
        />
        <line
          x1="58%"
          y1="108%"
          x2="105%"
          y2="70%"
          stroke="#F0E010"
          strokeWidth="1"
          strokeOpacity="0.18"
        />
        <line
          x1="72%"
          y1="-5%"
          x2="108%"
          y2="32%"
          stroke="#F0E010"
          strokeWidth="1"
          strokeOpacity="0.22"
        />
      </svg>

      {/* Marca de agua del escudo institucional en el lateral izquierdo */}
      <div
        className="pointer-events-none select-none fixed left-[-14%] sm:left-[-8%] md:left-[-3%] lg:left-[2%] top-1/2 -translate-y-1/2 z-0 w-[300px] h-[300px] sm:w-[400px] sm:h-[400px] lg:w-[500px] lg:h-[500px] opacity-[0.09] flex items-center justify-center"
        aria-hidden="true"
      >
        <img
          src="/logo-transparent.png"
          alt=""
          className="w-full h-full object-contain"
        />
      </div>

      {/* Enlace para volver al portal de registro */}
      <Link
        href="/"
        className="absolute top-5 left-5 sm:top-8 sm:left-8 text-[#FFFFFF]/75 hover:text-[#F0E010] flex items-center gap-2 z-20 text-sm sm:text-base font-medium transition-colors"
      >
        <ArrowLeft size={18} /> Volver al Registro
      </Link>

      {/* Tarjeta central de inicio de sesión */}
      <div className="bg-[#FFFFFF] px-6 py-8 sm:px-10 sm:py-10 md:px-12 md:py-11 rounded-3xl shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)] max-w-[440px] w-full border-2 border-[#F0E010] z-10 animate-fade-in-up">
        <div className="flex flex-col items-center text-center mb-7">
          {/* Escudo oficial del colegio */}
          <div className="w-24 h-24 sm:w-28 sm:h-28 mb-4 flex items-center justify-center">
            <img
              src="/logo-transparent.png"
              alt="Escudo Oficial I.E.P. El Buen Maestro"
              className="w-full h-full object-contain drop-shadow-sm"
            />
          </div>

          {/* Nombre institucional */}
          <div className="space-y-0.5">
            <p className="text-sm sm:text-base font-bold tracking-[0.28em] text-[#001000] uppercase">
              I.E.P.
            </p>
            <h1 className="text-2xl sm:text-[1.75rem] font-black tracking-tight text-[#001000] leading-tight">
              EL BUEN MAESTRO
            </h1>
          </div>

          {/* Detalle decorativo amarillo dorado */}
          <div className="w-16 h-[3px] bg-[#F0E010] rounded-full mt-3.5 mb-3" />

          <p className="text-[#001000]/70 text-sm font-medium">
            Ingresa tus credenciales seguras
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="relative">
            <User
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#001000]/50 pointer-events-none"
              size={19}
            />
            <Input
              placeholder="DNI o Usuario"
              className="pl-12 h-13 sm:h-14 bg-[#FFFFFF] border-[#001000]/20 text-[#001000] placeholder:text-[#001000]/45 font-semibold rounded-xl focus-visible:border-[#F0E010] focus-visible:ring-[#F0E010]/50 transition-colors"
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              required
            />
          </div>

          <div className="relative">
            <Lock
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#001000]/50 pointer-events-none"
              size={19}
            />
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Contraseña"
              className="pl-12 pr-12 h-13 sm:h-14 bg-[#FFFFFF] border-[#001000]/20 text-[#001000] placeholder:text-[#001000]/45 font-semibold rounded-xl focus-visible:border-[#F0E010] focus-visible:ring-[#F0E010]/50 transition-colors"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#001000]/50 hover:text-[#001000] focus:outline-none transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-13 sm:h-14 text-base sm:text-lg font-bold bg-[#001000] hover:bg-[#001000]/90 text-[#FFFFFF] border-2 border-[#F0E010] rounded-xl shadow-[0_10px_24px_-8px_rgba(0,16,0,0.45)] transition-all hover:-translate-y-0.5 active:translate-y-0 cursor-pointer mt-2"
          >
            {loading ? "Verificando identidad..." : "Iniciar Sesión"}
          </Button>
        </form>
      </div>
    </div>
  )
}
