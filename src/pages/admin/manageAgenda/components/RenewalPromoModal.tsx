// pages/admin/manageAgenda/components/RenewalPromoModal.tsx
//
// Pop-up "Asegura tu 2027": ofrece al dueño el plan anual (2 meses gratis) o el
// semestral. Quién lo ve lo decide el backend (constants/renewalPromo.js); aquí
// solo se guarda la pausa de "Recordarme después" (3 días, 1 al final) en el
// navegador. El pago sigue siendo manual: los botones abren WhatsApp con AgenditApp.

import { useEffect, useState } from "react";
import { Modal, Stack, Group, Text, Title, Paper, Button, Badge, ThemeIcon, SimpleGrid } from "@mantine/core";
import { IconBrandWhatsapp, IconCalendarStar, IconGift } from "@tabler/icons-react";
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

const usd = (n: number) => `$${n.toLocaleString("es-CO")} USD`;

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

  const key = snoozeKey(promo.id, organizationId);

  const close = () => {
    snooze(key, promo.snoozeDays);
    setOpened(false);
  };

  const deadline = new Date(new Date(promo.endsAt).getTime() - 1).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    timeZone: "America/Bogota",
  });

  const want = (option: "anual" | "semestral") => {
    const price = option === "anual" ? promo.annual : promo.semiannual;
    const text =
      `Hola, soy de ${promo.businessName}. Quiero la promo para asegurar mi 2027 con el ` +
      `Plan ${promo.planName} ${option} (${usd(price)}). ¿Me pasas los datos para pagar?`;
    window.open(`https://wa.me/${promo.whatsappPhone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    close();
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      size="md"
      radius="md"
      centered
      closeOnClickOutside={false}
      title={
        <Group gap="xs">
          <ThemeIcon variant="light" color="grape" radius="xl">
            <IconCalendarStar size={18} />
          </ThemeIcon>
          <Title order={4}>Asegura tu 2027 pagando menos</Title>
        </Group>
      }
    >
      <Stack gap="md">
        <Text size="sm">
          Promo solo para clientes actuales del <strong>Plan {promo.planName}</strong>. Tu plan sigue igual, con el
          precio congelado, y empieza a contar cuando vence tu periodo actual: no pierdes ningún día.
        </Text>

        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <Paper withBorder p="md" radius="md" style={{ borderColor: "var(--mantine-color-grape-5)", borderWidth: 2 }}>
            <Group justify="space-between" mb={4}>
              <Text fw={600}>Anual</Text>
              <Badge color="grape" variant="light">2 meses gratis</Badge>
            </Group>
            <Text fw={800} size="xl">{usd(promo.annual)}</Text>
            <Text size="xs" c="dimmed" td="line-through">{usd(promo.monthly * 12)}</Text>
            <Text size="xs" c="teal.7" fw={600}>Ahorras {usd(promo.annualSavings)}</Text>
            <Button mt="sm" fullWidth color="grape" leftSection={<IconBrandWhatsapp size={16} />} onClick={() => want("anual")}>
              Quiero el anual
            </Button>
          </Paper>

          <Paper withBorder p="md" radius="md">
            <Group justify="space-between" mb={4}>
              <Text fw={600}>Semestral</Text>
            </Group>
            <Text fw={800} size="xl">{usd(promo.semiannual)}</Text>
            <Text size="xs" c="dimmed" td="line-through">{usd(promo.monthly * 6)}</Text>
            <Text size="xs" c="teal.7" fw={600}>Ahorras {usd(promo.semiannualSavings)}</Text>
            <Button mt="sm" fullWidth variant="light" color="grape" leftSection={<IconBrandWhatsapp size={16} />} onClick={() => want("semestral")}>
              Quiero el semestral
            </Button>
          </Paper>
        </SimpleGrid>

        <Group gap="xs" wrap="nowrap">
          <ThemeIcon variant="light" color="yellow" radius="xl" size="sm">
            <IconGift size={14} />
          </ThemeIcon>
          <Text size="sm">Los primeros en pagar el <strong>anual</strong> reciben un <strong>bono sorpresa</strong>.</Text>
        </Group>

        <Group justify="space-between" align="center">
          <Text size="xs" c="dimmed">
            Válido hasta el {deadline} · {promo.daysLeft === 1 ? "último día" : `quedan ${promo.daysLeft} días`}
          </Text>
          <Button variant="subtle" color="gray" size="xs" onClick={close}>
            Recordarme después
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
