// components/PlanCheckout.tsx
// Contenido de pago de un plan (org → AgenditApp): elección de modalidad + tarjeta (Paddle) y PayPal
// + contacto de soporte. Compartido por ActivatePlanModal y PaymentMethodsModal.
import { useEffect, useRef, useState } from "react";
import {
  Stack,
  Text,
  Group,
  Alert,
  Paper,
  SimpleGrid,
  UnstyledButton,
  ThemeIcon,
  Loader,
  Center,
  Anchor,
  Button,
  Badge,
} from "@mantine/core";
import {
  IconCalendarRepeat,
  IconCalendarOff,
  IconInfoCircle,
  IconLock,
  IconCircleCheckFilled,
  IconCreditCard,
  IconBrandPaypal,
} from "@tabler/icons-react";
import { BsWhatsapp } from "react-icons/bs";
import { PayPalScriptProvider, PayPalButtons, FUNDING } from "@paypal/react-paypal-js";
import { apiGeneral } from "../services/axiosConfig";
import { billingShort } from "../utils/billingCycle";
import { useSelector } from "react-redux";
import { RootState, useAppDispatch } from "../app/store";
import { useNavigate } from "react-router-dom";
import { createPaddleCheckout, PADDLE_ENABLED } from "../services/paddleService";
import {
  availableMethods,
  isStandaloneApp,
  paymentLanded,
  resolveMethod,
  type MembershipSnapshot,
  type PayMethod,
  type PayMode,
} from "../utils/paddleCheckout";
import { getCurrentMembership } from "../services/membershipService";
import { fetchOrganizationConfig } from "../features/organization/sliceOrganization";

// WhatsApp de soporte para enviar comprobantes o resolver dudas de pago
const SUPPORT_WHATSAPP = "573506674686";
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID as string;
// App instalada esperando el webhook del pago hecho en otra ventana
const WAIT_POLL_MS = 4000;
const WAIT_MAX_MS = 15 * 60 * 1000;

interface PlanCheckoutProps {
  planId: string | undefined;
  paypalPlanId: string | null | undefined;
  /** Paddle: precio recurrente y de pago único (sin ellos solo se ofrece PayPal) */
  paddlePriceId?: string | null;
  paddleOncePriceId?: string | null;
  planName: string;
  price: number;
  currency: string;
  billingCycle: string;
  /** Acción para el mensaje a soporte, p. ej. "activar mi plan Pro" */
  supportAction: string;
}

