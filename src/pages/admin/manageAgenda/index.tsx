/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import dayjs from "dayjs";
import React, {
  useEffect,
  useMemo,
  useState,
  useCallback,
  Suspense,
  lazy,
} from "react";
import {
  Box,
  Button,
  Checkbox,
  Group,
  Loader,
  Menu,
  ActionIcon,
  Tooltip,
  Avatar,
  Stack,
  Text,
  VisuallyHidden,
} from "@mantine/core";
import "react-big-calendar/lib/css/react-big-calendar.css";
import CustomCalendar from "../../../components/customCalendar/CustomCalendar";
import {
  Appointment,
  type AppointmentMove,
  cancelAppointment,
  createAppointmentsBatch,
  createMultiEmployeeBatch,
  deleteAppointment,
  getAppointmentsByOrganizationId,
  markAttendance,
  describeClientNotification,
  previewSeriesReschedule,
  rescheduleSeriesFromAppointment,
  updateAppointment,
} from "../../../services/appointmentService";
import SeriesRescheduleContent from "./components/SeriesRescheduleContent";
import {
  Employee,
  getEmployeesByOrganizationId,
  updateEmployee,
} from "../../../services/employeeService";
import { Client } from "../../../services/clientService";
import { Service, getServicesByOrganizationId } from "../../../services/serviceService";
import { showNotification } from "@mantine/notifications";
import { openConfirmModal, modals } from "@mantine/modals";
import { useSelector } from "react-redux";
import { RootState } from "../../../app/store";
import { usePermissions } from "../../../hooks/usePermissions";
import { CustomLoader } from "../../../components/customLoader/CustomLoader";
import {
  endOfDayInTimezone,
  endOfMonthInTimezone,
  startOfDayInTimezone,
  startOfMonthInTimezone,
} from "../../../utils/timezoneUtils";
import { useNavigate } from "react-router-dom";
import { useMediaQuery } from "@mantine/hooks";
import { sendOrgReminders } from "../../../services/reminderService";

import { useWhatsappStatus } from "../../../hooks/useWhatsappStatus";
import type { WaCode } from "../../../utils/waRealtime";
import { getMetaStatus } from "../../../services/organizationService";
import WhatsAppStatusPill from "./components/WhatsAppStatusPill";
import SchedulerQuickActionsMenu from "./components/SchedulerQuickActionsMenu";
import GettingStarted, { GettingStartedToggle } from "./components/GettingStarted";
import { useGettingStartedPrefs } from "./components/useGettingStartedPrefs";
import { gettingStartedSteps, isGettingStartedRelevant } from "./components/gettingStartedModel";
import ImpactSurveyModal from "./components/ImpactSurveyModal";
import RenewalPromoModal from "./components/RenewalPromoModal";
import QuickPermissionsModal from "./components/QuickPermissionsModal";
import { IconShieldCog, IconCalendarOff, IconPlus } from "@tabler/icons-react";

import type { EmployeeBlockData } from "./components/AppointmentModal";

// 🚀 Lazy loading de modales para mejorar carga inicial
const AppointmentModal = lazy(() => import("./components/AppointmentModal"));
const SearchAppointmentsModal = lazy(
  () => import("./components/SearchAppointmentsModal"),
);
const ReorderEmployeesModal = lazy(
  () => import("./components/ReorderEmployeesModal"),
);
const AgendaBlockModal = lazy(() => import("./components/AgendaBlockModal"));
const AvailabilityModal = lazy(() => import("./components/AvailabilityModal"));

export interface CreateAppointmentPayload {
  service: Service;
  services: Service[];
  client: Client;
  employee: Employee;
  employeeRequestedByClient: boolean;
  startDate: Date;
  endDate: Date;
  status: string;
  organizationId: string;
  advancePayment?: number;
  // Duraciones personalizadas por servicio (en minutos)
  // Clave: serviceId, Valor: duración en minutos
  customDurations?: Record<string, number>;
  // Paquete de sesiones del cliente (si aplica)
  clientPackageId?: string | null;
  usePackageForServices?: Record<string, string>; // serviceId -> clientPackageId
  // Valores de campos personalizados con scope "booking" (Organization.clientFormConfig.fields)
  customFieldValues?: Record<string, unknown>;
  // 🔄 Al reprogramar (editar día/hora/profesional): avisar al cliente por WhatsApp (por defecto sí)
  notifyClientOnReschedule?: boolean;
}

