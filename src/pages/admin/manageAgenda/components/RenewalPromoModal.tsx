// pages/admin/manageAgenda/components/RenewalPromoModal.tsx
//
// Pop-up "Asegura tu 2027": ofrece al dueño el plan anual (2 meses gratis) o el
// semestral. Quién lo ve lo decide el backend (constants/renewalPromo.js); aquí
// solo se guarda la pausa de "Recordarme después" (3 días, 1 al final) en el
// navegador. Se paga aquí mismo con PayPal (suma los meses al vencimiento actual y
// cancela la suscripción anterior) o por WhatsApp, para quien paga por transferencia.

import { useEffect, useRef, useState } from "react";
import { Modal, Stack, Group, Text, Title, Paper, Button, Badge, ThemeIcon, SimpleGrid, Alert, Loader, Center } from "@mantine/core";
import { IconArrowLeft, IconBrandWhatsapp, IconCalendarStar, IconCheck, IconClock, IconGift, IconInfoCircle } from "@tabler/icons-react";
import { PayPalScriptProvider, PayPalButtons, FUNDING } from "@paypal/react-paypal-js";
import {
  captureRenewalPromoOrder,
  createRenewalPromoOrder,
  getMyRenewalPromo,
  type RenewalPromo,
  type RenewalPromoOption,
  type RenewalPromoPayment,
} from "../../../../services/membershipService";
import { useAppDispatch } from "../../../../app/store";
import { fetchOrganizationConfig } from "../../../../features/organization/sliceOrganization";

const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID as string | undefined;
const OPTION_LABEL: Record<RenewalPromoOption, string> = { annual: "anual", semiannual: "semestral" };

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

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });

const usd = (n: number) => `$${n.toLocaleString("es-CO")} USD`;

