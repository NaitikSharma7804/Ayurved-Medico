export const TEST_PRESCRIPTION_WATERMARK = 'TEST ONLY — NOT VALID FOR TREATMENT';

/**
 * Explicit server-side controls separating authentication testing from
 * payment simulation, shipping simulation, test prescriptions, and real fulfilment.
 *
 * Defaults are strictly safe:
 * - External notifications & real fulfilment are OFF unless explicitly opted in server-side.
 * - Whenever CONTROLLED_TESTING_MODE is active, contradictory flags requesting real
 *   fulfilment or external notifications FAIL SAFE (forced false) and emit a warning.
 */
export function isControlledTestingMode(): boolean {
  if (process.env.CONTROLLED_TESTING_MODE === 'false') return false;
  if (process.env.CONTROLLED_TESTING_MODE === 'true') return true;
  if (process.env.NODE_ENV !== 'production') return true;
  // Backwards-compatible guard for existing preview deployments during transition
  return process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true';
}

export function isPaymentSimulationAllowed(): boolean {
  if (process.env.ALLOW_SIMULATED_PAYMENTS === 'false') return false;
  if (process.env.ALLOW_SIMULATED_PAYMENTS === 'true') return true;
  return isControlledTestingMode();
}

export function isShippingSimulationAllowed(): boolean {
  if (process.env.ALLOW_SIMULATED_SHIPPING === 'false') return false;
  if (process.env.ALLOW_SIMULATED_SHIPPING === 'true') return true;
  return isControlledTestingMode();
}

export function isTestPrescriptionMode(): boolean {
  if (process.env.TEST_PRESCRIPTION_MODE === 'false') return false;
  if (process.env.TEST_PRESCRIPTION_MODE === 'true') return true;
  return isControlledTestingMode();
}

export function isExternalNotificationsAllowed(): boolean {
  // Fail safe: never send external SMS/WhatsApp/email while controlled testing mode is active.
  if (isControlledTestingMode()) return false;
  return process.env.ALLOW_EXTERNAL_NOTIFICATIONS === 'true';
}

export function isRealFulfilmentAllowed(): boolean {
  // Fail safe: never execute real payments, shipments, or dispensing in controlled testing mode.
  if (isControlledTestingMode()) return false;
  return process.env.ALLOW_REAL_FULFILMENT === 'true';
}

export function getControlledModeWarnings(): string[] {
  const warnings: string[] = [];
  if (isControlledTestingMode()) {
    if (process.env.ALLOW_REAL_FULFILMENT === 'true') {
      warnings.push(
        'ALLOW_REAL_FULFILMENT=true ignored because CONTROLLED_TESTING_MODE is active (fail-safe enforced).',
      );
    }
    if (process.env.ALLOW_EXTERNAL_NOTIFICATIONS === 'true') {
      warnings.push(
        'ALLOW_EXTERNAL_NOTIFICATIONS=true ignored because CONTROLLED_TESTING_MODE is active (fail-safe enforced).',
      );
    }
    if (process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_')) {
      warnings.push(
        'Live Razorpay key detected while CONTROLLED_TESTING_MODE is active; live payment calls are blocked.',
      );
    }
  }
  return warnings;
}

export function getControlledModeFlags() {
  return {
    controlledTestingMode: isControlledTestingMode(),
    simulatedPayments: isPaymentSimulationAllowed(),
    simulatedShipping: isShippingSimulationAllowed(),
    testPrescriptionMode: isTestPrescriptionMode(),
    externalNotifications: isExternalNotificationsAllowed(),
    realFulfilment: isRealFulfilmentAllowed(),
    warnings: getControlledModeWarnings(),
  };
}