const ScheduleView: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [newAppointment, setNewAppointment] = useState<
    Partial<CreateAppointmentPayload>
  >({ services: [] });

  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width: 768px)") ?? false;

  const [modalOpenedAppointment, setModalOpenedAppointment] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [filteredServices, setFilteredServices] = useState<Service[]>([]);
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);
  // Cambio propuesto al arrastrar (el modal lo aplica sobre la cita original)
  const [pendingMove, setPendingMove] = useState<AppointmentMove | null>(null);
  const [editModalInitialTab, setEditModalInitialTab] = useState<
    string | undefined
  >(undefined);
  const [loadingAgenda, setLoadingAgenda] = useState(false);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [creatingAppointment, setCreatingAppointment] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [reorderModalOpened, setReorderModalOpened] = useState(false);
  const [blockModalOpened, setBlockModalOpened] = useState(false);
  const [availabilityModalOpened, setAvailabilityModalOpened] = useState(false);
  // Se incrementa al crear un bloqueo → fuerza recálculo de disponibilidad mensual
  const [availabilityRefreshKey, setAvailabilityRefreshKey] = useState(0);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [sendingReminders, setSendingReminders] = useState(false);

  const [reminderDate, setReminderDate] = useState<Date | null>(null);
  const [permissionsEmployee, setPermissionsEmployee] = useState<Employee | null>(null);

  // Identificador del usuario actual, con su "profesional" asociado
  const userId = useSelector((state: RootState) => state.auth.userId as string);
  const role = useSelector((state: RootState) => state.auth.role);

  // organizationId del auth slice: se setea junto con los permisos en useAuthInitializer,
  // así que su presencia garantiza que los permisos ya están cargados.
  const authOrgId = useSelector(
    (state: RootState) => state.auth.organizationId,
  );

  // Datos de la organización
  const organization = useSelector(
    (state: RootState) => state.organization.organization,
  );
  const organizationId = organization?._id;
  const organizationTimezone = organization?.timezone || "UTC"; // 🌍 Timezone de la org

  const initialClientId = useMemo(
    () => organization?.clientIdWhatsapp || organization?._id || "",
    [organization?._id, organization?.clientIdWhatsapp],
  );

  const isMetaConnection = organization?.waConnectionType === "meta";

  // ✅ Hook centralizado de WA (stack Baileys). Solo es la fuente de verdad para
  // orgs conectadas por Baileys — las orgs con waConnectionType "meta" no tienen
  // sesión Baileys real y este hook siempre reportaría "desconectado" para ellas.
  const {
    code: baileysCode, // "ready" | "connecting" | ...
    reason: baileysReason, // detalle técnico si aplica
    // me,           // si quieres mostrar cuenta conectada, está disponible

    // acciones y utilidades
    recheck: recheckBaileys, // para el botón "Reconsultar"
  } = useWhatsappStatus(organizationId, initialClientId);

  // Estado de conexión Meta (Cloud API) — solo se consulta para orgs conectadas por Meta.
  const [metaStatus, setMetaStatus] = useState<{
    connected: boolean;
    pending: boolean;
    reason?: string;
  } | null>(null);

  const recheckMeta = useCallback(async () => {
    if (!organizationId) return;
    try {
      const s = await getMetaStatus(organizationId as string);
      setMetaStatus(s);
    } catch {
      setMetaStatus({ connected: false, pending: false, reason: "status_fetch_failed" });
    }
  }, [organizationId]);

  useEffect(() => {
    if (!isMetaConnection || !organizationId) return;
    recheckMeta();
  }, [isMetaConnection, organizationId, recheckMeta]);

  const code: WaCode = isMetaConnection
    ? metaStatus?.connected
      ? "ready"
      : metaStatus?.pending
      ? "waiting_qr"
      : metaStatus
      ? "disconnected"
      : "connecting"
    : baileysCode;

  const reason = isMetaConnection
    ? metaStatus?.pending
      ? "Verificación del número en progreso."
      : metaStatus?.reason || ""
    : baileysReason;

  const recheck = isMetaConnection ? recheckMeta : recheckBaileys;

  const { hasPermission } = usePermissions();
  const canViewAll = hasPermission("appointments:view_all");
  const readyForScopedFetch =
    Boolean(organizationId) &&
    Boolean(authOrgId) &&
    (canViewAll || Boolean(userId));

  const normalizeAppointmentDates = (apts: Appointment[]): Appointment[] =>
    apts.map((a) => ({
      ...a,
      startDate: new Date(a.startDate),
      endDate: new Date(a.endDate),
    }));

  // ---------- DATA FETCH ----------
  useEffect(() => {
    if (!readyForScopedFetch) return;
    setLoadingAgenda(true);
    Promise.all([
      fetchEmployees(),
      fetchAppointmentsForMonth(currentDate),
    ]).finally(() => setLoadingAgenda(false));
  }, [readyForScopedFetch]);

  // ---------- DATA: Servicios (para el filtro de disponibilidad mensual) ----------
  useEffect(() => {
    if (!organizationId) return;
    getServicesByOrganizationId(organizationId as string)
      .then((svcs) => setAllServices(svcs.filter((s) => s.isActive !== false)))
      .catch(() => setAllServices([]));
  }, [organizationId]);

  // ---------- Ajuste de servicios según profesional ----------
  useEffect(() => {
    if (newAppointment.employee) {
      const selectedEmployee = employees.find(
        (employee) => employee._id === newAppointment.employee?._id,
      );
      if (selectedEmployee) {
        setFilteredServices(selectedEmployee.services as unknown as Service[]);
      }
    } else {
      setFilteredServices([]);
    }
  }, [newAppointment.employee, employees]);

  const isWhatsAppReady = code === "ready";

  // «Primeros pasos» (reemplaza las tres guías): solo para el administrador
  const gsPrefs = useGettingStartedPrefs(organization?._id);
  const gsSteps = useMemo(
    () =>
      gettingStartedSteps({
        servicesCount: allServices.length,
        employeesCount: employees.length,
        employeesWithServices: employees.filter((e) => (e.services?.length ?? 0) > 0).length,
        scheduleSaved:
          !!organization?.weeklySchedule?.enabled ||
          (!!organization?.openingHours?.start && (organization?.openingHours?.businessDays?.length ?? 0) > 0),
        hasAppointments: !!organization?.onboardingMilestones?.firstAppointmentAt || appointments.length > 0,
        whatsappConnected:
          isWhatsAppReady || !!organization?.onboardingMilestones?.whatsappConnectedAt || organization?.waConnectionType === "meta",
        linkShared: gsPrefs.linkShared,
      }),
    [allServices.length, employees, organization, appointments.length, isWhatsAppReady, gsPrefs.linkShared]
  );
  const showGettingStarted =
    role === "admin" &&
    !gsPrefs.hidden &&
    isGettingStartedRelevant(gsSteps, organization?.onboardingMilestones?.setupCompletedAt, Date.now());
  const gsExpanded = showGettingStarted && !gsPrefs.collapsed;

  // ---------- Envío de recordatorios (campaña bulk) ----------
  const handleSendDailyReminders = () => {
    if (sendingReminders) return;

    if (!reminderDate) {
      showNotification({
        title: "Selecciona una fecha",
        message:
          "Debes elegir el día para el que quieres enviar los recordatorios.",
        color: "orange",
        autoClose: 3000,
        position: "top-right",
      });
      return;
    }

    const dateLabel = reminderDate.toLocaleDateString("es-CO", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    openConfirmModal({
      title: "Enviar recordatorios",
      centered: true,
      children: (
        <p>
          Se enviarán mensajes a los{" "}
          <strong>clientes con citas el día {dateLabel}</strong> que{" "}
          <strong>aún no tienen recordatorio</strong>. ¿Deseas continuar?
        </p>
      ),
      labels: { confirm: "Sí, enviar", cancel: "Cancelar" },
      confirmProps: { color: "grape" },
      onConfirm: async () => {
        if (sendingReminders) return;
        setSendingReminders(true);
        try {
          if (!isWhatsAppReady) {
            showNotification({
              title: "WhatsApp no está listo",
              message: reason || "La sesión no está en estado 'ready'.",
              color: "orange",
              autoClose: 3500,
              position: "top-right",
            });
            return;
          }

          const r = await sendOrgReminders(organizationId as string, {
            dryRun: false,
            targetDate: reminderDate.toISOString(), // o .toISOString().slice(0, 10)
          });

          const results = r?.results ?? r?.data?.results ?? [];
          const prepared = results.reduce(
            (sum: number, it: { prepared: any }) =>
              sum + Number(it?.prepared ?? 0),
            0,
          );

          showNotification({
            title: "Campaña creada",
            message: `Se prepararon ${prepared} mensajes para enviar.`,
            color: "green",
            autoClose: 3500,
            position: "top-right",
          });
        } catch (error) {
          showNotification({
            title: "Error",
            message: "No se pudieron enviar los recordatorios.",
            color: "red",
            autoClose: 3000,
            position: "top-right",
          });
          console.error(error);
        } finally {
          setSendingReminders(false);
        }
      },
    });
  };

  // ---------- DATA: Profesionales/Citas ----------
  const fetchEmployees = useCallback(async () => {
    if (!readyForScopedFetch) return;
    try {
      const response = await getEmployeesByOrganizationId(
        organizationId as string,
      );
      let activeEmployees = response.filter((e) => e.isActive);

      if (!canViewAll) {
        if (!userId) return;
        activeEmployees = activeEmployees.filter((emp) => emp._id === userId);
      }
      setEmployees(activeEmployees);
    } catch (error) {
      console.error(error);
    }
  }, [readyForScopedFetch, organizationId, canViewAll, userId]);

  const fetchAppointmentsForMonth = useCallback(
    async (date: Date) => {
      if (!readyForScopedFetch) return;
      setLoadingMonth(true);
      try {
        // El mes más 6 días a cada lado: la vista Semana filtra esta misma lista, y
        // una semana que cruza de mes (p. ej. 30 nov – 6 dic) perdía los días del
        // otro mes (Soylashista: el lunes 30 salía vacío con el mes de diciembre cargado).
        const start = dayjs(startOfMonthInTimezone(date, organizationTimezone))
          .subtract(6, "day")
          .toISOString();
        const end = dayjs(endOfMonthInTimezone(date, organizationTimezone))
          .add(6, "day")
          .toISOString();
        const response = await getAppointmentsByOrganizationId(
          organizationId as string,
          start,
          end,
        );

        const scoped = canViewAll
          ? response
          : userId
            ? response.filter((a) => a.employee._id === userId)
            : [];

        setAppointments(normalizeAppointmentDates(scoped));
      } finally {
        setLoadingMonth(false);
      }
    },
    [readyForScopedFetch, organizationId, organizationTimezone, canViewAll, userId],
  );

  const fetchAppointmentsForDay = useCallback(
    async (date: Date): Promise<Appointment[]> => {
      if (!readyForScopedFetch) return [];
      try {
        const start = startOfDayInTimezone(date, organizationTimezone);
        const end = endOfDayInTimezone(date, organizationTimezone);
        const response = await getAppointmentsByOrganizationId(
          organizationId as string,
          start,
          end,
        );

        const scoped = canViewAll
          ? response
          : userId
            ? response.filter((a) => a.employee._id === userId)
            : [];

        return normalizeAppointmentDates(scoped);
      } catch {
        console.error("Error al obtener citas del día");
        return [];
      }
    },
    [readyForScopedFetch, organizationId, organizationTimezone, canViewAll, userId],
  );
  /**
   * MANEJO DE SERVICIO
   */
  // const handleServiceChange = (serviceId: string | null) => {
  //   const selectedService = filteredServices.find(
  //     (service) => service._id === serviceId
  //   );
  //   setNewAppointment({ ...newAppointment, services: selectedService });
  // };

  /**
   * MANEJO DE EMPLEADO
   */
  const handleEmployeeChange = useCallback(
    (value: string | null) => {
      const selectedEmployee = employees.find((emp) => emp._id === value);
      if (selectedEmployee) {
        setNewAppointment((prev) => ({ ...prev, employee: selectedEmployee }));
        setFilteredServices(selectedEmployee.services as unknown as Service[]);
      } else {
        setNewAppointment((prev) => ({ ...prev, employee: undefined }));
        setFilteredServices([]);
      }
    },
    [employees],
  );

  /**
   * MANEJO DE CLIENTE
   */
  const handleClientChange = useCallback(
    (client: Client | null) => {
      setNewAppointment((prev) => ({ ...prev, client: client ?? undefined }));
    },
    [],
  );

  /**
   * COMBINAR FECHA + HORA
   */
  const combineDateAndTime = useCallback(
    (dateDay: Date | null, dateHour: Date): Date | null => {
      if (!dateDay) return null;
      const combinedDate = new Date(dateDay);
      combinedDate.setHours(dateHour.getHours());
      combinedDate.setMinutes(dateHour.getMinutes());
      combinedDate.setSeconds(dateHour.getSeconds());
      combinedDate.setMilliseconds(dateHour.getMilliseconds());
      return combinedDate;
    },
    [],
  );

  /**
   * ABRIR MODAL NUEVA CITA
   */
  const openModal = useCallback(
    (selectedDay: Date | null, interval?: Date, employeeId?: string) => {
      const startDate =
        combineDateAndTime(selectedDay, interval || new Date()) || new Date();

      if (employees.length > 0) {
        setNewAppointment((prev) => ({
          ...prev,
          startDate: prev.startDate || startDate,
          employee: employeeId
            ? employees.find((employee) => employee._id === employeeId) ||
              prev.employee
            : prev.employee,
        }));
        setModalOpenedAppointment(true);
      } else {
        showNotification({
          title: "Error",
          message:
            "Debes tener al menos un profesional activo para agendar citas.",
          color: "red",
          autoClose: 3000,
          position: "top-right",
        });
      }
    },
    [employees, combineDateAndTime],
  );

  /**
   * CERRAR MODAL
   */
  const closeModal = useCallback(() => {
    setNewAppointment({ services: [] });
    setModalOpenedAppointment(false);
    setSelectedAppointment(null);
    setPendingMove(null);
    setFilteredServices([]);
    setEditModalInitialTab(undefined);
  }, []);

  /**
   * EDITAR CITA
   */
  // `move`: cambio propuesto al arrastrar la cita. La cita seleccionada sigue siendo la
  // ORIGINAL y el cambio va precargado en el formulario: así el modal ve que es una
  // reprogramación (aparece «Avisar al cliente por WhatsApp», marcada) y el guardado
  // compara contra el horario original para enviar el aviso.
  const handleEditAppointment = useCallback(
    (appointment: Appointment, initialTab?: string, move?: AppointmentMove) => {
      setSelectedAppointment(appointment);
      setPendingMove(move ?? null);
      setNewAppointment({
        service: appointment.service,
        services: appointment.service ? [appointment.service] : [],
        client: appointment.client,
        employee: move?.employee ?? appointment.employee,
        employeeRequestedByClient: appointment.employeeRequestedByClient,
        startDate: new Date(move?.startDate ?? appointment.startDate),
        endDate: new Date(move?.endDate ?? appointment.endDate),
        status: appointment.status,
        advancePayment: appointment.advancePayment,
        customFieldValues: appointment.customFieldValues,
      });
      setEditModalInitialTab(initialTab);
      setModalOpenedAppointment(true);
    },
    [],
  );

  /**
   * ELIMINAR CITA - Elimina definitivamente una cita (útil para citas canceladas)
   */
  const handleDeleteAppointment = useCallback(
    (appointmentId: string) => {
      openConfirmModal({
        title: "Eliminar cita",
        centered: true,
        children: (
          <Text size="sm">
            ¿Estás seguro de que deseas eliminar esta cita definitivamente? Esta
            acción no se puede deshacer.
          </Text>
        ),
        labels: { confirm: "Eliminar", cancel: "Cancelar" },
        confirmProps: { color: "red" },
        onConfirm: async () => {
          try {
            await deleteAppointment(appointmentId);
            showNotification({
              title: "Éxito",
              message: "La cita ha sido eliminada definitivamente.",
              color: "green",
              autoClose: 3000,
              position: "top-right",
            });
            fetchAppointmentsForMonth(currentDate);
          } catch (error) {
            showNotification({
              title: "Error",
              message: "No se pudo eliminar la cita.",
              color: "red",
              autoClose: 3000,
              position: "top-right",
            });
            console.error(error);
          }
        },
      });
    },
    [currentDate, fetchAppointmentsForMonth],
  );

  /**
   * CANCELAR CITA - Muestra modal con opciones de cancelar o eliminar
   */
  const handleCancelAppointment = useCallback(
    (appointmentId: string) => {
      const CancelModalContent = () => {
        const [loading, setLoading] = useState(false);
        const [notifyClient, setNotifyClient] = useState(false);

        const handleCancel = async () => {
          setLoading(true);
          try {
            await cancelAppointment(appointmentId, notifyClient);
            modals.closeAll();
            showNotification({
              title: "Éxito",
              message: notifyClient
                ? "La cita ha sido cancelada y se ha notificado al cliente."
                : "La cita ha sido cancelada y se mantiene en el historial.",
              color: "green",
              autoClose: 3000,
              position: "top-right",
            });
            fetchAppointmentsForMonth(currentDate);
          } catch (error) {
            showNotification({
              title: "Error",
              message: "No se pudo cancelar la cita.",
              color: "red",
              autoClose: 3000,
              position: "top-right",
            });
            console.error(error);
            setLoading(false);
          }
        };

        const handleDelete = async () => {
          setLoading(true);
          try {
            await deleteAppointment(appointmentId);
            modals.closeAll();
            showNotification({
              title: "Éxito",
              message: "La cita ha sido eliminada definitivamente.",
              color: "green",
              autoClose: 3000,
              position: "top-right",
            });
            fetchAppointmentsForMonth(currentDate);
          } catch (error) {
            showNotification({
              title: "Error",
              message: "No se pudo eliminar la cita.",
              color: "red",
              autoClose: 3000,
              position: "top-right",
            });
            console.error(error);
            setLoading(false);
          }
        };

        return (
          <Stack gap="md">
            {loading && (
              <Group justify="center" py="md">
                <Loader size="sm" />
                <Text size="sm" c="dimmed">
                  Procesando...
                </Text>
              </Group>
            )}
            {!loading && (
              <>
                <Text size="sm" c="dimmed">
                  Selecciona una opción:
                </Text>
                <Checkbox
                  label="Informar al cliente de la cancelación por WhatsApp"
                  description="Se enviará un mensaje automático al cliente notificando la cancelación"
                  checked={notifyClient}
                  onChange={(e) => setNotifyClient(e.currentTarget.checked)}
                />
                <Button
                  color="orange"
                  variant="light"
                  fullWidth
                  onClick={handleCancel}
                  disabled={loading}
                >
                  Cancelar cita (mantener en historial)
                </Button>
                <Text size="xs" c="dimmed" ta="center">
                  La cita quedará marcada como cancelada pero visible en el
                  historial del cliente.
                </Text>
                <Button
                  color="red"
                  variant="filled"
                  fullWidth
                  onClick={handleDelete}
                  disabled={loading}
                >
                  Eliminar definitivamente
                </Button>
                <Text size="xs" c="dimmed" ta="center">
                  La cita se eliminará por completo del sistema. Útil para citas
                  creadas por error.
                </Text>
                <Button
                  variant="subtle"
                  color="gray"
                  fullWidth
                  onClick={() => modals.closeAll()}
                  disabled={loading}
                >
                  Volver
                </Button>
              </>
            )}
          </Stack>
        );
      };

      modals.open({
        title: "¿Qué deseas hacer con esta cita?",
        centered: true,
        closeOnClickOutside: false,
        closeOnEscape: false,
        withCloseButton: true,
        children: <CancelModalContent />,
      });
    },
    [currentDate, fetchAppointmentsForMonth],
  );

  /**
   * CONFIRMAR CITA
   */
  const handleConfirmAppointment = useCallback(
    (appointmentId: string) => {
      const appointment = appointments.find((a) => a._id === appointmentId);
      if (!appointment) {
        showNotification({
          title: "Error",
          message: "No se encontró la cita seleccionada.",
          color: "red",
          autoClose: 3000,
          position: "top-right",
        });
        return;
      }

      openConfirmModal({
        title: "Confirmar cita",
        children: (
          <div>
            <p>¿Estás seguro de que deseas confirmar esta cita?</p>
            <Box mt="md">
              <Text size="sm" fw={500}>
                Resumen de la cita:
              </Text>
              <Text size="sm">Cliente: {appointment.client?.name}</Text>
              <Text size="sm">Servicio: {appointment.service?.name}</Text>
              <Text size="sm">
                Fecha y hora:{" "}
                {new Date(appointment.startDate).toLocaleString("es-CO")}
              </Text>
              <Text size="sm">
                Profesional: {appointment.employee?.names || "No asignado"}
              </Text>
              <Text size="sm">
                Abono: ${appointment.advancePayment?.toLocaleString("es-CO")}
              </Text>
            </Box>
          </div>
        ),
        centered: true,
        labels: { confirm: "Confirmar", cancel: "Cancelar" },
        confirmProps: { color: "green" },
        onConfirm: async () => {
          try {
            await updateAppointment(appointmentId, { status: "confirmed" });
            showNotification({
              title: "Éxito",
              message: "La cita ha sido confirmada.",
              color: "green",
              autoClose: 3000,
              position: "top-right",
            });
            fetchAppointmentsForMonth(currentDate);
          } catch (error) {
            showNotification({
              title: "Error",
              message: "No se pudo confirmar la cita.",
              color: "red",
              autoClose: 3000,
              position: "top-right",
            });
            console.error(error);
          }
        },
      });
    },
    [appointments, fetchAppointmentsForMonth, currentDate],
  );

  /**
   * MARCAR ASISTENCIA
   */
  const handleMarkAttendance = useCallback(
    (appointmentId: string, status: "attended" | "no_show") => {
      // "Asistió" se ejecuta directamente sin modal
      if (status === "attended") {
        openConfirmModal({
          title: "Marcar asistencia",
          centered: true,
          children: (
            <Text size="sm">
              ¿Confirmas que el cliente asistió a esta cita?
            </Text>
          ),
          labels: { confirm: "Sí, asistió", cancel: "Cancelar" },
          confirmProps: { color: "teal" },
          onConfirm: async () => {
            try {
              await markAttendance(appointmentId, "attended");
              showNotification({
                title: "Éxito",
                message: "La cita se marcó como asistida.",
                color: "teal",
                autoClose: 3000,
                position: "top-right",
              });
              fetchAppointmentsForMonth(currentDate);
            } catch (error) {
              showNotification({
                title: "Error",
                message: "No se pudo registrar la asistencia.",
                color: "red",
                autoClose: 3000,
                position: "top-right",
              });
              console.error(error);
            }
          },
        });
        return;
      }

      // "No asistió" abre modal con opción de notificar por WhatsApp
      const NoShowModalContent = () => {
        const [loading, setLoading] = useState(false);
        const [notifyClient, setNotifyClient] = useState(false);

        const handleConfirm = async () => {
          setLoading(true);
          try {
            await markAttendance(appointmentId, "no_show", notifyClient);
            modals.closeAll();
            showNotification({
              title: "Éxito",
              message: notifyClient
                ? "La cita se marcó como no asistida y se notificó al cliente."
                : "La cita se marcó como no asistida.",
              color: "pink",
              autoClose: 3000,
              position: "top-right",
            });
            fetchAppointmentsForMonth(currentDate);
          } catch (error) {
            showNotification({
              title: "Error",
              message: "No se pudo registrar la asistencia.",
              color: "red",
              autoClose: 3000,
              position: "top-right",
            });
            console.error(error);
            setLoading(false);
          }
        };

        return (
          <Stack gap="md">
            {loading ? (
              <Group justify="center" py="md">
                <Loader size="sm" />
                <Text size="sm" c="dimmed">
                  Procesando...
                </Text>
              </Group>
            ) : (
              <>
                <Text size="sm">
                  ¿Confirmas que el cliente no asistió a esta cita?
                </Text>
                <Checkbox
                  label="Informar al cliente por WhatsApp"
                  description="Se enviará un mensaje automático notificando la no asistencia"
                  checked={notifyClient}
                  onChange={(e) => setNotifyClient(e.currentTarget.checked)}
                />
                <Button
                  color="pink"
                  variant="light"
                  fullWidth
                  onClick={handleConfirm}
                >
                  Marcar como no asistió
                </Button>
                <Button
                  variant="subtle"
                  color="gray"
                  fullWidth
                  onClick={() => modals.closeAll()}
                >
                  Cancelar
                </Button>
              </>
            )}
          </Stack>
        );
      };

      modals.open({
        title: "Marcar no asistencia",
        centered: true,
        closeOnClickOutside: false,
        closeOnEscape: false,
        withCloseButton: true,
        children: <NoShowModalContent />,
      });
    },
    [fetchAppointmentsForMonth, currentDate],
  );

  /**
   * ➕ Crea los servicios agregados al editar una cita, encadenados después de ella y
   * dentro de su misma visita (groupId y enlace de confirmar/cancelar). Sin WhatsApp:
   * el cliente ya recibió la confirmación de la visita.
   */
  const addServicesToEditedAppointment = async (
    baseAppointmentId: string,
    data: {
      services: Service[];
      employee: Employee;
      client: Client;
      employeeRequestedByClient: boolean;
      startDate: Date;
      customDurations?: Record<string, number>;
    },
    skipConcurrencyCheck = false,
  ): Promise<void> => {
    try {
      await createAppointmentsBatch({
        services: data.services.map((s) => s._id),
        employee: data.employee,
        client: data.client,
        employeeRequestedByClient: data.employeeRequestedByClient,
        startDate: data.startDate,
        organizationId: organizationId as string,
        customDurations: data.customDurations,
        attachToAppointmentId: baseAppointmentId,
        skipNotification: true,
        ...(skipConcurrencyCheck && { skipConcurrencyCheck: true }),
      });
      showNotification({
        title: "Servicios agregados",
        message: `Se ${data.services.length === 1 ? "agregó" : "agregaron"} ${data.services
          .map((s) => s.name)
          .join(", ")} a continuación de la cita.`,
        color: "green",
        autoClose: 4000,
        position: "top-right",
      });
    } catch (error: any) {
      if (error?.response?.data?.data?.code === "CONCURRENCY_LIMIT_REACHED") {
        openConfirmModal({
          title: "Conflicto de horario",
          children: (
            <Stack gap="xs">
              <Text size="sm">
                La cita se actualizó, pero no se pudo agregar{" "}
                {data.services.map((s) => s.name).join(", ")}: {error.response.data.message}
              </Text>
              <Text size="sm" c="dimmed">
                ¿Deseas agregarlo de todas formas? El profesional quedará con dos citas al mismo tiempo.
              </Text>
            </Stack>
          ),
          labels: { confirm: "Agregar de todas formas", cancel: "Cancelar" },
          confirmProps: { color: "orange" },
          onConfirm: async () => {
            await addServicesToEditedAppointment(baseAppointmentId, data, true);
            fetchAppointmentsForMonth(currentDate);
          },
        });
        return;
      }
      showNotification({
        title: "No se agregaron los servicios",
        message:
          "La cita se actualizó, pero falló agregar los demás servicios: " +
          (error?.response?.data?.message || (error as Error).message),
        color: "red",
        autoClose: 6000,
        position: "top-right",
      });
    }
  };

  /**
   * CREAR O ACTUALIZAR CITA
   */
  const addOrUpdateAppointment = async (options?: {
    skipConcurrencyCheck?: boolean;
    /** 🔁 Cita de serie: "single" = solo esta, "following" = esta y las siguientes */
    seriesScope?: "single" | "following";
    forceSeries?: boolean;
  }) => {
    setCreatingAppointment(true);
    try {
      const {
        services,
        employee,
        employeeRequestedByClient,
        client,
        startDate,
        endDate,
        status,
        advancePayment,
        customDurations,
        clientPackageId,
        usePackageForServices,
        customFieldValues,
        notifyClientOnReschedule,
      } = newAppointment;

      if (
        services &&
        services.length > 0 &&
        employee &&
        client &&
        startDate &&
        endDate
      ) {
        // El fin solo es editable con 1 servicio o al editar; con varios lo calcula el backend
        if ((selectedAppointment || services.length === 1) && endDate <= startDate) {
          showNotification({
            title: "Revisa el horario",
            message: "La hora de fin debe ser posterior a la hora de inicio.",
            color: "red",
            autoClose: 4000,
            position: "top-right",
          });
          setCreatingAppointment(false);
          return;
        }

        if (selectedAppointment) {
          const firstService = services[0];
          // ¿La edición mueve la cita (día/hora/profesional)?
          const employeeId = (employee as any)?._id ?? employee;
          const originalEmployeeId =
            (selectedAppointment.employee as any)?._id ?? selectedAppointment.employee;
          const movesSchedule =
            new Date(selectedAppointment.startDate).getTime() !== startDate.getTime() ||
            String(employeeId) !== String(originalEmployeeId);

          const payload = {
            services: [firstService],
            employee,
            client,
            employeeRequestedByClient: employeeRequestedByClient ?? false,
            startDate,
            endDate,
            status: status || "pending",
            organizationId: organizationId as string,
            advancePayment,
            customFieldValues,
            // 🔄 Aviso de reprogramación por WhatsApp (casilla del modal, marcada por defecto)
            notifyClient: movesSchedule && (notifyClientOnReschedule ?? true),
            ...(options?.skipConcurrencyCheck && { skipConcurrencyCheck: true }),
          };

          // 🔁 Si se mueve una cita de serie (día/hora/profesional), preguntar si
          // aplicar el mismo cambio a las siguientes — antes se hacía a mano una por una.
          if (selectedAppointment.seriesId && movesSchedule && !options?.seriesScope) {
            const preview = await previewSeriesReschedule(selectedAppointment._id, payload);
            if (preview && preview.items.length > 0) {
              setCreatingAppointment(false);
              const modalId = "series-reschedule";
              modals.open({
                modalId,
                title: "Reprogramar cita de una serie",
                centered: true,
                zIndex: 400,
                children: (
                  <SeriesRescheduleContent
                    preview={preview}
                    timezone={organizationTimezone}
                    timeFormat={organization?.timeFormat}
                    onOnlyThis={() => {
                      modals.close(modalId);
                      addOrUpdateAppointment({ ...options, seriesScope: "single" });
                    }}
                    onThisAndFollowing={(force) => {
                      modals.close(modalId);
                      addOrUpdateAppointment({ ...options, seriesScope: "following", forceSeries: force });
                    }}
                    onCancel={() => modals.close(modalId)}
                  />
                ),
              });
              return;
            }
          }

          if (options?.seriesScope === "following") {
            const result = await rescheduleSeriesFromAppointment(selectedAppointment._id, {
              ...payload,
              force: options.forceSeries,
            });
            const skipped = result?.skipped.length ?? 0;
            const waNotice = describeClientNotification(result?.clientNotification);
            const warn = skipped > 0 || waNotice.warn;
            showNotification({
              title: "Serie reprogramada",
              message:
                `Se reprogramaron ${(result?.moved.length ?? 0) + 1} citas.` +
                (skipped > 0
                  ? ` ${skipped} ${skipped === 1 ? "se quedó" : "se quedaron"} en su horario por choque o fuera de horario.`
                  : "") +
                waNotice.text,
              color: warn ? "orange" : "green",
              autoClose: warn ? 7000 : 3000,
              position: "top-right",
            });
          } else {
            const updated = await updateAppointment(selectedAppointment._id, payload);
            const waNotice = describeClientNotification(updated?.clientNotification);
            showNotification({
              title: "Éxito",
              message: "Cita actualizada correctamente." + waNotice.text,
              color: waNotice.warn ? "orange" : "green",
              autoClose: waNotice.warn ? 7000 : 3000,
              position: "top-right",
            });
          }

          // ➕ Servicios agregados en la edición: la cita guarda un solo servicio,
          // así que cada servicio extra es una cita nueva de la misma visita, a continuación
          if (services.length > 1) {
            await addServicesToEditedAppointment(selectedAppointment._id, {
              services: services.slice(1),
              employee,
              client,
              employeeRequestedByClient: employeeRequestedByClient ?? false,
              startDate: endDate,
              customDurations,
            });
          }
        } else {
          const payload = {
            services: services.map((s) => s._id ?? s),
            employee,
            client,
            employeeRequestedByClient: employeeRequestedByClient ?? false,
            startDate,
            // Solo enviar endDate si hay un solo servicio (para duraciones personalizadas simples)
            // Para múltiples servicios, enviar customDurations
            endDate: services.length === 1 ? endDate : undefined,
            organizationId: organizationId as string,
            advancePayment,
            // Duraciones personalizadas por servicio (en minutos)
            customDurations: services.length > 1 ? customDurations : undefined,
            // Paquete de sesiones (si el admin eligió usar paquete)
            clientPackageId,
            usePackageForServices,
            customFieldValues,
            ...(options?.skipConcurrencyCheck && { skipConcurrencyCheck: true }),
          };

          await createAppointmentsBatch(payload);

          showNotification({
            title: "Éxito",
            message:
              "Citas creadas correctamente para los servicios seleccionados",
            color: "green",
            autoClose: 3000,
            position: "top-right",
          });
        }
        setCreatingAppointment(false);
        closeModal();
        fetchAppointmentsForMonth(currentDate);
      } else {
        // El modal ya valida antes de llamar; esto es solo un respaldo para que el
        // botón nunca se quede "cargando" sin decir nada.
        setCreatingAppointment(false);
        showNotification({
          title: "Falta información",
          message: "Completa cliente, profesional, al menos un servicio y la fecha y hora.",
          color: "orange",
          autoClose: 5000,
          position: "top-right",
        });
      }
    } catch (error: any) {
      const conflictData = error?.response?.data?.data;
      if (conflictData?.code === "CONCURRENCY_LIMIT_REACHED") {
        setCreatingAppointment(false);
        openConfirmModal({
          title: "Conflicto de horario",
          children: (
            <Stack gap="xs">
              <Text size="sm">{error.response.data.message}</Text>
              <Text size="sm" c="dimmed">
                ¿Deseas crear la cita de todas formas? El profesional quedará con dos citas al mismo tiempo.
              </Text>
            </Stack>
          ),
          labels: { confirm: "Crear de todas formas", cancel: "Cancelar" },
          confirmProps: { color: "orange" },
          onConfirm: () => addOrUpdateAppointment({ ...options, skipConcurrencyCheck: true }),
        });
        return;
      }
      showNotification({
        title: "Error",
        message: error?.response?.data?.message || (error as Error).message,
        color: "red",
        autoClose: 3000,
        position: "top-right",
      });
      setCreatingAppointment(false);
      console.error(error);
    }
  };

  /**
   * CREAR CITAS MULTI-PROFESIONAL
   */
  const handleMultiSave = useCallback(
    async (blocks: EmployeeBlockData[], options?: { skipConcurrencyCheck?: boolean }) => {
      if (!organizationId || !newAppointment.client) return;
      setCreatingAppointment(true);
      try {
        await createMultiEmployeeBatch({
          client: newAppointment.client._id,
          organizationId,
          advancePayment: newAppointment.advancePayment,
          employeeRequestedByClient: newAppointment.employeeRequestedByClient ?? false,
          blocks: blocks.map((b) => ({
            employee: b.employee._id,
            services: b.services.map((s) => s._id),
            startDate: (() => {
              const d = b.startDate;
              const pad = (n: number) => String(n).padStart(2, "0");
              return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
            })(),
            endDate: (() => {
              const d = b.endDate;
              const pad = (n: number) => String(n).padStart(2, "0");
              return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
            })(),
            customDurations: b.customDurations,
          })),
          customFieldValues: newAppointment.customFieldValues,
          ...(options?.skipConcurrencyCheck && { skipConcurrencyCheck: true }),
        });
        showNotification({
          title: "Éxito",
          message: `Citas creadas para ${blocks.length} profesionales`,
          color: "green",
          autoClose: 3000,
          position: "top-right",
        });
        closeModal();
        fetchAppointmentsForMonth(currentDate);
        setCreatingAppointment(false);
      } catch (error: any) {
        setCreatingAppointment(false);
        const conflictData = error?.response?.data?.data;
        if (conflictData?.code === "CONCURRENCY_LIMIT_REACHED") {
          openConfirmModal({
            title: "Conflicto de horario",
            children: (
              <Stack gap="xs">
                <Text size="sm">{error.response.data.message}</Text>
                <Text size="sm" c="dimmed">
                  ¿Deseas crear las citas de todas formas? Alguno de los profesionales quedará con dos citas al mismo tiempo.
                </Text>
              </Stack>
            ),
            labels: { confirm: "Crear de todas formas", cancel: "Cancelar" },
            confirmProps: { color: "orange" },
            onConfirm: () => handleMultiSave(blocks, { skipConcurrencyCheck: true }),
          });
          return;
        }
        showNotification({
          title: "Error",
          message: error?.response?.data?.message || (error as Error).message,
          color: "red",
          autoClose: 3000,
          position: "top-right",
        });
      }
    },
    [organizationId, newAppointment, currentDate, fetchAppointmentsForMonth, closeModal],
  );

  /**
   * ACTUALIZAR ORDEN DE EMPLEADOS
   */
  const handleSaveReorderedEmployees = useCallback(
    async (updatedEmployees: Employee[]) => {
      try {
        const updates = updatedEmployees.map((employee, index) => ({
          ...employee,
          order: index + 1,
        }));

        await Promise.all(
          updates.map((employee) => updateEmployee(employee._id, employee)),
        );

        setEmployees(updates);
        showNotification({
          title: "Éxito",
          message: "Profesionales reordenados correctamente.",
          color: "green",
          autoClose: 3000,
          position: "top-right",
        });
      } catch (error) {
        console.error(error);
        showNotification({
          title: "Error",
          message: "No se pudo guardar el nuevo orden de los profesionales.",
          color: "red",
          autoClose: 3000,
          position: "top-right",
        });
      }
    },
    [],
  );

  // Loader inicial
  if (loadingAgenda) {
    return <CustomLoader overlay />;
  }

  return (
    <Box
      pos="relative"
      style={{
        // Alto del área del shell: header (60px) y, en móvil, la barra inferior (60px)
        height: "calc(100dvh - var(--app-shell-header-offset, 0px) - var(--app-shell-footer-offset, 0px))",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        padding: isMobile ? "4px 4px 0" : "8px 8px 0",
        gap: 8,
      }}
    >
      {sendingReminders && (
        <CustomLoader loadingText="Enviando recordatorios.." overlay />
      )}

      {/* Título accesible; las acciones van en la barra del calendario para ahorrar alto */}
      <VisuallyHidden component="h1">Agenda</VisuallyHidden>

      {/* Primeros pasos en móvil: arriba de la agenda, solo los pendientes */}
      {gsExpanded && isMobile && (
        <GettingStarted
          steps={gsSteps}
          prefs={gsPrefs}
          isMobile
          seeded={!!organization?.onboardingMilestones?.seededDemoAt}
          onCreateAppointment={() => openModal(new Date(), new Date())}
        />
      )}

      {/* Reporte de impacto + encuesta (modal una sola vez, auto-gateado en backend) */}
      <ImpactSurveyModal organizationId={organization?._id} />

      {/* Promo "Asegura tu 2027" (solo dueño, auto-gateado en backend; pausa de 3 días) */}
      <RenewalPromoModal organizationId={organization?._id} />

      {/* Móvil: «Nueva cita» flotante sobre la barra inferior (ag-fab) */}
      {isMobile && hasPermission("appointments:create") && (
        <Button
          size="lg"
          radius="xl"
          leftSection={<IconPlus size={18} />}
          onClick={() => openModal(new Date(), new Date())}
          style={{
            position: "fixed",
            right: 16,
            bottom: "calc(var(--app-shell-footer-offset, 0px) + 16px)",
            zIndex: 150,
            boxShadow: "var(--shadow-lg)",
          }}
        >
          Nueva cita
        </Button>
      )}

      {/* Calendario principal — ocupa todo el alto restante; en escritorio, con
          «Primeros pasos» a la derecha (340 px) */}
      <Box style={{ flex: 1, overflow: "hidden", minHeight: 0, marginBottom: 8, display: "flex", gap: 12 }}>
        <Box style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
        <CustomCalendar
          employees={employees}
          services={allServices}
          availabilityRefreshKey={availabilityRefreshKey}
          appointments={appointments}
          currentDate={currentDate}
          setCurrentDate={setCurrentDate}
          setAppointments={setAppointments}
          onOpenModal={openModal}
          onEditAppointment={handleEditAppointment}
          onCancelAppointment={handleCancelAppointment}
          onConfirmAppointment={handleConfirmAppointment}
          onMarkAttendance={handleMarkAttendance}
          onDeleteAppointment={handleDeleteAppointment}
          fetchAppointmentsForMonth={fetchAppointmentsForMonth}
          loadingMonth={loadingMonth}
          fetchAppointmentsForDay={fetchAppointmentsForDay}
          timezone={organizationTimezone}
          toolbarActions={
            <Group gap={isMobile ? 6 : 8} align="center" style={{ flexShrink: 0 }}>
              <WhatsAppStatusPill
                code={code}
                reason={reason}
                onRecheck={recheck}
                onConfigure={() => navigate("/gestionar-whatsapp")}
                blocked={organization?.planLimits?.whatsappIntegration === false}
                compact={isMobile}
              />
    
              {(hasPermission("appointments:create") || hasPermission("appointments:manage_own_blocks")) && employees.length > 0 && (
                isMobile ? (
                  <Tooltip label="Bloquear horario" withArrow>
                    <ActionIcon
                      variant="light"
                      color="gray"
                      size="md"
                      onClick={() => setBlockModalOpened(true)}
                      aria-label="Bloquear horario"
                    >
                      <IconCalendarOff size={18} />
                    </ActionIcon>
                  </Tooltip>
                ) : (
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<IconCalendarOff size={16} />}
                    onClick={() => setBlockModalOpened(true)}
                  >
                    Bloquear
                  </Button>
                )
              )}
    
              {role === "admin" && employees.length > 0 && (
                <Menu position="bottom-end" withArrow shadow="md">
                  <Menu.Target>
                    <Tooltip label="Permisos de profesionales" withArrow>
                      <ActionIcon variant="subtle" size="md">
                        <IconShieldCog size={18} />
                      </ActionIcon>
                    </Tooltip>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Label>Selecciona un profesional</Menu.Label>
                    {employees.map((emp) => (
                      <Menu.Item
                        key={emp._id}
                        leftSection={
                          <Avatar
                            src={emp.profileImage || undefined}
                            size="xs"
                            radius="xl"
                          >
                            {emp.names?.[0]}
                          </Avatar>
                        }
                        onClick={() => setPermissionsEmployee(emp)}
                      >
                        <Text size="sm">{emp.names}</Text>
                        <Text size="xs" c="dimmed">{emp.position}</Text>
                      </Menu.Item>
                    ))}
                  </Menu.Dropdown>
                </Menu>
              )}
    
              <SchedulerQuickActionsMenu
                onOpenSearch={() => setShowSearchModal(true)}
                onReloadMonth={() => fetchAppointmentsForMonth(currentDate)}
                onAddAppointment={() => openModal(new Date(), new Date())}
                onReorderEmployees={() => setReorderModalOpened(true)}
                onOpenAvailability={() => setAvailabilityModalOpened(true)}
                onSendReminders={handleSendDailyReminders}
                isWhatsappReady={isWhatsAppReady}
                sendingReminders={sendingReminders}
                reasonForDisabled={reason}
                canSearchAppointments={hasPermission("appointments:search_schedule")}
                canCreate={hasPermission("appointments:create")}
                canSendReminders={hasPermission("appointments:send_reminders")}
                canReorderEmployees={hasPermission("appointments:reorderemployees")}
                canViewAvailability={hasPermission("appointments:search_schedule")}
                reminderDate={reminderDate}
                onChangeReminderDate={setReminderDate}
              />
    
              {showGettingStarted && gsPrefs.collapsed && (
                <GettingStartedToggle steps={gsSteps} onOpen={() => gsPrefs.setCollapsed(false)} />
              )}
    
              {/* Único botón principal de la página (en móvil va flotante, abajo) */}
              {!isMobile && hasPermission("appointments:create") && (
                <Button size="sm" leftSection={<IconPlus size={16} />} onClick={() => openModal(new Date(), new Date())}>
                  Nueva cita
                </Button>
              )}
            </Group>
          }
          onExceptionDeleted={(employeeId, updatedExceptions) => {
            setEmployees((prev) =>
              prev.map((e) =>
                e._id === employeeId ? { ...e, scheduleExceptions: updatedExceptions } : e
              )
            );
            setAvailabilityRefreshKey((k) => k + 1);
          }}
        />
        </Box>
        {gsExpanded && !isMobile && (
          <GettingStarted
            steps={gsSteps}
            prefs={gsPrefs}
            isMobile={false}
            seeded={!!organization?.onboardingMilestones?.seededDemoAt}
            onCreateAppointment={() => openModal(new Date(), new Date())}
          />
        )}
      </Box>

      {/* 🚀 Modales con Suspense para lazy loading */}
      <Suspense fallback={<CustomLoader overlay />}>
        {modalOpenedAppointment && (
          <AppointmentModal
            opened={modalOpenedAppointment}
            onClose={closeModal}
            appointment={selectedAppointment}
            move={pendingMove}
            newAppointment={newAppointment}
            setNewAppointment={setNewAppointment}
            services={filteredServices}
            employees={employees}
            onEmployeeChange={handleEmployeeChange}
            onClientChange={handleClientChange}
            onSave={addOrUpdateAppointment}
            onSaveMulti={handleMultiSave}
            creatingAppointment={creatingAppointment}
            fetchAppointmentsForMonth={fetchAppointmentsForMonth}
            appoinments={appointments}
            setAppointments={setAppointments}
            initialTab={editModalInitialTab}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {showSearchModal && (
          <SearchAppointmentsModal
            opened={showSearchModal}
            onClose={() => setShowSearchModal(false)}
            appointments={appointments}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {availabilityModalOpened && (
          <AvailabilityModal
            opened={availabilityModalOpened}
            onClose={() => setAvailabilityModalOpened(false)}
            employees={employees}
            organizationId={organizationId}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {reorderModalOpened && (
          <ReorderEmployeesModal
            opened={reorderModalOpened}
            onClose={() => setReorderModalOpened(false)}
            employees={employees}
            onSave={handleSaveReorderedEmployees}
            onFetchEmployees={fetchEmployees}
          />
        )}
        {blockModalOpened && (
          <AgendaBlockModal
            opened={blockModalOpened}
            onClose={() => setBlockModalOpened(false)}
            employees={employees}
            restrictedToEmployeeId={
              !hasPermission("appointments:create") && hasPermission("appointments:manage_own_blocks")
                ? userId
                : undefined
            }
            onSaved={(updatesByEmployee) => {
              setEmployees((prev) =>
                prev.map((e) =>
                  updatesByEmployee[e._id]
                    ? { ...e, scheduleExceptions: updatesByEmployee[e._id] }
                    : e
                )
              );
              setAvailabilityRefreshKey((k) => k + 1);
            }}
          />
        )}
      </Suspense>

      <QuickPermissionsModal
        employee={permissionsEmployee}
        onClose={() => setPermissionsEmployee(null)}
        onSaved={(updated) => {
          setEmployees((prev) =>
            prev.map((e) => (e._id === updated._id ? updated : e))
          );
          setPermissionsEmployee(null);
        }}
      />
    </Box>
  );
};

export default ScheduleView;
