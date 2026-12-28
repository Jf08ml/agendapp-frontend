// Interruptor «Recordarme las próximas citas» de la campana (solo administrador).
// Lo envía el cron del backend (adminReminderService) a los dispositivos con avisos activos.
import { useState } from "react";
import { Select, Switch } from "@mantine/core";
import { showNotification } from "@mantine/notifications";
import { useAppDispatch, useAppSelector } from "../app/store";
import { fetchOrganizationConfig } from "../features/organization/sliceOrganization";
import { updateOrganization, type AdminReminderPreferences } from "../services/organizationService";

const HOURS_OPTIONS = [
  { value: "1", label: "1 hora antes" },
  { value: "2", label: "2 horas antes" },
  { value: "24", label: "24 horas antes" },
];

export default function AdminReminderPreference() {
  const dispatch = useAppDispatch();
  const organization = useAppSelector((state) => state.organization.organization);
  // Valor elegido mientras se guarda; después manda el del negocio.
  const [pending, setPending] = useState<AdminReminderPreferences | null>(null);

  if (!organization?._id) return null;

  const saved = organization.adminReminderPreferences;
  const current = pending ?? { enabled: saved?.enabled ?? false, hoursBefore: saved?.hoursBefore ?? 1 };

  const save = async (patch: Partial<AdminReminderPreferences>) => {
    const next = { ...current, ...patch };
    setPending(next);
    try {
      await updateOrganization(organization._id as string, { adminReminderPreferences: next });
      await dispatch(fetchOrganizationConfig());
    } catch (error) {
      console.error("Error al guardar el recordatorio de citas:", error);
      showNotification({ message: "No pudimos guardar tu recordatorio de citas. Inténtalo de nuevo.", color: "red" });
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="ag-stack" style={{ gap: 8 }}>
      <div className="ag-row" style={{ gap: 12, alignItems: "center" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: "block", fontSize: 14 }}>Recordarme las próximas citas</b>
          <span className="ag-subtle">Las de todo el equipo. Llega aquí y a los dispositivos con avisos activados.</span>
        </div>
        <Switch
          aria-label="Recordarme las próximas citas"
          checked={current.enabled}
          onChange={(e) => void save({ enabled: e.currentTarget.checked })}
          disabled={pending !== null}
        />
      </div>
      {current.enabled && (
        <Select
          size="xs"
          w={160}
          aria-label="Anticipación del recordatorio"
          data={HOURS_OPTIONS}
          value={String(current.hoursBefore)}
          onChange={(v) => v && void save({ hoursBefore: Number(v) as AdminReminderPreferences["hoursBefore"] })}
          allowDeselect={false}
          disabled={pending !== null}
          // Dentro del panel: en un portal, elegir una opción contaría como clic afuera y lo cerraría.
          comboboxProps={{ withinPortal: false, position: "top-start" }}
        />
      )}
    </div>
  );
}
