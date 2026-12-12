// utils/paddleCheckout.ts
// Lógica pura del checkout de Paddle (sin navegador): qué pagos con tarjeta
// ofrece un plan y a dónde puede volver la página /pagar.

export type PayMode = "subscription" | "once";

export interface PaddlePrices {
  paddlePriceId?: string | null;
  paddleOncePriceId?: string | null;
}

/** Precio de Paddle que corresponde a la modalidad elegida, o null si no hay. */
export function paddlePriceFor(mode: PayMode, prices: PaddlePrices): string | null {
  return (mode === "subscription" ? prices.paddlePriceId : prices.paddleOncePriceId) || null;
}

export type PayMethod = "card" | "paypal";

/**
 * Métodos de pago que se ofrecen para una modalidad, en orden de preferencia
 * (tarjeta con Paddle primero). PayPal exige el plan de PayPal configurado.
 */
export function availableMethods(
  mode: PayMode,
  { paddleEnabled, prices, paypalPlanId }: { paddleEnabled: boolean; prices: PaddlePrices; paypalPlanId?: string | null },
): PayMethod[] {
  const methods: PayMethod[] = [];
  if (paddleEnabled && paddlePriceFor(mode, prices)) methods.push("card");
  if (paypalPlanId) methods.push("paypal");
  return methods;
}

/** El método elegido si sigue disponible; si no, el primero disponible (o null). */
export function resolveMethod(selected: PayMethod | null, available: PayMethod[]): PayMethod | null {
  if (selected && available.includes(selected)) return selected;
  return available[0] ?? null;
}

/**
 * true si la app corre instalada (PWA en pantalla de inicio). Ahí el pago, que
 * vive en otro dominio (app.agenditapp.com/pagar), no puede reemplazar la
 * página: en iPhone se abriría en Safari, sin la sesión de la app, y la app no
 * se enteraría del pago. Se abre en una ventana aparte y la app espera.
 */
export function isStandaloneApp(
  win: { matchMedia?: (q: string) => { matches: boolean }; navigator?: { standalone?: boolean } } | undefined =
    typeof window !== "undefined" ? (window as never) : undefined,
): boolean {
  if (!win) return false;
  return !!win.matchMedia?.("(display-mode: standalone)").matches || win.navigator?.standalone === true;
}

export interface MembershipSnapshot {
  status?: string | null;
  lastPaymentDate?: string | null;
  currentPeriodEnd?: string | null;
}

/**
 * ¿Llegó el pago que se está esperando? Comparar solo `status === "active"` no
 * sirve al renovar un plan que sigue activo: hace falta un pago nuevo
 * (lastPaymentDate distinta) o un período que se extendió.
 */
export function paymentLanded(before: MembershipSnapshot | null, now: MembershipSnapshot | null): boolean {
  if (!now || now.status !== "active") return false;
  if (!before) return true;
  if (before.status !== "active") return true;
  if ((now.lastPaymentDate || null) !== (before.lastPaymentDate || null)) return true;
  const endBefore = before.currentPeriodEnd ? Date.parse(before.currentPeriodEnd) : NaN;
  const endNow = now.currentPeriodEnd ? Date.parse(now.currentPeriodEnd) : NaN;
  return Number.isFinite(endNow) && (!Number.isFinite(endBefore) || endNow > endBefore);
}

/**
 * Retorno de /pagar después de pagar: solo la página /payment-success de un
 * sitio https (el backend ya validó que fuera del negocio al crear la
 * transacción) o de localhost en desarrollo. Cualquier otra cosa → null, para
 * que /pagar?return=… no sirva como redirector abierto.
 */
export function safeReturnUrl(raw: string | null | undefined, allowLocalhost = false): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.pathname !== "/payment-success") return null;
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (isLocal) return allowLocalhost ? url.toString() : null;
  if (url.protocol !== "https:") return null;
  return url.toString();
}
