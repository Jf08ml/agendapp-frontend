// services/paddleService.ts
// Pago del plan (org → AgenditApp) con Paddle: el backend crea la transacción y
// devuelve la URL de /pagar en app.agenditapp.com, donde se abre el checkout.
import { apiGeneral } from "./axiosConfig";
import { handleAxiosError } from "../utils/handleAxiosError";
import type { PayMode } from "../utils/paddleCheckout";

/** true si el build tiene el token de cliente de Paddle (si no, solo PayPal). */
export const PADDLE_ENABLED = !!import.meta.env.VITE_PADDLE_CLIENT_TOKEN;

export async function createPaddleCheckout(planId: string, paymentMode: PayMode): Promise<string> {
  try {
    const res = await apiGeneral.post("/payments/paddle/checkout", {
      planId,
      paymentMode,
      returnOrigin: window.location.origin,
    });
    return res.data.data.checkoutUrl as string;
  } catch (error) {
    throw handleAxiosError(error, "No se pudo iniciar el pago. Intenta de nuevo.");
  }
}

export interface PaddlePortalLinks {
  overviewUrl: string | null;
  cancelUrl: string | null;
  updatePaymentMethodUrl: string | null;
}

export async function getPaddlePortal(): Promise<PaddlePortalLinks> {
  try {
    const res = await apiGeneral.post("/payments/paddle/portal");
    return res.data.data as PaddlePortalLinks;
  } catch (error) {
    throw handleAxiosError(error, "No se pudo abrir el portal de pagos.");
  }
}
