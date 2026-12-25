import { environment as generated } from './environment.generated';

export const environment = {
  production: true,
  /** Empty means the address of the website itself. Comes from API_BASE_URL via scripts/generate-env.mjs. */
  apiBaseUrl: generated.productionApiBaseUrl,
  /** Public Razorpay key id only (never the secret). Comes from RAZORPAY_KEY_ID via scripts/generate-env.mjs. */
  razorpayKeyId: generated.razorpayKeyId,
};
