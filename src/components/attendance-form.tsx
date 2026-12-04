"use client"

import { useState, useEffect, useRef, memo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Role, RecordType, Shift } from "@prisma/client"
import {
  validateUserAction,
  registerAttendanceAction,
  syncOfflineRecordsAction,
  preloadAttendanceDirectoryAction,
  authorizeKioskDeviceAction,
  authorizeKioskWithOneTimeCodeAction,
  revokeKioskDeviceAction,
  resolveDeviceBindingAction,
} from "@/actions/attendance"
import type { DeviceFingerprintPayload } from "@/lib/device-binding"
import {
  getClientDeviceFingerprint,
  getLocalBoundDni,
  saveLocalBoundDni,
  clearLocalDeviceBindingCache,
} from "@/lib/device-fingerprint-client"
import {
  resolveUserModulesState,
  getCurrentLimaMinutes,
  buildMobileRotationAlertPayload,
  type UserDailyProgramSummary,
  type TodayAttendanceRecordLite,
  type UserModulesResolution,
  type ResolvedModuleStatus,
} from "@/lib/daily-program-api"
import {
  registerServiceWorker,
  requestSystemNotificationPermission,
  showSystemNotification,
  subscribeDeviceToWebPush,
  syncModuleAlarmsWithServiceWorker,
  scheduleClosedAppTestNotification,
} from "@/lib/background-alerts"
import { toast } from "sonner"
import {
  Loader2,
  LogIn,
  LogOut,
  Search,
  UserCheck,
  WifiOff,
  Wifi,
  RefreshCw,
  ShieldCheck,
  Clock,
  MapPin,
  DoorOpen,
  BookOpen,
  BadgeCheck,
  MonitorCheck,
  Smartphone,
  Lock,
  X,
  UserX,
  Navigation,
  BellRing,
  ArrowRight,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { validateHybridLocation, type GeoCampus } from "@/lib/geofence"

const formSchema = z.object({
  dni: z.string().length(8, "El DNI debe tener 8 dígitos numéricos").regex(/^\d+$/, "Solo números"),
})

const ROLE_UI_META: Record<
  string,
  { label: string; badgeClass: string; borderClass: string; accentBg: string }
> = {
  [Role.ADMINISTRATIVO]: {
    label: "Administrativo",
    badgeClass: "bg-[#071A0B] text-[#FFD700] border border-[#D4AF37]",
    borderClass: "border-[#D4AF37]/70",
    accentBg: "from-[#F4F4F2] to-[#FFFFFF]",
  },
  [Role.DOCENTE]: {
    label: "Docente",
    badgeClass: "bg-[#050B06] text-[#FFD700] border border-[#FFD700]",
    borderClass: "border-[#D4AF37]",
    accentBg: "from-[#FFD700]/10 to-[#FFFFFF]",
  },
}

const SHIFT_LABELS: Record<string, string> = {
  MANANA: "Mañana",
  INTERMEDIO: "Intermedio",
  TARDE: "Tarde",
  NOCHE: "Noche",
}

const KIOSK_STORAGE_KEY = "clinsim_kiosk_config"
const SAVED_DNI_STORAGE_KEY = "clinsim_saved_personal_dni"
const MOBILE_ALARM_ONBOARDED_KEY = "clinsim_mobile_alarm_onboarded"

interface KioskConfig {
  token: string
  campusName: string
  authorizedAt: string
}

interface AttendanceFormProps {
  campuses?: (Partial<GeoCampus> & { id: string; name: string })[]
  courses?: { id: string; name: string }[]
}

const LiveMarkingTimeSpan = memo(function LiveMarkingTimeSpan({ className }: { className?: string }) {
  const [timeStr, setTimeStr] = useState<string>(() =>
    new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date())
  )

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeStr(
        new Intl.DateTimeFormat("es-PE", {
          timeZone: "America/Lima",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date())
      )
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  return <span className={className}>{timeStr}</span>
})

export default function AttendanceForm({ campuses: propCampuses }: AttendanceFormProps = {}) {
  const [isValidating, setIsValidating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState<RecordType | null>(null)
  const [validatedUser, setValidatedUser] = useState<{
    id: string
    name: string
    role: Role
    campusId?: string | null
    campusName?: string | null
    defaultShift?: string | null
    courses?: { id: string; name: string }[]
  } | null>(null)
  const [selectedCourseName, setSelectedCourseName] = useState<string>("")
  const [technicianAssignment, setTechnicianAssignment] = useState<{
    campusName: string | null
    shift: string
    expectedEntryTime: string
    expectedExitTime?: string
    source: "SCHEDULE" | "DEFAULT_PROFILE"
  } | null>(null)
  const [dailyProgram, setDailyProgram] = useState<UserDailyProgramSummary | null>(null)
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null)
  const [isOffline, setIsOffline] = useState(false)
  const [todayLastRecord, setTodayLastRecord] = useState<RecordType | null | "loading">(null)
  const [todayRecords, setTodayRecords] = useState<TodayAttendanceRecordLite[]>([])
  const [currentLimaMins, setCurrentLimaMins] = useState<number>(() => getCurrentLimaMinutes())
  const [dismissedRotationAlertKey, setDismissedRotationAlertKey] = useState<string | null>(null)
  const [mobileAlarmOnboarded, setMobileAlarmOnboarded] = useState<boolean>(true)
  const [isRefreshingSchedule, setIsRefreshingSchedule] = useState<boolean>(false)
  const [isTestingClosedAlert, setIsTestingClosedAlert] = useState<boolean>(false)
  const firedNotificationsRef = useRef<Set<string>>(new Set())

  const [isContingencyMode, setIsContingencyMode] = useState(false)
  const [connectionError, setConnectionError] = useState(false)
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0)

  // Estado Modo Híbrido: Estación Fija (sin GPS) vs Celular Personal (con GPS + DNI recordado)
  const [kioskConfig, setKioskConfig] = useState<KioskConfig | null>(null)
  const [showKioskModal, setShowKioskModal] = useState(false)
  const [kioskAuthMethod, setKioskAuthMethod] = useState<"code" | "credentials">("code")
  const [kioskOneTimeCode, setKioskOneTimeCode] = useState("")
  const [kioskAdminUser, setKioskAdminUser] = useState("")
  const [kioskAdminPass, setKioskAdminPass] = useState("")
  const [kioskCampusSelect, setKioskCampusSelect] = useState("Sede Principal")
  const [isAuthorizingKiosk, setIsAuthorizingKiosk] = useState(false)

  // DNI vinculado exclusivamente al celular/equipo personal (Bloqueo Anti-Suplantación)
  const [rememberDniOnDevice, setRememberDniOnDevice] = useState(true)
  const [hasRememberedDni, setHasRememberedDni] = useState(false)
  const [boundDni, setBoundDni] = useState<string | null>(null)
  const [boundUserName, setBoundUserName] = useState<string | null>(null)
  const [isCheckingDeviceBinding, setIsCheckingDeviceBinding] = useState(true)
  const deviceFingerprintRef = useRef<DeviceFingerprintPayload | null>(null)

  // GPS pre-cargado en segundo plano para celulares (0ms de espera al tocar Marcar)
  const cachedLocationRef = useRef<{ lat: number; lng: number; accuracy: number; timestamp: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<"idle" | "locating" | "inside" | "outside" | "denied">("idle")
  const [gpsCampusDetected, setGpsCampusDetected] = useState<string | null>(null)

  const directoryRef = useRef<Record<string, any> | null>(null)
  const warmDirectoryPromiseRef = useRef<Promise<Record<string, any> | null> | null>(null)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      dni: "",
    },
  })

  const geoCampuses: GeoCampus[] = (propCampuses ?? []).map((c) => ({
    name: c.name,
    geoEnforced: true,
    latitude: c.latitude ?? null,
    longitude: c.longitude ?? null,
    radiusMeters: c.radiusMeters ?? 500,
  }))

  // 1. Cargar configuración de Kiosco o vínculo exclusivo de celular (incluso si abre desde otro navegador en el mismo equipo)
  useEffect(() => {
    if (typeof window === "undefined") return

    // Registrar Service Worker para permitir notificaciones flotantes con app cerrada / teléfono bloqueado
    void registerServiceWorker()

    try {
      const rawKiosk = localStorage.getItem(KIOSK_STORAGE_KEY)
      if (rawKiosk) {
        const parsed = JSON.parse(rawKiosk) as KioskConfig
        if (parsed && parsed.token) {
          setKioskConfig(parsed)
          setRememberDniOnDevice(false)
          setBoundDni(null)
          setIsCheckingDeviceBinding(false)
          return
        }
      }
    } catch {}

    // Si NO es PC Kiosco (es celular/dispositivo personal), verificar DNI vinculado localmente y en el servidor por huella de equipo
    try {
      const onboarded = localStorage.getItem(MOBILE_ALARM_ONBOARDED_KEY) === "true"
      const alreadyGranted =
        typeof Notification !== "undefined" && Notification.permission === "granted"
      setMobileAlarmOnboarded(onboarded || alreadyGranted)
    } catch {}

    const localBound = getLocalBoundDni()
    if (localBound) {
      setBoundDni(localBound)
      setHasRememberedDni(true)
      form.setValue("dni", localBound)
    }

    let active = true
    void (async () => {
      try {
        const fp = await getClientDeviceFingerprint()
        deviceFingerprintRef.current = fp
        const serverBinding = await resolveDeviceBindingAction(fp)
        if (!active) return

        if (serverBinding.bound && serverBinding.dni) {
          saveLocalBoundDni(serverBinding.dni)
          setBoundDni(serverBinding.dni)
          setBoundUserName(serverBinding.userName || null)
          setHasRememberedDni(true)
          if (form.getValues("dni") !== serverBinding.dni) {
            form.setValue("dni", serverBinding.dni)
          }
        } else if (localBound) {
          // El servidor indica que un Administrador liberó/reseteó el vínculo de este equipo
          clearLocalDeviceBindingCache()
          setBoundDni(null)
          setBoundUserName(null)
          setHasRememberedDni(false)
          form.reset({ dni: "" })
        } else {
          // Migrar DNI guardado previo si existía antes del bloqueo por dispositivo
          const legacySaved = localStorage.getItem(SAVED_DNI_STORAGE_KEY)
          if (legacySaved && /^\d{8}$/.test(legacySaved)) {
            setHasRememberedDni(true)
            form.setValue("dni", legacySaved)
          }
        }
      } catch {
        // En modo sin conexión, respetar el DNI vinculado localmente
      } finally {
        if (active) {
          setIsCheckingDeviceBinding(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [])

  // 2. Pre-calentar GPS en segundo plano cuando NO está en Modo Kiosco (Celulares)
  useEffect(() => {
    if (typeof window === "undefined" || kioskConfig) {
      setGpsStatus("idle")
      return
    }
    if (!navigator.geolocation) {
      setGpsStatus("denied")
      return
    }

    setGpsStatus("locating")

    const evaluatePosition = (pos: GeolocationPosition) => {
      const coords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        timestamp: Date.now(),
      }
      cachedLocationRef.current = coords
      const check = validateHybridLocation(coords, geoCampuses, undefined, false)
      if (check.allowed) {
        setGpsStatus("inside")
        setGpsCampusDetected(check.detectedCampusName)
      } else {
        setGpsStatus("outside")
        setGpsCampusDetected(null)
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      evaluatePosition,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus("denied")
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    )

    return () => {
      navigator.geolocation.clearWatch(watchId)
    }
  }, [kioskConfig])

  // 3. Precarga silenciosa del directorio diario apenas abre la página para respuesta en 0ms al digitar DNI
  useEffect(() => {
    let mounted = true
    const warmDirectory = async () => {
      if (warmDirectoryPromiseRef.current) return warmDirectoryPromiseRef.current
      const p = (async () => {
        try {
          const res = await preloadAttendanceDirectoryAction()
          if (mounted && res.success && res.directory) {
            directoryRef.current = res.directory
            const currentDni = form.getValues("dni")
            if (currentDni?.length === 8 && res.directory[currentDni] && !validatedUser) {
              applyValidationResult(res.directory[currentDni], currentDni)
            }
            return res.directory
          }
          return null
        } catch {
          // Si falla la precarga silenciosa, validateDni consultará bajo demanda
          return null
        } finally {
          warmDirectoryPromiseRef.current = null
        }
      })()
      warmDirectoryPromiseRef.current = p
      return p
    }
    void warmDirectory()
    const refreshInterval = setInterval(() => {
      void warmDirectory()
    }, 90_000)
    return () => {
      mounted = false
      clearInterval(refreshInterval)
    }
  }, [])

  // Actualizar los minutos actuales en Lima cada 30 segundos (sin re-renderizar todo el formulario cada segundo)
  useEffect(() => {
    const updateMins = () => {
      setCurrentLimaMins(getCurrentLimaMinutes(new Date()))
    }
    updateMins()
    const timer = setInterval(updateMins, 30_000)
    return () => clearInterval(timer)
  }, [])

  // Alerta sonora (Web Audio API) + vibración para aviso de fin de clase y rotación en celulares
  const playRotationAlertSoundAndVibrate = () => {
    if (typeof window === "undefined" || kioskConfig) return
    try {
      if (navigator.vibrate) {
        navigator.vibrate([350, 150, 350, 150, 500])
      }
    } catch {}
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const notes = [587.33, 783.99, 1046.5] // D5 -> G5 -> C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = "sine"
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.22)
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.22)
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + idx * 0.22 + 0.04)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.22 + 0.2)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ctx.currentTime + idx * 0.22)
        osc.stop(ctx.currentTime + idx * 0.22 + 0.21)
      })
    } catch {}
  }

  const requestMobileNotificationPermission = async () => {
    if (typeof window === "undefined" || kioskConfig) return
    try {
      localStorage.setItem(MOBILE_ALARM_ONBOARDED_KEY, "true")
      setMobileAlarmOnboarded(true)
      const res = await requestSystemNotificationPermission()
      if (res === "granted") {
        if (validatedUser && watchDni?.length === 8) {
          void subscribeDeviceToWebPush({
            dni: watchDni,
            userId: validatedUser.id,
            userName: validatedUser.name,
            role: validatedUser.role,
            campusName: validatedUser.campusName || "Sede Principal",
          })
        }
        toast.success("Avisos del sistema activados. Recibirá notificaciones en su pantalla incluso con la app cerrada.")
      }
    } catch {}
  }

  const handleTestClosedAppNotification = async () => {
    if (typeof window === "undefined" || kioskConfig || !validatedUser || watchDni?.length !== 8) return
    setIsTestingClosedAlert(true)
    try {
      const perm = await requestSystemNotificationPermission()
      if (perm !== "granted") {
        toast.error("Debe permitir las notificaciones en su navegador para recibir avisos con la app cerrada.")
        setIsTestingClosedAlert(false)
        return
      }
      await subscribeDeviceToWebPush({
        dni: watchDni,
        userId: validatedUser.id,
        userName: validatedUser.name,
        role: validatedUser.role,
        campusName: validatedUser.campusName || "Sede Principal",
      })
      await scheduleClosedAppTestNotification({
        dni: watchDni,
        userName: validatedUser.name,
        delayMs: 5000,
      })
      toast.info(
        "📲 En 5 segundos llegará la notificación. Minimice la app o bloquee su teléfono ahora para comprobarlo.",
        { duration: 6000 }
      )
    } finally {
      setTimeout(() => setIsTestingClosedAlert(false), 5500)
    }
  }

  // Detección y Sincronización Offline
  const syncOfflineRecords = async () => {
    if (typeof window === "undefined") return
    const localData = localStorage.getItem("offline_records")
    if (!localData) {
      setPendingOfflineCount(0)
      return
    }

    try {
      const records = JSON.parse(localData)
      if (!Array.isArray(records) || records.length === 0) {
        setPendingOfflineCount(0)
        return
      }

      setPendingOfflineCount(records.length)
      const res = await syncOfflineRecordsAction(records)
      if (res.success) {
        localStorage.removeItem("offline_records")
        setPendingOfflineCount(0)
        setIsContingencyMode(false)
        toast.success(`Se sincronizaron automáticamente ${res.syncedCount} registros locales.`)
        if (res.errorCount && res.errorCount > 0) {
          toast.warning(`Se ignoraron ${res.errorCount} registros (DNI inválidos).`)
        }
      }
    } catch (error) {
      console.error("No se pudo sincronizar", error)
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine)
      const localData = localStorage.getItem("offline_records")
      if (localData) {
        try {
          const recs = JSON.parse(localData)
          setPendingOfflineCount(Array.isArray(recs) ? recs.length : 0)
        } catch {}
      }
    }

    const handleOnline = () => {
      setIsOffline(false)
      toast.success("¡Conexión restaurada! Sincronizando datos...")
      syncOfflineRecords()
    }
    const handleOffline = () => {
      setIsOffline(true)
      toast.error("Sin conexión a Internet. Activando Modo Offline.")
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    if (typeof window !== "undefined" && navigator.onLine) {
      syncOfflineRecords()
    }

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  const watchDni = form.watch("dni")

  const clearOrResetForm = (forceClearRemembered = false) => {
    // Si el equipo personal ya tiene un DNI vinculado (Modo Celular Bloqueado), NUNCA borrar ni permitir cambiar a otro DNI
    if (!kioskConfig && boundDni && !forceClearRemembered) {
      if (form.getValues("dni") !== boundDni) {
        form.setValue("dni", boundDni)
      }
      return
    }

    if (forceClearRemembered && typeof window !== "undefined") {
      clearLocalDeviceBindingCache()
      setBoundDni(null)
      setBoundUserName(null)
      setHasRememberedDni(false)
    }

    // En PC Kiosco, limpiar el campo para la siguiente persona en la fila
    if (kioskConfig || forceClearRemembered) {
      form.reset({ dni: "" })
      setValidatedUser(null)
      setSelectedCourseName("")
      setTodayLastRecord(null)
      setTodayRecords([])
      setTechnicianAssignment(null)
      setDailyProgram(null)
      setSelectedShift(null)
      setConnectionError(false)
    }
  }

  useEffect(() => {
    if (!kioskConfig && boundDni && watchDni && watchDni !== boundDni) {
      // Impedir cualquier cambio de DNI en un equipo ya vinculado
      form.setValue("dni", boundDni)
      return
    }
    if (watchDni?.length === 8) {
      validateDni(watchDni)
    } else {
      setValidatedUser(null)
      setSelectedCourseName("")
      setTodayLastRecord(null)
      setTodayRecords([])
      setTechnicianAssignment(null)
      setDailyProgram(null)
      setSelectedShift(null)
      setConnectionError(false)
    }
  }, [watchDni, boundDni, kioskConfig])

  const applyValidationResult = (res: any, dni: string) => {
    // Si el servidor detecta que este equipo físico ya está vinculado a OTRO DNI (ej. abrió otro navegador intentando poner otro DNI)
    if (res?.isDeviceLockedToOtherDni && res?.boundDni) {
      saveLocalBoundDni(res.boundDni)
      setBoundDni(res.boundDni)
      setBoundUserName(res.boundUserName || null)
      setHasRememberedDni(true)
      toast.error(
        res.message ||
          `🔒 Este equipo ya está vinculado al DNI ${res.boundDni}. No se permite colocar otro DNI.`,
        { duration: 7000 }
      )
      if (form.getValues("dni") !== res.boundDni) {
        form.setValue("dni", res.boundDni)
      }
      return
    }

    // Si el DNI ingresado ya pertenece al celular de otro compañero
    if (res?.isDniBoundToOtherDevice) {
      setValidatedUser(null)
      setSelectedCourseName("")
      setTodayLastRecord(null)
      setTodayRecords([])
      setTechnicianAssignment(null)
      setDailyProgram(null)
      setSelectedShift(null)
      toast.error(
        res.message ||
          "🔒 El DNI ingresado ya está vinculado al teléfono de otro colaborador. No puede marcar desde este equipo.",
        { duration: 8000 }
      )
      form.reset({ dni: "" })
      return
    }

    if (res.success && res.user) {
      setValidatedUser(res.user)
      if (res.user?.courses && res.user.courses.length > 0) {
        setSelectedCourseName(res.user.courses[0].name)
      } else {
        setSelectedCourseName("")
      }

      // En cualquier celular/dispositivo personal (!kioskConfig), vincular y bloquear el DNI en este equipo
      if (!kioskConfig && typeof window !== "undefined") {
        const lockedDni = res.boundDni || dni
        saveLocalBoundDni(lockedDni)
        setBoundDni(lockedDni)
        setBoundUserName(res.user.name)
        setHasRememberedDni(true)
      }

      if (res.technicianAssignment) {
        setTechnicianAssignment(res.technicianAssignment)
        setSelectedShift((res.technicianAssignment.shift as Shift) || null)
      } else {
        setTechnicianAssignment(null)
        setSelectedShift(null)
      }

      if (res.dailyProgram) {
        setDailyProgram(res.dailyProgram)
      } else {
        setDailyProgram(null)
      }

      setTodayLastRecord(res.lastRecordType ?? null)
      setTodayRecords(Array.isArray(res.todayRecords) ? res.todayRecords : [])
      setConnectionError(false)
    } else {
      // Si el usuario está en día de descanso o comisión pero el equipo quedó vinculado a su DNI válido
      if (!kioskConfig && res?.boundDni) {
        saveLocalBoundDni(res.boundDni)
        setBoundDni(res.boundDni)
        setHasRememberedDni(true)
      }
      setValidatedUser(null)
      setSelectedCourseName("")
      setTodayLastRecord(null)
      setTodayRecords([])
      setTechnicianAssignment(null)
      setDailyProgram(null)
      setSelectedShift(null)
      if (res.isComision) {
        toast.info(res.message, { duration: 9000, icon: "✈️" })
      } else {
        toast.error(res.message || "Usuario no encontrado")
      }
    }
  }

  const validateDni = async (dni: string, retryAttempts = 1, forceFreshExcel = false) => {
    if (!kioskConfig && boundDni && dni !== boundDni) {
      form.setValue("dni", boundDni)
      toast.error(
        `🔒 Este equipo está vinculado exclusivamente al DNI ${boundDni}. No se permite colocar otro DNI.`
      )
      return
    }

    if (isOffline || isContingencyMode) {
      setValidatedUser({
        id: `offline_${dni}`,
        name: boundUserName ? `${boundUserName} (Modo Local)` : `Usuario DNI: ${dni} (Modo Local)`,
        role: Role.DOCENTE,
        campusName: kioskConfig?.campusName || "Sede Principal",
      })
      setTodayLastRecord(null)
      setTechnicianAssignment(null)
      setDailyProgram(null)
      setConnectionError(false)
      return
    }

    // Resolución instantánea (0ms) desde memoria local cuando es Kiosco o cuando el DNI ya fue verificado y vinculado a este equipo
    const canUseFastDirectoryCache =
      Boolean(kioskConfig) || (Boolean(boundDni) && boundDni === dni)

    if (!forceFreshExcel && canUseFastDirectoryCache && directoryRef.current && directoryRef.current[dni]) {
      const cachedHit = directoryRef.current[dni]
      setIsValidating(false)
      setConnectionError(false)
      applyValidationResult(cachedHit, dni)

      if (!kioskConfig) {
        void (async () => {
          try {
            const fp =
              deviceFingerprintRef.current || (await getClientDeviceFingerprint())
            if (fp) deviceFingerprintRef.current = fp
            const freshRes = await validateUserAction(dni, undefined, false, fp)
            if (freshRes?.isDeviceLockedToOtherDni || freshRes?.isDniBoundToOtherDevice) {
              applyValidationResult(freshRes, dni)
              return
            }
            if (freshRes?.success && freshRes.user && form.getValues("dni") === dni) {
              if (directoryRef.current) {
                directoryRef.current[dni] = freshRes
              }
              applyValidationResult(freshRes, dni)
            }
          } catch {
            // Conservar el resultado en memoria si hay micro-corte
          }
        })()
      }
      return
    }

    if (forceFreshExcel) {
      setIsRefreshingSchedule(true)
    } else {
      setIsValidating(true)
      setValidatedUser(null)
      setTechnicianAssignment(null)
      setDailyProgram(null)
    }
    setConnectionError(false)

    try {
      const fp = !kioskConfig
        ? deviceFingerprintRef.current || (await getClientDeviceFingerprint())
        : null
      if (fp) deviceFingerprintRef.current = fp

      // En PC Kiosco, si la precarga inicial del directorio ya está en vuelo, esperar hasta 700ms para reutilizarla
      if (kioskConfig && !forceFreshExcel && warmDirectoryPromiseRef.current && !directoryRef.current) {
        const dir = await Promise.race([
          warmDirectoryPromiseRef.current,
          new Promise<null>((r) => setTimeout(() => r(null), 700)),
        ])
        if (dir && dir[dni]) {
          setIsValidating(false)
          setConnectionError(false)
          applyValidationResult(dir[dni], dni)
          return
        }
      }
      let res: any = null
      let lastError: any = null

      for (let attempt = 0; attempt <= retryAttempts; attempt++) {
        try {
          res = await validateUserAction(dni, undefined, true, fp)
          break
        } catch (err) {
          lastError = err
          if (attempt < retryAttempts) {
            await new Promise((r) => setTimeout(r, 400))
          }
        }
      }

      if (!res && lastError) {
        throw lastError
      }

      if (res.success && res.user && directoryRef.current) {
        directoryRef.current[dni] = res
      }

      applyValidationResult(res, dni)
      if (forceFreshExcel && res?.success) {
        toast.success("Horario actualizado en vivo desde el Excel de programación.")
      }
    } catch (error) {
      console.error("Error al validar DNI:", error)
      setConnectionError(true)
      toast.error("Error de conexión al validar. Puede reintentar o activar el Modo Local.")
    } finally {
      setIsValidating(false)
      setIsRefreshingSchedule(false)
    }
  }

  const handleAuthorizeKioskByCode = async () => {
    const cleanCode = kioskOneTimeCode.replace(/\D/g, "").trim()
    if (!cleanCode) {
      toast.error("Ingrese el código de verificación")
      return
    }
    setIsAuthorizingKiosk(true)
    try {
      const fp = deviceFingerprintRef.current || (await getClientDeviceFingerprint())
      const res = await authorizeKioskWithOneTimeCodeAction(cleanCode, kioskCampusSelect, fp)
      if (res.success && res.kioskToken && res.campusName) {
        const cfg: KioskConfig = {
          token: res.kioskToken,
          campusName: res.campusName,
          authorizedAt: new Date().toISOString(),
        }
        localStorage.setItem(KIOSK_STORAGE_KEY, JSON.stringify(cfg))
        clearLocalDeviceBindingCache()
        setKioskConfig(cfg)
        setBoundDni(null)
        setBoundUserName(null)
        setRememberDniOnDevice(false)
        setHasRememberedDni(false)
        setShowKioskModal(false)
        setKioskOneTimeCode("")
        form.reset({ dni: "" })
        setValidatedUser(null)
        toast.success(res.message, { duration: 6000 })
      } else {
        toast.error(res.message || "Código inválido o ya utilizado")
      }
    } catch {
      toast.error("Error de conexión al verificar el código")
    } finally {
      setIsAuthorizingKiosk(false)
    }
  }

  const handleAuthorizeKiosk = async () => {
    if (!kioskAdminUser.trim() || !kioskAdminPass.trim()) {
      toast.error("Ingrese usuario y contraseña de administrador")
      return
    }
    setIsAuthorizingKiosk(true)
    try {
      const fp = deviceFingerprintRef.current || (await getClientDeviceFingerprint())
      const res = await authorizeKioskDeviceAction({
        adminUser: kioskAdminUser,
        adminPass: kioskAdminPass,
        campusName: kioskCampusSelect,
        deviceFingerprint: fp,
      })
      if (res.success && res.kioskToken) {
        const cfg: KioskConfig = {
          token: res.kioskToken,
          campusName: res.campusName || kioskCampusSelect,
          authorizedAt: new Date().toISOString(),
        }
        localStorage.setItem(KIOSK_STORAGE_KEY, JSON.stringify(cfg))
        clearLocalDeviceBindingCache()
        setKioskConfig(cfg)
        setBoundDni(null)
        setBoundUserName(null)
        setRememberDniOnDevice(false)
        setHasRememberedDni(false)
        setShowKioskModal(false)
        setKioskAdminUser("")
        setKioskAdminPass("")
        form.reset({ dni: "" })
        setValidatedUser(null)
        toast.success(res.message, { duration: 6000 })
      } else {
        toast.error(res.message || "No se pudo autorizar la Estación Fija")
      }
    } catch {
      toast.error("Error de conexión al autorizar la Estación Fija")
    } finally {
      setIsAuthorizingKiosk(false)
    }
  }

  const handleDeactivateKiosk = async () => {
    localStorage.removeItem(KIOSK_STORAGE_KEY)
    setKioskConfig(null)
    setRememberDniOnDevice(true)
    setShowKioskModal(false)
    await revokeKioskDeviceAction()
    toast.info("Estación Fija desactivada en este equipo. Ahora opera en Modo Móvil con GPS.")
  }

  const getLocation = () =>
    new Promise<{ lat: number; lng: number; accuracy: number }>((resolve, reject) => {
      // Si ya tenemos una coordenada GPS reciente (< 45 seg) en segundo plano, usarla en 0ms
      if (
        cachedLocationRef.current &&
        Date.now() - cachedLocationRef.current.timestamp < 45_000
      ) {
        resolve({
          lat: cachedLocationRef.current.lat,
          lng: cachedLocationRef.current.lng,
          accuracy: cachedLocationRef.current.accuracy,
        })
        return
      }

      if (typeof navigator === "undefined" || !navigator.geolocation) {
        reject(new Error("Su dispositivo no soporta geolocalización."))
        return
      }

      let finished = false
      const timer = setTimeout(() => {
        if (!finished) {
          finished = true
          navigator.geolocation.getCurrentPosition(
            (p) => {
              const coords = {
                lat: p.coords.latitude,
                lng: p.coords.longitude,
                accuracy: p.coords.accuracy,
                timestamp: Date.now(),
              }
              cachedLocationRef.current = coords
              resolve(coords)
            },
            () =>
              reject(
                new Error(
                  "Tiempo de espera agotado al obtener el GPS. Asegúrese de tener la Ubicación (GPS) activada en su celular."
                )
              ),
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 20000 }
          )
        }
      }, 4500)

      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (!finished) {
            finished = true
            clearTimeout(timer)
            const coords = {
              lat: p.coords.latitude,
              lng: p.coords.longitude,
              accuracy: p.coords.accuracy,
              timestamp: Date.now(),
            }
            cachedLocationRef.current = coords
            resolve(coords)
          }
        },
        (err) => {
          if (!finished) {
            finished = true
            clearTimeout(timer)
            reject(
              new Error(
                err.code === err.PERMISSION_DENIED
                  ? "Debe permitir el acceso a su ubicación GPS en el navegador de su celular para marcar asistencia."
                  : "No se pudo obtener su ubicación GPS. Active el GPS de su celular."
              )
            )
          }
        },
        { enableHighAccuracy: true, timeout: 4500, maximumAge: 15000 }
      )
    })

  // Resolución automática de módulos deshabilitada en la nueva versión institucional
  const isModuleRole = Boolean(false)

  const moduleResolution = (null as UserModulesResolution | null)

  const effectiveActiveModule = (null as ResolvedModuleStatus | null)

  const mobileRotationAlert = buildMobileRotationAlertPayload(
    null,
    Boolean(kioskConfig),
    validatedUser?.role
  )

  const currentRotationAlertKey =
    mobileRotationAlert.shouldAlert && validatedUser && mobileRotationAlert.currentModule
      ? `${validatedUser.id}_${mobileRotationAlert.reason}_${mobileRotationAlert.currentModule.moduleNumber}_${mobileRotationAlert.nextModule?.moduleNumber ?? 0}`
      : null

  useEffect(() => {
    if (
      kioskConfig ||
      !mobileRotationAlert.shouldAlert ||
      !currentRotationAlertKey ||
      firedNotificationsRef.current.has(currentRotationAlertKey)
    ) {
      return
    }

    firedNotificationsRef.current.add(currentRotationAlertKey)

    // Disparar sonido + vibración en el teléfono
    playRotationAlertSoundAndVibrate()

    // Mostrar notificación toast persistente en el teléfono
    toast.warning(mobileRotationAlert.title, {
      description: mobileRotationAlert.message,
      duration: 12000,
    })

    // Disparar Notificación Nativa de Sistema (Heads-up / Banner flotante sobre otras apps y pantalla bloqueada)
    void showSystemNotification({
      title: mobileRotationAlert.title,
      message: mobileRotationAlert.message,
      tag: currentRotationAlertKey,
      url: "/",
    })
  }, [kioskConfig, mobileRotationAlert.shouldAlert, currentRotationAlertKey])

  // Sincronizar suscripción Web Push + alarmas de fin de módulo en el Service Worker del teléfono
  useEffect(() => {
    if (kioskConfig || !validatedUser || !isModuleRole) return

    if (watchDni?.length === 8) {
      void subscribeDeviceToWebPush({
        dni: watchDni,
        userId: validatedUser.id,
        userName: validatedUser.name,
        role: validatedUser.role,
        campusName:
          (effectiveActiveModule as ResolvedModuleStatus | null)?.campusName ||
          (dailyProgram?.found ? dailyProgram.campusName : null) ||
          validatedUser.campusName ||
          "Sede Principal",
      })
    }

    if (moduleResolution && moduleResolution.modules.length > 0) {
      void syncModuleAlarmsWithServiceWorker({
        userId: validatedUser.id,
        role: validatedUser.role,
        modules: moduleResolution.modules,
        currentLimaMinutes: currentLimaMins,
      })
    }
  }, [
    kioskConfig,
    validatedUser?.id,
    validatedUser?.role,
    isModuleRole,
    watchDni,
    moduleResolution,
    currentLimaMins,
  ])

  const onSubmit = async (data: z.infer<typeof formSchema>, type: RecordType) => {
    if (!kioskConfig && boundDni && data.dni !== boundDni) {
      form.setValue("dni", boundDni)
      toast.error(
        `🔒 Este equipo está vinculado exclusivamente al DNI ${boundDni}. No puede marcar por otro DNI.`
      )
      return
    }

    if (!validatedUser && !isOffline && !isContingencyMode) {
      toast.error("Debe ingresar un DNI válido primero")
      return
    }

    // Si marca desde su celular personal y es Docente o Paciente Simulado, solicitar permiso de notificación para avisos de rotación
    if (!kioskConfig && isModuleRole) {
      void requestMobileNotificationPermission()
    }

    const isKioskAuthorized = Boolean(kioskConfig?.token)
    const detectedRole = validatedUser?.role || Role.DOCENTE
    const resolvedCampus =
      technicianAssignment?.campusName ||
      validatedUser?.campusName ||
      kioskConfig?.campusName ||
      "Sede Principal"
    const resolvedCourse = selectedCourseName || undefined
    const resolvedExpectedEntry = technicianAssignment?.expectedEntryTime

    setIsSubmitting(type)

    let location: { lat: number; lng: number; accuracy: number } | undefined
    let detectedCampusName: string | undefined = undefined

    // En Modo Híbrido:
    // - Si es PC Kiosco Autorizada -> NO pide GPS (0ms)
    // - Si es Celular / Dispositivo Personal -> Exige y valida GPS dentro de la sede institucional
    if (!isKioskAuthorized && !isOffline && !isContingencyMode) {
      try {
        location = await getLocation()
      } catch (e: any) {
        toast(
          e.message ||
            "Para registrar su asistencia desde su celular debe activar su ubicación GPS dentro de la sede institucional de la I.E.P. El Buen Maestro.",
          { duration: 6000 }
        )
        setIsSubmitting(null)
        return
      }

      const hybridResult = validateHybridLocation(location, geoCampuses, resolvedCampus, false)
      if (!hybridResult.allowed) {
        setGpsStatus("outside")
        toast(
          hybridResult.error ||
            "Ubicación fuera de la sede institucional. Para registrar su asistencia, debe encontrarse dentro del área autorizada de la I.E.P. El Buen Maestro.",
          { duration: 7000 }
        )
        setIsSubmitting(null)
        return
      }

      setGpsStatus("inside")
      detectedCampusName = hybridResult.detectedCampusName || undefined
    }

    const targetCampusName = detectedCampusName || resolvedCampus || "Sede Principal"

    if (isOffline || isContingencyMode) {
      const newRecord = {
        dni: data.dni,
        role: detectedRole,
        type,
        campusId: targetCampusName,
        courseId: resolvedCourse,
        location,
        timestamp: new Date().toISOString(),
      }
      const localData = JSON.parse(localStorage.getItem("offline_records") || "[]")
      localData.push(newRecord)
      localStorage.setItem("offline_records", JSON.stringify(localData))
      setPendingOfflineCount(localData.length)

      toast.success(
        `✅ Marcación (${type === "ENTRADA" ? "Ingreso" : "Salida"}) guardada en la memoria local del dispositivo. Se sincronizará automáticamente.`,
        { duration: 7000 }
      )
      clearOrResetForm()
      setIsSubmitting(null)
      return
    }

    // Marcación instantánea optimista (tanto en PC Kiosco como en Celular con GPS ya verificado)
    const currentUser = validatedUser!
    const currentShift = selectedShift || undefined
    const previousLastRecord = directoryRef.current?.[data.dni]?.lastRecordType ?? null
    const previousTodayRecords = [...todayRecords]

    const optimisticEntry: TodayAttendanceRecordLite = {
      type,
      timestamp: new Date().toISOString(),
      courseName: resolvedCourse || null,
    }
    const updatedTodayRecords = [...todayRecords, optimisticEntry]

    if (directoryRef.current && directoryRef.current[data.dni]) {
      directoryRef.current[data.dni] = {
        ...directoryRef.current[data.dni],
        lastRecordType: type,
        todayRecords: updatedTodayRecords,
      }
    }
    setTodayLastRecord(type)
    setTodayRecords(updatedTodayRecords)

    toast.success(
      `✓ Se registró exitosamente su ${type.toLowerCase()}: ${currentUser.name} (${targetCampusName})`,
      { duration: 4500 }
    )
    clearOrResetForm()
    setIsSubmitting(null)

    // Persistir en segundo plano sin hacer esperar al colaborador
    void (async () => {
      try {
        const fp = !isKioskAuthorized
          ? deviceFingerprintRef.current || (await getClientDeviceFingerprint())
          : null
        const res = await registerAttendanceAction({
          userId: currentUser.id,
          role: detectedRole,
          type,
          shift: currentShift,
          campusId: targetCampusName,
          courseId: resolvedCourse,
          expectedEntryTime: resolvedExpectedEntry,
          kioskToken: kioskConfig?.token,
          deviceFingerprint: fp,
          clientTimestamp: new Date(),
          location,
          isOfflineSync: false,
        })
        if (!res.success) {
          if (directoryRef.current && directoryRef.current[data.dni]) {
            directoryRef.current[data.dni] = {
              ...directoryRef.current[data.dni],
              lastRecordType: previousLastRecord,
              todayRecords: previousTodayRecords,
            }
          }
          setTodayLastRecord(previousLastRecord)
          setTodayRecords(previousTodayRecords)
          if ((res as any).isDeviceLockedToOtherDni && (res as any).boundDni) {
            saveLocalBoundDni((res as any).boundDni)
            setBoundDni((res as any).boundDni)
            form.setValue("dni", (res as any).boundDni)
          }
          toast.error(res.message, { duration: 7000 })
        }
      } catch (error) {
        console.warn("Fallo de red en registro en segundo plano, guardando en memoria local:", error)
        const newRecord = {
          dni: data.dni,
          role: detectedRole,
          type,
          campusId: targetCampusName,
          courseId: resolvedCourse,
          location,
          timestamp: new Date().toISOString(),
        }
        const localData = JSON.parse(localStorage.getItem("offline_records") || "[]")
        localData.push(newRecord)
        localStorage.setItem("offline_records", JSON.stringify(localData))
        setPendingOfflineCount(localData.length)
      }
    })()
  }

  const roleMeta = validatedUser ? ROLE_UI_META[validatedUser.role] || ROLE_UI_META[Role.DOCENTE] : null

  return (
    <div className="bg-[#FFFFFF] rounded-2xl sm:rounded-3xl border-2 border-[#D4AF37] p-4 sm:p-6 md:p-9 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.65)] w-full relative overflow-hidden transition-all duration-500">
      <div className="absolute top-0 left-0 w-full h-1.5 sm:h-2 bg-gradient-to-r from-[#FFD700] via-[#D4AF37] to-[#E87525]"></div>

      {/* Barra Superior: Estado de Red + Modo Híbrido (Estación Fija vs Celular GPS) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-4 sm:mb-5 p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-[#F4F4F2] border border-[#D4AF37]/45 text-[11px] sm:text-xs">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {isOffline ? (
            <span className="flex items-center gap-1 sm:gap-1.5 font-black text-[#FFFFFF] bg-[#050B06] px-2.5 py-1 rounded-full border border-[#E87525]">
              <WifiOff size={13} className="text-[#E87525]" /> Sin Conexión
            </span>
          ) : isContingencyMode ? (
            <span className="flex items-center gap-1 sm:gap-1.5 font-black text-[#050B06] bg-[#FFD700]/20 px-2.5 py-1 rounded-full border border-[#D4AF37]">
              <ShieldCheck size={13} className="text-[#050B06]" /> Contingencia Local
            </span>
          ) : (
            <span className="flex items-center gap-1 sm:gap-1.5 font-bold text-[#071A0B] bg-[#071A0B]/10 px-2.5 py-1 rounded-full border border-[#071A0B]/20">
              <Wifi size={13} className="text-[#071A0B]" /> En Línea
            </span>
          )}

          {/* Indicador del Modo Híbrido actual */}
          {kioskConfig ? (
            <span className="flex items-center gap-1 sm:gap-1.5 font-black text-[#FFD700] bg-[#050B06] px-2.5 py-1 rounded-full border border-[#D4AF37]">
              <MonitorCheck size={13} className="text-[#FFD700]" /> Estación Oficial: {kioskConfig.campusName}
            </span>
          ) : (
            <>
              {gpsStatus === "inside" && (
                <span className="flex items-center gap-1 sm:gap-1.5 font-bold text-[#050B06] bg-[#FFD700]/20 px-2.5 py-1 rounded-full border border-[#D4AF37]">
                  <Navigation size={12} className="text-[#071A0B]" /> Ubicación verificada. Ya puede registrar su asistencia
                </span>
              )}
              {gpsStatus === "locating" && (
                <span className="flex items-center gap-1 sm:gap-1.5 font-semibold text-[#050B06] bg-[#FFFFFF] px-2.5 py-1 rounded-full border border-[#D4AF37]/60">
                  <Loader2 size={12} className="animate-spin text-[#D4AF37]" /> Verificando ubicación institucional...
                </span>
              )}
              {gpsStatus === "outside" && (
                <span className="flex items-center gap-1 sm:gap-1.5 font-bold text-[#FFFFFF] bg-[#050B06] px-2.5 py-1 rounded-full border border-[#D4AF37]">
                  <MapPin size={12} className="text-[#FFD700]" /> Fuera de la sede institucional
                </span>
              )}
              {gpsStatus === "denied" && (
                <span className="flex items-center gap-1 sm:gap-1.5 font-bold text-[#FFFFFF] bg-[#050B06] px-2.5 py-1 rounded-full border border-[#D4AF37]">
                  <MapPin size={12} className="text-[#E87525]" /> Active el GPS
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto sm:ml-0">
          {pendingOfflineCount > 0 && (
            <button
              type="button"
              onClick={syncOfflineRecords}
              className="flex items-center gap-1 font-black text-[#050B06] bg-[#FFD700]/25 hover:bg-[#FFD700]/40 px-2.5 py-1 rounded-full border border-[#D4AF37] transition-colors cursor-pointer"
              title="Sincronizar registros guardados en la memoria del dispositivo con la base de datos"
            >
              <RefreshCw size={11} className="animate-spin" />
              {pendingOfflineCount} pend.
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowKioskModal((prev) => !prev)}
            aria-label="Configuración administrativa"
            className="p-1 rounded-full text-[#050B06]/30 hover:text-[#050B06] transition-colors cursor-pointer"
          >
            <Lock size={11} />
          </button>
        </div>
      </div>

      {/* Aviso discreto institucional cuando está fuera del perímetro de la sede */}
      {!kioskConfig && gpsStatus === "outside" && (
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#050B06] text-[#FFFFFF] border border-[#D4AF37] flex items-center gap-2.5 text-xs font-medium shadow-xs animate-fade-in-up">
          <MapPin size={15} className="text-[#FFD700] shrink-0" />
          <span>
            Ubicación fuera de la sede institucional. Para registrar su asistencia, debe encontrarse dentro del área autorizada de la <strong className="text-[#FFD700]">I.E.P. El Buen Maestro</strong>.
          </span>
        </div>
      )}

      {/* Panel desplegable de Autorización de Estación Fija (Solo Administradores Autorizados) */}
      {showKioskModal && (
        <div className="mb-4 sm:mb-6 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border-2 border-indigo-200 space-y-3 animate-fade-in-up">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MonitorCheck size={17} className="text-indigo-600 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-slate-800 truncate">
                {kioskConfig
                  ? `Estación Oficial: ${kioskConfig.campusName}`
                  : "Vincular Equipo como Estación Oficial"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowKioskModal(false)
                setKioskAuthMethod("code")
              }}
              className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0 p-1"
            >
              <X size={16} />
            </button>
          </div>

          {kioskConfig ? (
            <div className="space-y-3 text-xs text-slate-600">
              <p>
                Este equipo está vinculado como <strong>Estación Oficial en {kioskConfig.campusName}</strong>. No requiere permisos de GPS y limpia el DNI automáticamente tras cada registro.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDeactivateKiosk}
                className="h-9 rounded-xl font-bold text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer w-full sm:w-auto"
              >
                Desvincular Estación Oficial en este equipo
              </Button>
            </div>
          ) : kioskAuthMethod === "code" ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Ingrese el <strong>código de activación</strong> de Estación Oficial. La sede asignada al código se configurará automáticamente.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Código de 6 dígitos (ej. 482915)"
                  maxLength={6}
                  inputMode="numeric"
                  value={kioskOneTimeCode}
                  onChange={(e) => setKioskOneTimeCode(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleAuthorizeKioskByCode()
                    }
                  }}
                  className="h-10 text-sm font-black tracking-[0.3em] text-center sm:text-left bg-white flex-1"
                />
                {kioskOneTimeCode === "262026" && (
                  <select
                    value={kioskCampusSelect}
                    onChange={(e) => setKioskCampusSelect(e.target.value)}
                    className="h-10 rounded-md border border-indigo-200 bg-white px-3 text-xs sm:text-sm font-bold text-slate-800 shrink-0"
                  >
                    <option value="Campus Villa">Campus Villa</option>
                    <option value="Campus Norte">Campus Norte</option>
                    <option value="Campus Ate">Campus Ate</option>
                    <option value="Campus Aramburú">Campus Aramburú</option>
                  </select>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={isAuthorizingKiosk}
                  onClick={handleAuthorizeKioskByCode}
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer shrink-0"
                >
                  {isAuthorizingKiosk ? (
                    <Loader2 size={14} className="animate-spin mr-1.5" />
                  ) : (
                    <MonitorCheck size={14} className="mr-1.5" />
                  )}
                  Verificar Código
                </Button>
              </div>
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => setKioskAuthMethod("credentials")}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline underline-offset-2 cursor-pointer"
                >
                  Cambiar a Usuario y Contraseña →
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Ingrese sus credenciales de Super Admin (o administrador con permiso de Estación Fija) y elija la sede de este equipo:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  placeholder="Usuario o DNI Admin"
                  value={kioskAdminUser}
                  onChange={(e) => setKioskAdminUser(e.target.value)}
                  className="h-9 sm:h-10 text-xs sm:text-sm bg-white"
                />
                <Input
                  type="password"
                  placeholder="Contraseña Admin"
                  value={kioskAdminPass}
                  onChange={(e) => setKioskAdminPass(e.target.value)}
                  className="h-9 sm:h-10 text-xs sm:text-sm bg-white"
                />
                <select
                  value={kioskCampusSelect}
                  onChange={(e) => setKioskCampusSelect(e.target.value)}
                  className="h-9 sm:h-10 rounded-md border border-slate-200 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-800"
                >
                  <option value="Campus Villa">Campus Villa</option>
                  <option value="Campus Norte">Campus Norte</option>
                  <option value="Campus Ate">Campus Ate</option>
                  <option value="Campus Aramburú">Campus Aramburú</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setKioskAuthMethod("code")}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline underline-offset-2 cursor-pointer"
                >
                  ← Usar código de un solo uso
                </button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isAuthorizingKiosk}
                  onClick={handleAuthorizeKiosk}
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer"
                >
                  {isAuthorizingKiosk ? (
                    <Loader2 size={14} className="animate-spin mr-1.5" />
                  ) : (
                    <MonitorCheck size={14} className="mr-1.5" />
                  )}
                  Vincular con Credenciales
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="text-center mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-800 tracking-wide">
          Registro de Asistencia
        </h2>
        <p className="text-slate-500 text-[11px] sm:text-xs md:text-sm font-medium mt-0.5 sm:mt-1 px-1">
          Ingrese su DNI para identificar su rol, sede, horario y ambiente asignado
        </p>
      </div>

      <Form {...form}>
        <form className="space-y-4 sm:space-y-6" onSubmit={(e) => e.preventDefault()}>
          <FormField
            control={form.control}
            name="dni"
            render={({ field }) => (
              <FormItem>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                  <FormLabel className="text-slate-500 text-[11px] sm:text-xs font-bold uppercase tracking-widest">
                    Número de DNI
                  </FormLabel>

                  {/* En celulares/equipos personales: mostrar estado de vinculación exclusiva del equipo al DNI */}
                  {!kioskConfig && (
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                      {isCheckingDeviceBinding ? (
                        <span className="flex items-center gap-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                          <Loader2 size={11} className="animate-spin" />
                          Verificando equipo...
                        </span>
                      ) : boundDni ? (
                        <span
                          className="flex items-center gap-1.5 text-[11px] font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-300"
                          title="Este equipo está vinculado exclusivamente a su DNI en todos los navegadores. No permite ingresar otro DNI."
                        >
                          <Lock size={11} className="text-emerald-700 shrink-0" />
                          <span>Equipo vinculado a este DNI</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          <Smartphone size={12} className="text-[#1967D2] shrink-0" />
                          <span>Se vinculará su DNI a este equipo</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <FormControl>
                  <div className="relative">
                    <Search className="absolute left-3.5 sm:left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <Input
                      placeholder={
                        !kioskConfig && isCheckingDeviceBinding
                          ? "Reconociendo equipo..."
                          : "Ingrese sus 8 dígitos"
                      }
                      maxLength={8}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      enterKeyHint="done"
                      autoComplete="off"
                      readOnly={Boolean(!kioskConfig && (boundDni || isCheckingDeviceBinding))}
                      disabled={Boolean(!kioskConfig && isCheckingDeviceBinding)}
                      className={`h-14 sm:h-16 md:h-20 pl-10 sm:pl-14 pr-10 sm:pr-14 border-2 text-slate-900 text-xl sm:text-2xl font-black tracking-[0.22em] sm:tracking-[0.4em] rounded-xl focus-visible:ring-[#1967D2] focus-visible:border-[#1967D2] transition-all placeholder:text-slate-300 placeholder:tracking-normal placeholder:font-medium placeholder:text-sm sm:placeholder:text-lg ${
                        !kioskConfig && boundDni
                          ? "bg-emerald-50/40 border-emerald-300 cursor-not-allowed select-none"
                          : "bg-slate-50 border-slate-200"
                      }`}
                      {...field}
                      onChange={(e) => {
                        if (!kioskConfig && boundDni) {
                          // No permitir cambiar ni borrar el DNI vinculado al equipo
                          field.onChange(boundDni)
                          return
                        }
                        const val = e.target.value.replace(/\D/g, "")
                        field.onChange(val)
                      }}
                    />
                    {isValidating && (
                      <Loader2 className="absolute right-3.5 sm:right-5 top-1/2 -translate-y-1/2 text-[#1967D2] animate-spin" size={22} />
                    )}
                    {!kioskConfig && boundDni && !isValidating ? (
                      <Lock className="absolute right-3.5 sm:right-5 top-1/2 -translate-y-1/2 text-emerald-600" size={20} />
                    ) : (
                      validatedUser &&
                      !isValidating && (
                        <UserCheck className="absolute right-3.5 sm:right-5 top-1/2 -translate-y-1/2 text-emerald-500" size={24} />
                      )
                    )}
                  </div>
                </FormControl>

                {/* Pantalla de carga mientras el sistema analiza el DNI y su programación */}
                {isValidating && (
                  <div className="mt-3 sm:mt-4 rounded-xl sm:rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/90 to-indigo-50/70 p-4 sm:p-6 flex flex-col items-center justify-center gap-2 sm:gap-3 text-center animate-fade-in-up">
                    <Loader2 size={26} className="text-[#1967D2] animate-spin" />
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-black text-slate-800">
                        Analizando DNI y programación del día...
                      </p>
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500">
                        Verificando rol, horario, sede y ambiente asignado
                      </p>
                    </div>
                  </div>
                )}

                {/* Alerta de error de conexión con opción de Modo Contingencia Local */}
                {connectionError && !isValidating && (
                  <div className="rounded-xl sm:rounded-2xl border border-amber-300 bg-amber-50/90 p-3 sm:p-4 text-xs space-y-2 mt-3 animate-fade-in-up shadow-xs">
                    <div className="flex items-center gap-2 font-black text-amber-900">
                      <WifiOff size={15} className="text-amber-700 shrink-0" />
                      <span>Problema de conexión con el servidor en esta red</span>
                    </div>
                    <p className="text-amber-800 leading-relaxed font-medium text-[11px] sm:text-xs">
                      Ocurrió un problema de enlace o lentitud en la red. Para no retrasar su marcación ni perder su hora oficial, puede activar el <strong>Modo Local</strong> o reintentar.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => validateDni(watchDni, 2)}
                        disabled={isValidating}
                        className="h-8 sm:h-9 px-3 sm:px-4 rounded-xl font-black bg-amber-600 hover:bg-amber-700 text-white shadow-xs text-xs"
                      >
                        <RefreshCw size={13} className={`mr-1.5 ${isValidating ? "animate-spin" : ""}`} /> Reintentar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setIsContingencyMode(true)
                          setValidatedUser({
                            id: `offline_${watchDni}`,
                            name: `Usuario DNI: ${watchDni} (Modo Local)`,
                            role: Role.DOCENTE,
                            campusName: kioskConfig?.campusName || "Sede Principal",
                          })
                          setConnectionError(false)
                          toast.info("Modo contingencia activado: Su marcación se guardará de inmediato en el dispositivo.")
                        }}
                        className="h-8 sm:h-9 px-3 sm:px-4 rounded-xl font-black border-amber-400 bg-white text-amber-900 hover:bg-amber-100 shadow-xs text-xs"
                      >
                        <ShieldCheck size={13} className="mr-1.5 text-emerald-600" /> Marcar en Modo Local
                      </Button>
                    </div>
                  </div>
                )}

                {/* Resumen de Información al validar el DNI */}
                {validatedUser && !isValidating && roleMeta && (
                  <div
                    className={`mt-3 sm:mt-4 rounded-xl sm:rounded-2xl border-2 ${roleMeta.borderClass} bg-gradient-to-br ${roleMeta.accentBg} p-3 sm:p-5 space-y-2.5 sm:space-y-4 animate-fade-in-up shadow-xs`}
                  >
                    {/* Cabecera: Quién está marcando + Rol detectado */}
                    <div className="flex items-center justify-between gap-2 pb-2 sm:pb-3 border-b border-slate-200/80">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white shadow-xs border border-slate-200/80 flex items-center justify-center shrink-0">
                          <BadgeCheck size={18} className="text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Colaborador Identificado
                          </p>
                          <p className="text-sm sm:text-base md:text-lg font-black text-slate-900 truncate">
                            {validatedUser.name}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-xs shrink-0 ${roleMeta.badgeClass}`}
                      >
                        {roleMeta.label}
                      </span>
                    </div>

                    {/* Resumen de Hora, Turno y Sede para Docentes y Administrativos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                      <div className="bg-white/90 rounded-lg sm:rounded-xl p-2.5 sm:p-3.5 border border-slate-200/70 flex items-start gap-2.5 sm:gap-3">
                        <Clock size={16} className="text-[#1967D2] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Hora de Marcación y Turno
                          </p>
                          <p className="text-xs sm:text-sm font-black text-slate-800">
                            Marcando: <LiveMarkingTimeSpan className="text-[#1967D2]" />
                          </p>
                          {technicianAssignment ? (
                            <p className="text-[11px] sm:text-xs font-semibold text-slate-600 mt-0.5">
                              Turno {SHIFT_LABELS[technicianAssignment.shift] || technicianAssignment.shift}:{" "}
                              <span className="font-bold text-slate-800">
                                Ingreso {technicianAssignment.expectedEntryTime}
                              </span>
                            </p>
                          ) : validatedUser.defaultShift ? (
                            <p className="text-[11px] sm:text-xs font-semibold text-slate-600 mt-0.5">
                              Turno:{" "}
                              <span className="font-bold text-slate-800">
                                {SHIFT_LABELS[validatedUser.defaultShift] || validatedUser.defaultShift}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="bg-white/90 rounded-lg sm:rounded-xl p-2.5 sm:p-3.5 border border-slate-200/70 flex items-start gap-2.5 sm:gap-3">
                        <MapPin size={16} className="text-[#1967D2] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Sede Asignada
                          </p>
                          <p className="text-xs sm:text-sm font-black text-slate-800">
                            {technicianAssignment?.campusName || validatedUser.campusName || "Sede Principal"}
                          </p>
                          <p className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5">
                            {technicianAssignment?.source === "SCHEDULE" ? "Según cronograma del día" : "Sede asignada"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Cursos / Asignaturas asignadas para Docentes */}
                    {validatedUser.role === Role.DOCENTE && validatedUser.courses && validatedUser.courses.length > 0 && (
                      <div className="bg-white/90 rounded-lg sm:rounded-xl p-2.5 sm:p-3.5 border border-slate-200/70 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <BookOpen size={13} className="text-[#1967D2]" />
                            {validatedUser.courses.length === 1 ? "Curso Asignado" : "Selecciona el Curso de la Clase"}
                          </p>
                          {validatedUser.courses.length > 1 && (
                            <span className="text-[10px] font-black text-[#1967D2]">
                              {validatedUser.courses.length} cursos
                            </span>
                          )}
                        </div>

                        {validatedUser.courses.length === 1 ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black">
                            <span>📚</span>
                            <span>{validatedUser.courses[0].name}</span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {validatedUser.courses.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedCourseName(c.name)}
                                className={`px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                                  selectedCourseName === c.name
                                    ? "bg-[#050B06] text-[#FFD700] border border-[#FFD700] shadow-xs"
                                    : "bg-[#FFFFFF] border border-[#D4AF37]/60 text-[#050B06] hover:border-[#FFD700]"
                                }`}
                              >
                                <span>📚</span>
                                <span>{c.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <FormMessage className="text-xs sm:text-sm font-medium" />
              </FormItem>
            )}
          />

          {/* Botón de Marcación ENTRADA / SALIDA */}
          {(() => {
            const isLoadingState = todayLastRecord === "loading" || isValidating
            const lastType = isLoadingState ? null : (todayLastRecord as RecordType | null)
            const showEntrada = moduleResolution
              ? moduleResolution.nextAction === "ENTRADA"
              : lastType !== RecordType.ENTRADA
            const showSalida = moduleResolution
              ? moduleResolution.nextAction === "SALIDA"
              : lastType === RecordType.ENTRADA

            const isButtonDisabled =
              (!validatedUser && !isOffline && !isContingencyMode) || isSubmitting !== null || isLoadingState

            return (
              <div className="grid grid-cols-1 gap-3 sm:gap-4 pt-1 sm:pt-2">
                {showEntrada && (
                  <Button
                    type="button"
                    disabled={isButtonDisabled}
                    onClick={form.handleSubmit((d) => onSubmit(d, RecordType.ENTRADA))}
                    className="h-14 sm:h-16 md:h-18 rounded-full bg-[#050B06] hover:bg-[#071A0B] text-[#FFFFFF] border-2 border-[#FFD700] font-black text-base sm:text-lg md:text-xl shadow-[0_12px_26px_-6px_rgba(5,11,6,0.55)] transition-all hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-50 disabled:hover:translate-y-0 disabled:shadow-none cursor-pointer"
                  >
                    {isLoadingState ? (
                      <Loader2 size={22} className="animate-spin mr-2" />
                    ) : isSubmitting === RecordType.ENTRADA ? (
                      <Loader2 size={22} className="animate-spin mr-2" />
                    ) : (
                      <LogIn size={22} className="mr-2" />
                    )}
                    {isLoadingState ? "ANALIZANDO..." : "MARCAR ENTRADA"}
                  </Button>
                )}

                {showSalida && (
                  <Button
                    type="button"
                    disabled={isButtonDisabled}
                    onClick={form.handleSubmit((d) => onSubmit(d, RecordType.SALIDA))}
                    className="h-14 sm:h-16 md:h-20 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-base sm:text-lg md:text-xl shadow-[0_10px_20px_-5px_rgba(15,23,42,0.5)] hover:shadow-[0_15px_25px_-5px_rgba(15,23,42,0.7)] transition-all hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-50 disabled:hover:translate-y-0 disabled:shadow-none cursor-pointer"
                  >
                    {isSubmitting === RecordType.SALIDA ? (
                      <Loader2 size={22} className="animate-spin mr-2" />
                    ) : (
                      <LogOut size={22} className="mr-2" />
                    )}
                    MARCAR SALIDA
                  </Button>
                )}
              </div>
            )
          })()}
        </form>
      </Form>
    </div>
  )
}
