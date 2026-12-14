/* eslint-disable @typescript-eslint/no-explicit-any */
// services/membershipService.ts
import { apiGeneral } from "./axiosConfig";
import { handleAxiosError } from "../utils/handleAxiosError";

export interface Plan {
  _id: string;
  name: string;
  slug: string;
  displayName: string;
  price: number;
  currency: "USD" | "COP";
  billingCycle: "monthly" | "yearly" | "lifetime";
  characteristics: string[];
  domainType: "subdomain" | "custom_domain";
  limits: {
    maxEmployees: number | null;
    maxServices: number | null;
    maxAppointmentsPerMonth: number | null;
    maxStorageGB: number | null;
    customBranding: boolean;
    whatsappIntegration: boolean;
    analyticsAdvanced: boolean;
    prioritySupport: boolean;
    autoReminders: boolean;
    autoConfirmations: boolean;
    servicePackages: boolean;
    campaignsWhatsapp: boolean;
    classesModule: boolean;
    loyaltyProgram: boolean;
    professionalLanding: boolean;
    brandingVisible: boolean;
    maxRemindersPerAppointment: number;
    /** Tope mensual de citas con WhatsApp automático; null = sin tope */
    maxWhatsappAppointmentsPerMonth?: number | null;
  };
  description: string;
  isActive: boolean;
  paypalPlanId: string | null;
  /** Paddle: precio recurrente (renovación automática) y de pago único (pri_...) */
  paddlePriceId?: string | null;
  paddleOncePriceId?: string | null;
  payment?: {
    provider: string;
    productId: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Membership {
  _id: string;
  organizationId: string;
  planId: Plan;
  status:
    | "active"
    | "trial"
    | "pending"
    | "past_due"
    | "suspended"
    | "cancelled"
    | "expired";
  startDate: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEnd: string | null;
  notifications: {
    threeDaysSent: boolean;
    oneDaySent: boolean;
    expirationSent: boolean;
    pastDueDay1Sent: boolean;
    pastDueDay2Sent: boolean;
  };
  lastPaymentDate: string | null;
  lastPaymentAmount: number;
  nextPaymentDue: string;
  autoRenew: boolean;
  paymentProvider?: "paypal" | "paddle" | "manual" | null;
  paymentMode?: "once" | "subscription" | null;
  paddleCustomerId?: string | null;
  paddleSubscriptionId?: string | null;
  adminNotes: string;
  suspendedAt: string | null;
  suspensionReason: string;
  cancelledAt: string | null;
  cancellationReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipStatus {
  hasActiveMembership: boolean;
  membership?: {
    plan: string;
    status: string;
    currentPeriodEnd: string;
    daysUntilExpiration: number;
    nextPaymentDue: string;
    lastPaymentDate: string | null;
    lastPaymentAmount: number;
  };
  ui?: {
    statusColor: string;
    statusMessage: string;
    showRenewalButton: boolean;
    showUpgradeButton: boolean;
  };
}

export interface PlanUsage {
  employees: { current: number; max: number | null };
  services: { current: number; max: number | null };
  appointmentsThisMonth: { current: number; max: number | null };
  /** Citas (visitas) con confirmación/recordatorio por WhatsApp este mes; max null = sin tope */
  whatsappAppointmentsThisMonth?: { current: number; max: number | null };
}

export interface MyPlanInfo {
  membership: {
    status: Membership["status"];
    currentPeriodEnd: string | null;
    trialEnd: string | null;
    plan: Plan;
  };
  usage: PlanUsage;
}

// Obtener info de plan activo con conteos de uso reales
export const getMyPlanInfo = async (): Promise<MyPlanInfo | null> => {
  try {
    const response = await apiGeneral.get("/memberships/my-plan-info");
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 400 || error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

// Pop-up "Asegura tu 2027" (backend: constants/renewalPromo.js). Lo decide el
// servidor: solo el dueño, planes de pago que aún no pagaron anual/semestral.
export interface RenewalPromo {
  id: string;
  planName: string;
  currency: string;
  monthly: number;
  semiannual: number;
  annual: number;
  annualSavings: number;
  semiannualSavings: number;
  endsAt: string;
  daysLeft: number;
  snoozeDays: number;
  whatsappPhone: string;
  businessName: string;
  /** Hasta cuándo quedaría pagado con cada opción (ISO) */
  annualUntil: string;
  semiannualUntil: string;
  /** Tiene renovación automática en PayPal: al pagar la promo se cancela */
  hasPaypalSubscription: boolean;
}

export type RenewalPromoOption = "annual" | "semiannual";

export interface RenewalPromoPayment {
  /** true = PayPal aún lo revisa; los meses se suman cuando llegue su aviso */
  pending: boolean;
  currentPeriodEnd?: string;
  subscriptionStatus?: "pending" | "cancelled" | null;
}

/** Crea la orden de PayPal de la promo (el precio lo pone el servidor). */
export const createRenewalPromoOrder = async (option: RenewalPromoOption): Promise<string> => {
  try {
    const response = await apiGeneral.post("/payments/paypal/renewal-promo/order", { option });
    return response.data.data.orderId as string;
  } catch (error) {
    throw handleAxiosError(error, "No se pudo iniciar el pago. Intenta de nuevo.");
  }
};

export const captureRenewalPromoOrder = async (orderId: string): Promise<RenewalPromoPayment> => {
  try {
    const response = await apiGeneral.post("/payments/paypal/renewal-promo/capture", { orderId });
    return response.data.data as RenewalPromoPayment;
  } catch (error) {
    throw handleAxiosError(error, "No pudimos completar el pago. Revisa en PayPal si se cobró antes de intentar de nuevo.");
  }
};

export const getMyRenewalPromo = async (): Promise<RenewalPromo | null> => {
  const response = await apiGeneral.get("/memberships/my-renewal-promo");
  const data = response.data?.data;
  return data?.show && data.promo ? (data.promo as RenewalPromo) : null;
};

// Obtener membresía activa de una organización
export const getCurrentMembership = async (
  organizationId: string
): Promise<Membership | null> => {
  try {
    const response = await apiGeneral.get(
      `/memberships/${organizationId}/current`,
      { params: { t: Date.now() } } // bust cache when polling
    );
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

// Obtener estado de membresía con información de UI
export const getMembershipStatus = async (
  organizationId: string
): Promise<MembershipStatus> => {
  try {
    const membership = await getCurrentMembership(organizationId);

    if (!membership) {
      return {
        hasActiveMembership: false,
      };
    }

    // Calcular días hasta vencimiento
    const now = new Date();
    const endDate = new Date(membership.currentPeriodEnd);
    const diffTime = endDate.getTime() - now.getTime();
    const daysUntilExpiration = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Determinar estado visual
    let statusColor = "green";
    let statusMessage = "Tu membresía está activa";

    if (membership.status === "suspended") {
      statusColor = "red";
      statusMessage = "Tu membresía está suspendida. Renueva para reactivar.";
    } else if (membership.status === "past_due") {
      statusColor = "orange";
      statusMessage = `Tu plan ha vencido. Solo puedes consultar datos. Renueva para recuperar acceso completo.`;
    } else if (daysUntilExpiration <= 3 && daysUntilExpiration > 0) {
      statusColor = "yellow";
      statusMessage = `Tu membresía vence en ${daysUntilExpiration} días`;
    } else if (daysUntilExpiration <= 0) {
      statusColor = "red";
      statusMessage = "Tu membresía ha vencido";
    }

    return {
      hasActiveMembership: true,
      membership: {
        plan: membership.planId.displayName,
        status: membership.status,
        currentPeriodEnd: membership.currentPeriodEnd,
        daysUntilExpiration,
        nextPaymentDue: membership.nextPaymentDue,
        lastPaymentDate: membership.lastPaymentDate,
        lastPaymentAmount: membership.lastPaymentAmount,
      },
      ui: {
        statusColor,
        statusMessage,
        showRenewalButton:
          daysUntilExpiration <= 7 || membership.status !== "active",
        showUpgradeButton: membership.planId.slug === "plan-esencial",
      },
    };
  } catch (error) {
    console.error("Error obteniendo estado de membresía:", error);
    return {
      hasActiveMembership: false,
    };
  }
};

// Verificar si tiene acceso activo
export const checkAccess = async (
  organizationId: string
): Promise<boolean> => {
  try {
    const response = await apiGeneral.get(
      `/memberships/check-access/${organizationId}`
    );
    return response.data.data.hasAccess;
  } catch (error) {
    console.error("Error al verificar acceso de membresía:", error);
    return false;
  }
};

// Renovar membresía (registrar pago manual)
export const renewMembership = async (
  membershipId: string,
  paymentAmount: number
) => {
  const amount = Number(paymentAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Monto de pago inválido");
  }

  const response = await apiGeneral.post(
    `/memberships/${membershipId}/renew`,
    {
      paymentAmount: amount,
    }
  );
  return response.data.data;
};

// Cambiar plan
export const changePlan = async (membershipId: string, planId: string) => {
  const response = await apiGeneral.put(`/memberships/${membershipId}/plan`, {
    planId,
  });
  return response.data.data;
};

// Solicitar upgrade a plan pago (self-service)
export const upgradeMembership = async (planId: string) => {
  const response = await apiGeneral.post("/memberships/upgrade", { planId });
  return response.data.data;
};

// === ENDPOINTS DE SUPERADMIN ===

// Obtener todas las membresías
export const getAllMemberships = async (filters?: {
  status?: string;
  planId?: string;
}) => {
  const params = new URLSearchParams();
  if (filters?.status) params.append("status", filters.status);
  if (filters?.planId) params.append("planId", filters.planId);

  const response = await apiGeneral.get(
    `/memberships?${params.toString()}`
  );
  return response.data.data;
};

// Crear membresía (superadmin)
export const createMembership = async (data: {
  organizationId: string;
  planId: string;
  startDate?: string;
  trialDays?: number;
}) => {
  const response = await apiGeneral.post("/memberships", data);
  return response.data.data;
};

// Suspender membresía (superadmin)
export const suspendMembership = async (
  membershipId: string,
  reason?: string
) => {
  const response = await apiGeneral.post(
    `/memberships/${membershipId}/suspend`,
    { reason }
  );
  return response.data.data;
};

// Reactivar membresía (superadmin)
export const reactivateMembership = async (
  membershipId: string,
  newPeriodEnd?: string
) => {
  const response = await apiGeneral.post(
    `/memberships/${membershipId}/reactivate`,
    { newPeriodEnd }
  );
  return response.data.data;
};

// Activar plan pago (superadmin: trial → active con nuevo plan)
export const activatePlanSuperadmin = async (
  membershipId: string,
  planId: string,
  paymentAmount: number
) => {
  const response = await apiGeneral.post(
    `/memberships/superadmin/${membershipId}/activate`,
    { planId, paymentAmount }
  );
  return response.data.data;
};

// Obtener todos los planes
export const getAllPlans = async (): Promise<Plan[]> => {
  const response = await apiGeneral.get("/plans");
  return response.data.data;
};

// === CRUD DE PLANES (superadmin) ===

export type PlanInput = {
  name: string;
  slug: string;
  displayName: string;
  price: number;
  currency: string;
  billingCycle: string;
  domainType: string;
  description: string;
  characteristics: string[];
  isActive: boolean;
  paypalPlanId?: string | null;
  paddlePriceId?: string | null;
  paddleOncePriceId?: string | null;
  limits: {
    maxEmployees: number | null;
    maxServices: number | null;
    maxAppointmentsPerMonth: number | null;
    maxStorageGB: number | null;
    customBranding: boolean;
    whatsappIntegration: boolean;
    analyticsAdvanced: boolean;
    prioritySupport: boolean;
    autoReminders: boolean;
    autoConfirmations: boolean;
    servicePackages: boolean;
    campaignsWhatsapp: boolean;
    classesModule: boolean;
    loyaltyProgram: boolean;
    professionalLanding: boolean;
    brandingVisible: boolean;
    maxRemindersPerAppointment: number;
    /** Tope mensual de citas con WhatsApp automático; null = sin tope */
    maxWhatsappAppointmentsPerMonth?: number | null;
  };
};

export const createPlan = async (data: PlanInput): Promise<Plan> => {
  const response = await apiGeneral.post("/plans", data);
  return response.data.data;
};

export const updatePlan = async (
  planId: string,
  data: Partial<PlanInput>
): Promise<Plan> => {
  const response = await apiGeneral.put(`/plans/${planId}`, data);
  return response.data.data;
};

export const deletePlan = async (planId: string): Promise<void> => {
  await apiGeneral.delete(`/plans/${planId}`);
};

// Notificaciones de membresía
export const getAdminNotifications = async (organizationId: string) => {
  const response = await apiGeneral.get(
    `/notifications/admin/${organizationId}`
  );
  return response.data.data;
};

export const getMembershipNotifications = async (organizationId: string) => {
  const response = await apiGeneral.get(
    `/notifications/membership/${organizationId}`
  );
  return response.data.data;
};

export const markNotificationAsRead = async (notificationId: string) => {
  const response = await apiGeneral.put(
    `/notifications/mark-as-read/${notificationId}`
  );
  return response.data.data;
};
