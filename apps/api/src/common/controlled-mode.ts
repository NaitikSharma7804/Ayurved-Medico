/**
 * Explicit server-side controls separating authentication testing from
 * payment simulation, shipping simulation, test prescriptions, and real fulfilment.
 *
 * Defaults are strictly safe: external notifications & real fulfilment are OFF
 * unless explicitly opted in server-side. Setting CONTROLLED_TESTING_MODE=false
 * disables all implicit simulation fallbacks.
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
  return process.env.ALLOW_EXTERNAL_NOTIFICATIONS === 'true';
}

export function isRealFulfilmentAllowed(): boolean {
  return process.env.ALLOW_REAL_FULFILMENT === 'true';
}

export function getControlledModeFlags() {
  return {
    controlledTestingMode: isControlledTestingMode(),
    simulatedPayments: isPaymentSimulationAllowed(),
    simulatedShipping: isShippingSimulationAllowed(),
    testPrescriptionMode: isTestPrescriptionMode(),
    externalNotifications: isExternalNotificationsAllowed(),
    realFulfilment: isRealFulfilmentAllowed(),
  };
}
