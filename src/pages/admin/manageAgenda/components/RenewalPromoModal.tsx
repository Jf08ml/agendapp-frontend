// pages/admin/manageAgenda/components/RenewalPromoModal.tsx
//
// Pop-up "Asegura tu 2027" en la agenda del dueño. Quién lo ve lo decide el backend
// (constants/renewalPromo.js); aquí solo se guarda la pausa de "Recordarme después"
// (3 días, 1 al final) en el navegador. Quien lo cierre puede pagar desde «Mi plan».

import { useEffect, useState } from "react";
import RenewalPromoDialog from "../../../../components/RenewalPromoDialog";
import { getMyRenewalPromo, type RenewalPromo } from "../../../../services/membershipService";

interface Props {
  organizationId?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const snoozeKey = (promoId: string, organizationId: string) =>
  `renewal_promo_snooze:${promoId}:${organizationId}`;

function isSnoozed(key: string): boolean {
  try {
    const until = Number(localStorage.getItem(key));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

function snooze(key: string, days: number) {
  try {
    localStorage.setItem(key, String(Date.now() + days * DAY_MS));
  } catch {
    /* almacenamiento no disponible: el pop-up volverá a salir */
  }
}

export default function RenewalPromoModal({ organizationId }: Props) {
  const [promo, setPromo] = useState<RenewalPromo | null>(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!organizationId) return;
    let active = true;
    (async () => {
      try {
        const res = await getMyRenewalPromo();
        if (!active || !res || isSnoozed(snoozeKey(res.id, organizationId))) return;
        setPromo(res);
        setOpened(true);
      } catch {
        // silencioso: no debe interrumpir la agenda
      }
    })();
    return () => {
      active = false;
    };
  }, [organizationId]);

  if (!promo || !organizationId) return null;

  return (
    <RenewalPromoDialog
      promo={promo}
      opened={opened}
      onClose={() => {
        snooze(snoozeKey(promo.id, organizationId), promo.snoozeDays);
        setOpened(false);
      }}
      dismissLabel="Recordarme después"
      doneLabel="Volver a mi agenda"
    />
  );
}
