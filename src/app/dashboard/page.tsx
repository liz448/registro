import prisma from "@/lib/prisma"
import { TabsContent } from "@/components/ui/tabs"
import { redirect } from "next/navigation"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"

import { DashboardOverview } from "@/components/dashboard/overview"
import { DashboardUpload } from "@/components/dashboard/upload"
import { DashboardReports } from "@/components/dashboard/reports"
import { DashboardUsers } from "@/components/dashboard/users"
import { DashboardAdmins } from "@/components/dashboard/admins"
import { DashboardAnalytics } from "@/components/dashboard/analytics"
import { DashboardRules } from "@/components/dashboard/rules"
import { DashboardCatalogs } from "@/components/dashboard/catalogs"
import { DashboardSchedules } from "@/components/dashboard/schedules"
import { DashboardAuditLogs } from "@/components/dashboard/audit-logs"
import { DashboardManuals } from "@/components/dashboard/manuals"
import { ForceChangePasswordModal } from "@/components/dashboard/force-change-password-modal"
import { getAdminSession } from "@/lib/session"
import { computeAnalytics } from "@/lib/analytics"
import { formatDayLabel } from "@/lib/timezone"
import { getOvertimeSettingsAction } from "@/actions/overtime"
import { getAuditLogs } from "@/lib/audit-log"
import { getKioskOneTimeCodesList } from "@/lib/kiosk-codes"