export function PlanCheckout({
  planId,
  paypalPlanId,
  paddlePriceId,
  paddleOncePriceId,
  planName,
  price,
  currency,
  billingCycle,
  supportAction,
}: PlanCheckoutProps) {
  const isLifetime = billingCycle === "lifetime";
  const [payMode, setPayMode] = useState<PayMode>(isLifetime ? "once" : "subscription");
  const [paypalError, setPaypalError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const organizationId = useSelector((state: RootState) => state.auth.organizationId);
  const organization = useSelector((state: RootState) => state.organization.organization);
  const navigate = useNavigate();

  const cur = currency.toUpperCase();
  const period = billingShort(billingCycle);
  const paddlePrices = { paddlePriceId, paddleOncePriceId };
  const methods = availableMethods(payMode, { paddleEnabled: PADDLE_ENABLED, prices: paddlePrices, paypalPlanId });
  const [chosenMethod, setChosenMethod] = useState<PayMethod | null>(null);
  // Si la modalidad cambia y el método elegido no existe para ella, se pasa al disponible
  const method = resolveMethod(chosenMethod, methods);
  const canPayOnline =
    !!planId && (!!paypalPlanId || (PADDLE_ENABLED && (!!paddlePriceId || !!paddleOncePriceId)));
  const [redirecting, setRedirecting] = useState(false);
  const dispatch = useAppDispatch();

  // App instalada: el pago se abre en una ventana aparte y la app espera el webhook
  const [appCheckoutUrl, setAppCheckoutUrl] = useState<string | null>(null);
  const [waitingPayment, setWaitingPayment] = useState(false);
  const [waitTimedOut, setWaitTimedOut] = useState(false);
  const baselineRef = useRef<MembershipSnapshot | null>(null);

  const handlePaddle = async () => {
    if (!planId) return;
    setRedirecting(true);
    setPaypalError(null);
    try {
      if (isStandaloneApp()) {
        // Estado antes de pagar, para reconocer el pago nuevo (también al renovar un plan activo)
        baselineRef.current = organizationId ? await getCurrentMembership(organizationId).catch(() => null) : null;
        // iPhone solo abre ventanas desde un toque directo: primero se prepara el
        // pago y el usuario la abre con el enlace «Abrir ventana de pago».
        setAppCheckoutUrl(await createPaddleCheckout(planId, payMode));
        setRedirecting(false);
        return;
      }
      window.location.assign(await createPaddleCheckout(planId, payMode));
    } catch (err) {
      setPaypalError(err instanceof Error ? err.message : "No se pudo iniciar el pago. Intenta de nuevo.");
      setRedirecting(false);
    }
  };

  const checkPaymentRef = useRef<() => Promise<void>>(async () => {});
  checkPaymentRef.current = async () => {
    if (!organizationId) return;
    const now = await getCurrentMembership(organizationId).catch(() => null);
    if (paymentLanded(baselineRef.current, now)) {
      setWaitingPayment(false);
      dispatch(fetchOrganizationConfig());
      navigate("/payment-success");
    }
  };

  useEffect(() => {
    if (!waitingPayment || waitTimedOut) return;
    const check = () => { void checkPaymentRef.current(); };
    const interval = setInterval(check, WAIT_POLL_MS);
    const timeout = setTimeout(() => { clearInterval(interval); setWaitTimedOut(true); }, WAIT_MAX_MS);
    // Al volver a la app desde la ventana de pago se verifica de una vez
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, [waitingPayment, waitTimedOut]);

  const startWaiting = () => {
    setWaitTimedOut(false);
    setWaitingPayment(true);
  };

  const sdkOptions =
    payMode === "subscription"
      ? { clientId: PAYPAL_CLIENT_ID, vault: true, intent: "subscription" }
      : { clientId: PAYPAL_CLIENT_ID, intent: "capture" };

  const handleSubscriptionApprove = async (data: { subscriptionID: string | null }) => {
    if (!data.subscriptionID || !planId || !organizationId) return;
    setProcessing(true);
    setPaypalError(null);
    try {
      await apiGeneral.post("/payments/paypal/subscription-created", {
        subscriptionId: data.subscriptionID,
        planId,
        organizationId,
      });
      navigate("/payment-success");
    } catch {
      // El pago ya salió en PayPal y el webhook activa el plan aunque este aviso
      // falle (la org viaja en custom_id). No invitar a pagar de nuevo.
      setPaypalError(
        "Recibimos tu pago en PayPal. Tu plan se activará en unos minutos; no vuelvas a pagar. Si no se activa, escríbenos."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleOrderApprove = async (data: { orderID: string }) => {
    if (!planId || !organizationId) return;
    setProcessing(true);
    setPaypalError(null);
    try {
      // El capture se hace en el backend para mayor fiabilidad
      await apiGeneral.post("/payments/paypal/order-captured", {
        orderId: data.orderID,
        planId,
        organizationId,
      });
      navigate("/payment-success");
    } catch (err) {
      console.error("[PayPal] Error en pago único:", err);
      setPaypalError("El pago falló o fue rechazado. Intenta de nuevo.");
    } finally {
      setProcessing(false);
    }
  };

  const supportHref = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
    `Hola! Quiero ${supportAction} (${planName}, $${price} ${cur}). Mi organización es: ${organization?.name || "No especificado"}.`
  )}`;

  const selectMode = (mode: PayMode) => {
    if (waitingPayment) return;
    setPayMode(mode);
    setPaypalError(null);
    setAppCheckoutUrl(null);
  };

  const selectMethod = (m: PayMethod) => {
    if (waitingPayment) return;
    setChosenMethod(m);
    setPaypalError(null);
  };

  // Numeración de pasos: sin elección de modalidad (vitalicio) empieza en el método
  const methodStep = isLifetime ? 1 : 2;

  return (
    <Stack gap="lg">
      {/* ─── Precio ───────────────────────────────────────────────────── */}
      <Paper radius="md" p="md" bg="var(--mantine-color-default-hover)">
        <Group justify="space-between" align="center" wrap="nowrap">
          <Text fw={600}>{planName}</Text>
          <Text fw={800} size="xl" style={{ whiteSpace: "nowrap" }}>
            ${price} <Text span size="sm" c="dimmed" fw={500}>{cur}{!isLifetime && ` / ${period}`}</Text>
          </Text>
        </Group>
      </Paper>

      {canPayOnline ? (
        <>
          {/* ─── 1. Modalidad ──────────────────────────────────────────── */}
          {!isLifetime && (
            <Stack gap="xs">
              <StepLabel n={1}>Elige la modalidad</StepLabel>
              <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
                <ModeCard
                  selected={payMode === "subscription"}
                  onClick={() => selectMode("subscription")}
                  icon={<IconCalendarRepeat size={18} />}
                  title="Renovación automática"
                  description={`Se cobra cada ${period}. Cancela cuando quieras.`}
                />
                <ModeCard
                  selected={payMode === "once"}
                  onClick={() => selectMode("once")}
                  icon={<IconCalendarOff size={18} />}
                  title={`Solo este ${period}`}
                  description="Pago único, no se renueva solo."
                />
              </SimpleGrid>
            </Stack>
          )}

          {/* ─── 2. Método de pago ─────────────────────────────────────── */}
          {methods.length > 0 ? (
            <Stack gap="xs">
              <StepLabel n={methodStep}>Elige cómo pagar</StepLabel>
              <Stack gap="sm" role="radiogroup" aria-label="Método de pago">
                {methods.includes("card") && (
                  <ModeCard
                    selected={method === "card"}
                    onClick={() => selectMethod("card")}
                    icon={<IconCreditCard size={18} />}
                    title="Tarjeta de crédito o débito"
                    description="Visa, Mastercard, American Express y más. No necesitas cuenta."
                    badge={methods.length > 1 ? "Recomendado" : undefined}
                  />
                )}
                {methods.includes("paypal") && (
                  <ModeCard
                    selected={method === "paypal"}
                    onClick={() => selectMethod("paypal")}
                    icon={<IconBrandPaypal size={18} />}
                    title="PayPal"
                    description="Paga con tu cuenta de PayPal."
                  />
                )}
              </Stack>
            </Stack>
          ) : (
            <Alert color="yellow" variant="light" icon={<IconInfoCircle size={16} />}>
              Esta modalidad aún no tiene pago en línea. Prueba la otra o escríbenos.
            </Alert>
          )}

          {/* ─── 3. Pagar con el método elegido ────────────────────────── */}
          {method && (
            <Paper withBorder radius="md" p="md">
              <Stack gap="sm">
                {paypalError && (
                  <Alert color="red" variant="light" icon={<IconInfoCircle size={16} />}>
                    {paypalError}
                  </Alert>
                )}

                {processing ? (
                  <Center py="lg">
                    <Stack align="center" gap="xs">
                      <Loader size="sm" />
                      <Text size="sm" c="dimmed">Procesando tu pago...</Text>
                    </Stack>
                  </Center>
                ) : method === "card" && waitingPayment ? (
                  <Stack align="center" gap="xs" py="sm">
                    {!waitTimedOut && <Loader size="sm" />}
                    <Text size="sm" fw={600} ta="center">
                      {waitTimedOut ? "Aún no vemos tu pago" : "Esperando tu pago…"}
                    </Text>
                    <Text size="xs" c="dimmed" ta="center">
                      {waitTimedOut
                        ? "Si ya pagaste, tu plan se activará en unos minutos; no vuelvas a pagar. Si no se activa, escríbenos."
                        : "Completa el pago en la ventana que se abrió y vuelve a esta app. Tu plan se activará solo en unos segundos."}
                    </Text>
                    <Button variant="light" fullWidth onClick={() => { void checkPaymentRef.current(); setWaitTimedOut(false); }}>
                      Ya pagué, verificar
                    </Button>
                    {appCheckoutUrl && (
                      <Anchor href={appCheckoutUrl} target="_blank" rel="noopener noreferrer" size="xs">
                        Volver a abrir la ventana de pago
                      </Anchor>
                    )}
                  </Stack>
                ) : method === "card" && appCheckoutUrl ? (
                  <>
                    <Button
                      component="a"
                      href={appCheckoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="md"
                      fullWidth
                      leftSection={<IconCreditCard size={18} />}
                      onClick={startWaiting}
                    >
                      Abrir ventana de pago seguro
                    </Button>
                    <Text size="xs" c="dimmed" ta="center">
                      Tu pago está listo. Se abrirá en una ventana aparte; cuando termines, vuelve a esta app.
                    </Text>
                  </>
                ) : method === "card" ? (
                  <>
                    <Button
                      size="md"
                      fullWidth
                      leftSection={<IconCreditCard size={18} />}
                      loading={redirecting}
                      onClick={handlePaddle}
                    >
                      {payMode === "subscription"
                        ? `Suscribirme por $${price} ${cur} / ${period}`
                        : `Pagar $${price} ${cur}`}
                    </Button>
                    <Text size="xs" c="dimmed" ta="center">
                      Se abrirá la ventana de pago seguro para ingresar los datos de tu tarjeta.
                    </Text>
                  </>
                ) : (
                  <PayPalScriptProvider key={payMode} options={sdkOptions}>
                    {payMode === "subscription" ? (
                      <PayPalButtons
                        fundingSource={FUNDING.PAYPAL}
                        style={{ layout: "vertical", label: "subscribe", shape: "rect" }}
                        createSubscription={(_data, actions) =>
                          // custom_id: el webhook identifica la org aunque falle el aviso de onApprove
                          actions.subscription.create({ plan_id: paypalPlanId!, custom_id: organizationId ?? undefined })
                        }
                        onApprove={(data) => handleSubscriptionApprove(data as { subscriptionID: string | null })}
                        onError={() => setPaypalError("Ocurrió un error con PayPal. Intenta de nuevo.")}
                        onCancel={() => setPaypalError(null)}
                      />
                    ) : (
                      <PayPalButtons
                        fundingSource={FUNDING.PAYPAL}
                        style={{ layout: "vertical", label: "pay", shape: "rect" }}
                        createOrder={(_data, actions) =>
                          actions.order.create({
                            intent: "CAPTURE",
                            purchase_units: [
                              {
                                amount: {
                                  currency_code: cur,
                                  value: price.toFixed(2),
                                },
                              },
                            ],
                          })
                        }
                        onApprove={(data) => handleOrderApprove(data)}
                        onError={(err) => { console.error("[PayPal] onError pago único:", err); setPaypalError("Ocurrió un error con PayPal. Intenta de nuevo."); }}
                        onCancel={() => setPaypalError(null)}
                      />
                    )}
                  </PayPalScriptProvider>
                )}

                <Group gap={6} justify="center">
                  <IconLock size={14} color="var(--mantine-color-dimmed)" />
                  <Text size="xs" c="dimmed">
                    {method === "card" ? "Pago seguro procesado por Paddle" : "Pago seguro procesado por PayPal"}
                  </Text>
                </Group>
              </Stack>
            </Paper>
          )}
        </>
      ) : (
        <Alert color="yellow" variant="light" icon={<IconInfoCircle size={16} />}>
          Este plan aún no tiene pago en línea. Escríbenos por WhatsApp y te ayudamos.
        </Alert>
      )}

      {/* ─── Soporte ──────────────────────────────────────────────────── */}
      <Group gap={6} justify="center" wrap="nowrap">
        <BsWhatsapp size={16} color="var(--mantine-color-green-6)" style={{ flexShrink: 0 }} />
        <Text size="sm" c="dimmed" ta="center">
          ¿Dudas o ya pagaste y no se activó?{" "}
          <Anchor href={supportHref} target="_blank" rel="noopener noreferrer" size="sm" fw={600}>
            Escríbenos
          </Anchor>
        </Text>
      </Group>
    </Stack>
  );
}

// ─── Título de paso numerado ────────────────────────────────────────────────
function StepLabel({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <Group gap={8} wrap="nowrap">
      <ThemeIcon size={22} radius="xl" variant="light">
        <Text size="xs" fw={700}>{n}</Text>
      </ThemeIcon>
      <Text size="sm" fw={600}>{children}</Text>
    </Group>
  );
}

// ─── Tarjeta seleccionable (modalidad y método de pago) ─────────────────────
function ModeCard({
  selected,
  onClick,
  icon,
  title,
  description,
  badge,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <UnstyledButton onClick={onClick} aria-pressed={selected}>
      <Paper
        withBorder
        radius="md"
        p="sm"
        h="100%"
        style={{
          borderColor: selected ? "var(--mantine-primary-color-filled)" : undefined,
          borderWidth: selected ? 2 : 1,
          backgroundColor: selected ? "var(--mantine-primary-color-light)" : undefined,
        }}
      >
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <ThemeIcon variant={selected ? "filled" : "light"} radius="md" size={32}>
            {icon}
          </ThemeIcon>
          <Stack gap={2} style={{ flex: 1 }}>
            <Group gap={6} wrap="wrap">
              <Text size="sm" fw={600}>{title}</Text>
              {badge && <Badge size="xs" variant="light" color="green">{badge}</Badge>}
            </Group>
            <Text size="xs" c="dimmed">{description}</Text>
          </Stack>
          {selected && <IconCircleCheckFilled size={18} color="var(--mantine-primary-color-filled)" />}
        </Group>
      </Paper>
    </UnstyledButton>
  );
}
