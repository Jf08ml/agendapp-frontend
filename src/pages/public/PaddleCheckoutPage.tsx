// /pagar — checkout de Paddle (org → AgenditApp). Vive en app.agenditapp.com,
// el único dominio aprobado en Paddle. El backend crea la transacción y manda
// aquí con ?_ptxn=txn_...&return=https://{negocio}/payment-success; Paddle.js
// abre el checkout de esa transacción y al terminar volvemos al negocio.
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { initializePaddle, CheckoutEventNames, type Paddle } from "@paddle/paddle-js";
import AuthCard from "../../components/auth/AuthCard";
import { IndeterminateBar, StatusIcon } from "../../components/auth/AccessStatus";
import { safeReturnUrl } from "../../utils/paddleCheckout";

const TOKEN = import.meta.env.VITE_PADDLE_CLIENT_TOKEN as string | undefined;
const ENVIRONMENT = import.meta.env.VITE_PADDLE_ENV === "production" ? "production" : "sandbox";

export default function PaddleCheckoutPage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const transactionId = params.get("_ptxn");
  const returnUrl = safeReturnUrl(params.get("return"), import.meta.env.DEV);
  const [status, setStatus] = useState<"loading" | "open" | "closed" | "error">("loading");
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!TOKEN || !transactionId) {
      setStatus("error");
      return;
    }
    let paddle: Paddle | undefined;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    initializePaddle({
      environment: ENVIRONMENT,
      token: TOKEN,
      checkout: {
        settings: {
          displayMode: "overlay",
          locale: "es",
          allowLogout: false,
          ...(returnUrl ? { successUrl: returnUrl } : {}),
        },
      },
      eventCallback: (event) => {
        if (event.name === CheckoutEventNames.CHECKOUT_LOADED) {
          loadedRef.current = true;
          setStatus("open");
        } else if (event.name === CheckoutEventNames.CHECKOUT_COMPLETED) {
          if (returnUrl) setTimeout(() => window.location.assign(returnUrl), 1500);
        } else if (event.name === CheckoutEventNames.CHECKOUT_CLOSED) {
          setStatus("closed");
        } else if (event.name === CheckoutEventNames.CHECKOUT_ERROR) {
          setStatus("error");
        }
      },
    })
      .then((instance) => {
        paddle = instance;
        if (!paddle) {
          setStatus("error");
          return;
        }
        // Paddle.js abre solo el checkout cuando ve ?_ptxn; si no lo hizo, abrirlo.
        fallback = setTimeout(() => {
          if (!loadedRef.current) paddle?.Checkout.open({ transactionId });
        }, 2500);
      })
      .catch(() => setStatus("error"));
    return () => {
      if (fallback) clearTimeout(fallback);
    };
  }, [transactionId, returnUrl]);

  if (status === "error" || status === "closed") {
    return (
      <AuthCard platform>
        <StatusIcon tone="warning">
          <IconAlertTriangle size={26} />
        </StatusIcon>
        <div>
          <h1>{status === "closed" ? "Cerraste el pago" : "No pudimos abrir el pago"}</h1>
          <p>
            {status === "closed"
              ? "No se hizo ningún cobro. Puedes volver a tu panel e intentarlo de nuevo."
              : "El enlace de pago no es válido o expiró. Vuelve a tu panel e inténtalo de nuevo."}
          </p>
        </div>
        {returnUrl && (
          <Button fullWidth onClick={() => window.location.assign(new URL(returnUrl).origin + "/my-membership")}>
            Volver a mi panel
          </Button>
        )}
      </AuthCard>
    );
  }

  return (
    <AuthCard platform title="Abriendo el pago seguro…" subtitle="Procesado por Paddle. No cierres esta página.">
      <IndeterminateBar />
    </AuthCard>
  );
}