export default async function DashboardPage() {
  const session = await getAdminSession()
  if (!session) redirect("/login")
  
  const currentUserRole = session.role
  const adminTier = session.adminTier
  const scopedCampusId = session.campusId // null para Todas las Sedes; ID de sede si está restringido a 1 sede
  const permissions = session.permissions || []

  // Helper de permiso: Si es SUPER_ADMIN o tiene el permiso explícito en su cuenta
  const hasAccess = (moduleId: string) => {
    if (moduleId === "logs") {
      return currentUserRole === "SUPER_ADMIN"
    }
    if (currentUserRole === "SUPER_ADMIN") return true
    return permissions.includes(moduleId)
  }

  const [
    records,
    rawUsers,
    rawAdmins,
    initialAnalytics,
    rules,
    allCampusesWithCounts,
    catalogCourses,
    technicianSchedules,
    overtimeSettings,
    auditLogs,
    kioskCodes,
  ] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: {
        ...(scopedCampusId ? { campusId: scopedCampusId } : {}),
      },
      orderBy: { timestamp: 'desc' },
      take: 1000,
      include: {
        user: { select: { id: true, name: true, dni: true, role: true, defaultShift: true } },
        campus: { select: { id: true, name: true } },
        course: { select: { id: true, name: true } },
      }
    }),
    // Personal Operativo: Docentes y Administrativos
    prisma.user.findMany({
      where: {
        role: { in: ['DOCENTE', 'ADMINISTRATIVO'] },
        ...(scopedCampusId ? { campusId: scopedCampusId } : {}),
      },
      include: {
        campus: { select: { id: true, name: true } },
        courses: { select: { id: true, name: true } },
      },
      orderBy: { name: 'asc' },
      take: 500,
    }),
    hasAccess("admins") || hasAccess("kiosk")
      ? prisma.user.findMany({
          where: {
            OR: [
              { adminRole: { in: ['SUPER_ADMIN', 'ADMIN_SECUNDARIO'] } },
              { role: { in: ['SUPER_ADMIN', 'ADMIN_SECUNDARIO'] } }
            ]
          },
          include: { campus: { select: { id: true, name: true } } },
          orderBy: { name: 'asc' },
        })
      : Promise.resolve([]),
    computeAnalytics({ days: 30, campusId: scopedCampusId }),
    hasAccess("rules")
      ? prisma.toleranceRule.findMany({
          where: scopedCampusId ? { OR: [{ campusId: scopedCampusId }, { campusId: null }] } : undefined,
          include: { campus: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve([]),
    prisma.campus.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { users: true, records: true, rules: true }
        }
      }
    }),
    hasAccess("catalogs")
      ? prisma.course.findMany({
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: { records: true }
            }
          }
        })
      : Promise.resolve([]),
    hasAccess("rules") || hasAccess("users")
      ? prisma.technicianSchedule.findMany({
          where: scopedCampusId ? { campusId: scopedCampusId } : undefined,
          orderBy: [{ date: 'desc' }, { expectedEntryTime: 'asc' }],
          include: {
            user: { select: { id: true, name: true, dni: true } },
            campus: { select: { id: true, name: true } },
          },
          take: 300,
        })
      : Promise.resolve([]),
    hasAccess("reports") ? getOvertimeSettingsAction() : Promise.resolve(undefined),
    currentUserRole === "SUPER_ADMIN" ? getAuditLogs() : Promise.resolve([]),
    hasAccess("kiosk") ? getKioskOneTimeCodesList() : Promise.resolve([]),
  ])

  const users = rawUsers.map(({ password: _pw, ...u }) => u)
  const admins = rawAdmins.map(({ password: _pw, ...a }) => a)

  const allCampuses = allCampusesWithCounts.map((c) => ({ id: c.id, name: c.name }))
  const catalogCampuses = scopedCampusId
    ? allCampusesWithCounts.filter((c) => c.id === scopedCampusId)
    : allCampusesWithCounts

  const weeklySeries = initialAnalytics.daily.slice(-7).map((d) => ({
    ...d,
    label: formatDayLabel(d.day),
  }))

  const visibleCampuses = scopedCampusId
    ? allCampuses.filter((c) => c.id === scopedCampusId)
    : allCampuses

  const defaultTab = hasAccess("overview") ? "overview" :
    hasAccess("analytics") ? "analytics" :
    hasAccess("reports") ? "reports" :
    hasAccess("rules") ? "rules" :
    hasAccess("users") ? "users" :
    hasAccess("catalogs") ? "catalogs" :
    hasAccess("admins") ? "admins" : "overview"

  const tierLabel =
    adminTier === "SUPER_ADMIN"
      ? "Super Admin"
      : adminTier === "ADMIN_SEDE"
      ? "Admin por Sede"
      : "Admin General"
  
  const allowedModules = [
    ...(hasAccess("overview") ? ["overview"] : []),
    ...(hasAccess("analytics") ? ["analytics"] : []),
    ...(hasAccess("reports") ? ["reports"] : []),
    ...(hasAccess("rules") ? ["rules"] : []),
    ...(hasAccess("users") ? ["users"] : []),
    ...(hasAccess("catalogs") ? ["catalogs"] : []),
    ...(hasAccess("admins") ? ["admins"] : []),
    ...(hasAccess("kiosk") ? ["kiosk"] : []),
    ...(currentUserRole === "SUPER_ADMIN" ? ["logs"] : []),
  ]

  return (
    <>
      <DashboardShell
        defaultTab={defaultTab}
        adminName={session.name || "Administrador"}
        tierLabel={tierLabel}
        campusName={session.campusName || null}
        currentUserRole={currentUserRole}
        allowedModules={allowedModules}
      >
        {hasAccess("overview") && (
          <TabsContent value="overview" className="m-0 p-0 outline-none">
            <DashboardOverview records={records} weekly={weeklySeries} />
          </TabsContent>
        )}

        {hasAccess("analytics") && (
          <TabsContent value="analytics" className="m-0 p-0 outline-none">
            <DashboardAnalytics initialData={initialAnalytics} />
          </TabsContent>
        )}

        <TabsContent value="upload" className="m-0 p-0 outline-none">
          <DashboardUpload />
        </TabsContent>

        {hasAccess("reports") && (
          <TabsContent value="reports" className="m-0 p-0 outline-none">
            <DashboardReports
              initialRecords={records}
              campuses={visibleCampuses}
              initialOvertimeSettings={overtimeSettings}
            />
          </TabsContent>
        )}

        {hasAccess("rules") && (
          <TabsContent value="rules" className="m-0 p-0 outline-none">
            <DashboardRules
              rules={rules}
              campuses={visibleCampuses}
              technicians={users as any}
            />
          </TabsContent>
        )}

        {(hasAccess("rules") || hasAccess("users")) && (
          <TabsContent value="schedules" className="m-0 p-0 outline-none">
            <DashboardSchedules
              initialSchedules={technicianSchedules as any}
              technicians={users as any}
              campuses={visibleCampuses}
            />
          </TabsContent>
        )}

        {hasAccess("users") && (
          <TabsContent value="users" className="m-0 p-0 outline-none">
            <DashboardUsers
              users={users}
              campuses={visibleCampuses}
              courses={catalogCourses}
              currentUserRole={currentUserRole}
            />
          </TabsContent>
        )}

        {hasAccess("catalogs") && (
          <TabsContent value="catalogs" className="m-0 p-0 outline-none">
            <DashboardCatalogs campuses={catalogCampuses} courses={catalogCourses} />
          </TabsContent>
        )}

        {(hasAccess("admins") || hasAccess("kiosk")) && (
          <TabsContent value="admins" className="m-0 p-0 outline-none">
            <DashboardAdmins
              admins={admins}
              campuses={visibleCampuses.length > 0 && scopedCampusId ? visibleCampuses : allCampuses}
              currentUserRole={currentUserRole}
              canManageKiosk={hasAccess("kiosk")}
              initialKioskCodes={kioskCodes}
            />
          </TabsContent>
        )}

        {currentUserRole === "SUPER_ADMIN" && (
          <TabsContent value="logs" className="m-0 p-0 outline-none">
            <DashboardAuditLogs initialLogs={auditLogs} />
          </TabsContent>
        )}

        <TabsContent value="manuals" className="m-0 p-0 outline-none">
          <DashboardManuals adminTier={adminTier} />
        </TabsContent>
      </DashboardShell>

      <ForceChangePasswordModal
        mustChange={Boolean(session.mustChangePassword)}
        adminName={session.name || "Administrador"}
      />
    </>
  )
}
