// Pruebas del pago con Paddle (precio por modalidad, retorno de /pagar, texto de renovación).
// Ejecutar: npm test  (node --test con TypeScript nativo de Node 24, sin navegador)
import { test } from "node:test";
import assert from "node:assert/strict";

import { availableMethods, isStandaloneApp, paddlePriceFor, paymentLanded, resolveMethod, safeReturnUrl } from "../src/utils/paddleCheckout.ts";
import { renewalLabel } from "../src/pages/admin/membershipModel.ts";

test("cada modalidad usa su precio de Paddle", () => {
  const prices = { paddlePriceId: "pri_rec", paddleOncePriceId: "pri_once" };
  assert.equal(paddlePriceFor("subscription", prices), "pri_rec");
  assert.equal(paddlePriceFor("once", prices), "pri_once");
  assert.equal(paddlePriceFor("once", { paddlePriceId: "pri_rec" }), null);
  assert.equal(paddlePriceFor("subscription", { paddlePriceId: "" }), null);
});

test("/pagar solo vuelve a /payment-success de un sitio https", () => {
  assert.equal(safeReturnUrl("https://mibarberia.agenditapp.com/payment-success"), "https://mibarberia.agenditapp.com/payment-success");
  assert.equal(safeReturnUrl("https://www.minegocio.com/payment-success"), "https://www.minegocio.com/payment-success");
  assert.equal(safeReturnUrl("https://evil.com/robar"), null);
  assert.equal(safeReturnUrl("http://mibarberia.agenditapp.com/payment-success"), null);
  assert.equal(safeReturnUrl("javascript:alert(1)"), null);
  assert.equal(safeReturnUrl(null), null);
  assert.equal(safeReturnUrl("http://localhost:5173/payment-success"), null);
  assert.equal(safeReturnUrl("http://localhost:5173/payment-success", true), "http://localhost:5173/payment-success");
});

test("la renovación dice con qué se cobra", () => {
  assert.equal(renewalLabel({ autoRenew: false, paymentProvider: "paddle" }), "Manual");
  assert.equal(renewalLabel({ autoRenew: true, paymentProvider: "paddle" }), "Automática con tarjeta");
  assert.equal(renewalLabel({ autoRenew: true, paymentProvider: "paypal" }), "Automática con PayPal");
  assert.equal(renewalLabel({ autoRenew: true }), "Automática con PayPal");
  assert.equal(renewalLabel({ autoRenew: true, paddleSubscriptionId: "sub_1" }), "Automática con tarjeta");
});

test("los métodos de pago dependen de la modalidad; tarjeta primero", () => {
  const prices = { paddlePriceId: "pri_rec", paddleOncePriceId: null };
  assert.deepEqual(availableMethods("subscription", { paddleEnabled: true, prices, paypalPlanId: "P-1" }), ["card", "paypal"]);
  assert.deepEqual(availableMethods("once", { paddleEnabled: true, prices, paypalPlanId: "P-1" }), ["paypal"]);
  assert.deepEqual(availableMethods("subscription", { paddleEnabled: false, prices, paypalPlanId: "P-1" }), ["paypal"]);
  assert.deepEqual(availableMethods("subscription", { paddleEnabled: true, prices, paypalPlanId: null }), ["card"]);
  assert.deepEqual(availableMethods("once", { paddleEnabled: true, prices, paypalPlanId: null }), []);
});

test("si el método elegido no existe en la modalidad, se pasa al disponible", () => {
  assert.equal(resolveMethod(null, ["card", "paypal"]), "card");
  assert.equal(resolveMethod("paypal", ["card", "paypal"]), "paypal");
  assert.equal(resolveMethod("card", ["paypal"]), "paypal");
  assert.equal(resolveMethod("card", []), null);
});

test("detecta la app instalada (Android/escritorio y iPhone)", () => {
  const mm = (matches: boolean) => () => ({ matches });
  assert.equal(isStandaloneApp({ matchMedia: mm(true) }), true);
  assert.equal(isStandaloneApp({ matchMedia: mm(false), navigator: { standalone: true } }), true);
  assert.equal(isStandaloneApp({ matchMedia: mm(false), navigator: {} }), false);
  assert.equal(isStandaloneApp(undefined), false);
});

test("el pago llegó: activación, o renovación de un plan que ya estaba activo", () => {
  const vencida = { status: "past_due", lastPaymentDate: "2026-04-16T00:00:00Z", currentPeriodEnd: "2026-11-23T00:00:00Z" };
  const activa = { status: "active", lastPaymentDate: "2026-12-12T00:00:00Z", currentPeriodEnd: "2027-01-12T00:00:00Z" };
  assert.equal(paymentLanded(vencida, vencida), false);
  assert.equal(paymentLanded(vencida, activa), true);
  assert.equal(paymentLanded(null, activa), true);
  // Renovando un plan activo: mientras no haya pago nuevo, no ha llegado
  assert.equal(paymentLanded(activa, activa), false);
  assert.equal(paymentLanded(activa, { ...activa, lastPaymentDate: "2026-12-20T00:00:00Z" }), true);
  assert.equal(paymentLanded(activa, { ...activa, currentPeriodEnd: "2027-02-12T00:00:00Z" }), true);
  assert.equal(paymentLanded(activa, { ...activa, status: "past_due" }), false);
});