export default function RenewalPromoModal({ organizationId }: Props) {
  const [promo, setPromo] = useState<RenewalPromo | null>(null);
  const [opened, setOpened] = useState(false);
  const [option, setOption] = useState<RenewalPromoOption | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RenewalPromoPayment | null>(null);
  // El SDK de PayPal reemplaza nuestros errores por el suyo: se guarda el del servidor
  const serverErrorRef = useRef<string | null>(null);
  const dispatch = useAppDispatch();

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
    if (processing) return; // el cobro está en curso
    snooze(key, promo.snoozeDays);
    setOpened(false);
  };

  const choose = (next: RenewalPromoOption | null) => {
    setError(null);
    setOption(next);
  };

  const createOrder = async () => {
    setError(null);
    serverErrorRef.current = null;
    try {
      return await createRenewalPromoOrder(option!);
    } catch (err) {
      serverErrorRef.current = err instanceof Error ? err.message : null;
      throw err;
    }
  };

  const capture = async (orderId: string) => {
    setProcessing(true);
    setError(null);
    try {
      setResult(await captureRenewalPromoOrder(orderId));
      dispatch(fetchOrganizationConfig());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos completar el pago.");
    } finally {
      setProcessing(false);
    }
  };

  const deadline = new Date(new Date(promo.endsAt).getTime() - 1).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    timeZone: "America/Bogota",
  });

  const priceOf = (o: RenewalPromoOption) => (o === "annual" ? promo.annual : promo.semiannual);

  const writeWhatsapp = (o: RenewalPromoOption) => {
    const text =
      `Hola, soy de ${promo.businessName}. Quiero la promo para asegurar mi 2027 con el ` +
      `Plan ${promo.planName} ${OPTION_LABEL[o]} (${usd(priceOf(o))}). ¿Me pasas los datos para pagar?`;
    window.open(`https://wa.me/${promo.whatsappPhone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    close();
  };

  // Sin PayPal configurado los botones van directo a WhatsApp, como antes
  const want = (o: RenewalPromoOption) => (PAYPAL_CLIENT_ID ? choose(o) : writeWhatsapp(o));

  return (
    <Modal
      opened={opened}
      onClose={close}
      size="md"
      radius="md"
      centered
      closeOnClickOutside={false}
      closeOnEscape={!processing}
      withCloseButton={!processing}
      title={
        <Group gap="xs">
          <ThemeIcon variant="light" color="grape" radius="xl">
            <IconCalendarStar size={18} />
          </ThemeIcon>
          <Title order={4}>Asegura tu 2027 pagando menos</Title>
        </Group>
      }
    >
      {result ? (
        <Stack align="center" gap="sm" py="md">
          <ThemeIcon size={56} radius="xl" variant="light" color={result.pending ? "yellow" : "teal"}>
            {result.pending ? <IconClock size={28} /> : <IconCheck size={28} />}
          </ThemeIcon>
          <Title order={4} ta="center">
            {result.pending ? "Estamos confirmando tu pago" : "¡Listo, aseguraste tu 2027!"}
          </Title>
          <Text size="sm" ta="center">
            {result.pending || !result.currentPeriodEnd
              ? "Tu plan se extenderá solo en cuanto PayPal confirme el pago. No vuelvas a pagar."
              : `Tu Plan ${promo.planName} queda pagado hasta el ${longDate(result.currentPeriodEnd)}.`}
          </Text>
          {!result.pending && result.subscriptionStatus === "cancelled" && (
            <Text size="sm" c="dimmed" ta="center">
              Cancelamos tu renovación automática anterior en PayPal: no te volverá a cobrar.
            </Text>
          )}
          {!result.pending && result.subscriptionStatus === "pending" && (
            <Text size="sm" c="dimmed" ta="center">
              Estamos cancelando tu renovación automática anterior en PayPal. Puede tardar un poco; no tienes que hacer nada.
            </Text>
          )}
          <Button fullWidth onClick={close}>Volver a mi agenda</Button>
        </Stack>
      ) : option ? (
        <Stack gap="md">
          <Button
            variant="subtle" color="gray" size="compact-sm" leftSection={<IconArrowLeft size={14} />}
            onClick={() => choose(null)} disabled={processing} style={{ alignSelf: "flex-start" }}
          >
            Cambiar opción
          </Button>
          <Paper radius="md" p="md" bg="var(--mantine-color-default-hover)">
            <Group justify="space-between" wrap="nowrap">
              <Text fw={600}>Plan {promo.planName} {OPTION_LABEL[option]}</Text>
              <Text fw={800} size="xl" style={{ whiteSpace: "nowrap" }}>{usd(priceOf(option))}</Text>
            </Group>
            <Text size="sm" c="dimmed">
              Quedas pagado hasta el {longDate(option === "annual" ? promo.annualUntil : promo.semiannualUntil)}. Pago único, no se renueva solo.
            </Text>
          </Paper>
          {promo.hasPaypalSubscription && (
            <Alert variant="light" color="blue" icon={<IconInfoCircle size={16} />}>
              Al pagar, cancelamos tu renovación automática actual en PayPal para que no te cobre dos veces.
            </Alert>
          )}
          {error && (
            <Alert variant="light" color="red" icon={<IconInfoCircle size={16} />}>{error}</Alert>
          )}
          {processing ? (
            <Center py="lg">
              <Stack align="center" gap="xs">
                <Loader size="sm" />
                <Text size="sm" c="dimmed">Procesando tu pago, no cierres esta ventana…</Text>
              </Stack>
            </Center>
          ) : (
            <PayPalScriptProvider options={{ clientId: PAYPAL_CLIENT_ID!, intent: "capture", currency: promo.currency }}>
              <PayPalButtons
                fundingSource={FUNDING.PAYPAL}
                style={{ layout: "vertical", label: "pay", shape: "rect" }}
                forceReRender={[option]}
                createOrder={createOrder}
                onApprove={(data) => capture(data.orderID)}
                onCancel={() => setError(null)}
                onError={() => setError(serverErrorRef.current ?? "Ocurrió un error con PayPal. Intenta de nuevo.")}
              />
            </PayPalScriptProvider>
          )}
          <Button
            variant="light" color="green" leftSection={<IconBrandWhatsapp size={16} />}
            onClick={() => writeWhatsapp(option)} disabled={processing}
          >
            Pagar por transferencia (WhatsApp)
          </Button>
        </Stack>
      ) : (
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
            <Button mt="sm" fullWidth color="grape" onClick={() => want("annual")}>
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
            <Button mt="sm" fullWidth variant="light" color="grape" onClick={() => want("semiannual")}>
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
      )}
    </Modal>
  );
}
