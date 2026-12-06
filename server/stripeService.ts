import Stripe from 'stripe';

let stripeClient: Stripe | null = null;

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.trim()) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

const PRICE_ENV_MAP: Record<string, string> = {
  'starter:monthly': 'STRIPE_PRICE_STARTER_MONTHLY',
  'starter:annual': 'STRIPE_PRICE_STARTER_ANNUAL',
  'professional:monthly': 'STRIPE_PRICE_PRO_MONTHLY',
  'professional:annual': 'STRIPE_PRICE_PRO_ANNUAL',
  'business:monthly': 'STRIPE_PRICE_BUSINESS_MONTHLY',
  'business:annual': 'STRIPE_PRICE_BUSINESS_ANNUAL',
};

export async function createCheckoutSession(params: {
  planId: 'starter' | 'professional' | 'business';
  billingCycle: 'monthly' | 'annual';
  customerEmail?: string;
  couponCode?: string;
  appUrl: string;
}) {
  const stripe = getStripe();
  if (!stripe) {
    return {
      configured: false,
      error:
        'Stripe Billing is not configured on the server. Add STRIPE_SECRET_KEY and plan Price IDs in server environment secrets to launch live Stripe Checkout.',
    };
  }

  const envName = PRICE_ENV_MAP[`${params.planId}:${params.billingCycle}`];
  const priceId = envName ? process.env[envName] : undefined;
  if (!priceId) {
    return {
      configured: false,
      error: `Missing Stripe Price ID (${envName}) for ${params.planId} (${params.billingCycle}). Configure it in server secrets.`,
    };
  }

  const baseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/$/, '');
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer_email: params.customerEmail,
    allow_promotion_codes: true,
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: {
      trial_period_days: 7,
      metadata: {
        planId: params.planId,
        billingCycle: params.billingCycle,
      },
    },
    success_url: `${baseUrl}/?checkout=success&plan=${params.planId}`,
    cancel_url: `${baseUrl}/?checkout=canceled`,
  });

  return {
    configured: true,
    sessionId: session.id,
    url: session.url,
  };
}

export async function createBillingPortalSession(params: {
  stripeCustomerId?: string;
  appUrl: string;
}) {
  const stripe = getStripe();
  if (!stripe) {
    return {
      configured: false,
      error:
        'Stripe Customer Portal requires STRIPE_SECRET_KEY to be configured in server environment secrets.',
    };
  }
  if (!params.stripeCustomerId) {
    return {
      configured: false,
      error:
        'No Stripe customer ID is linked to this workspace yet. Complete a live Stripe subscription checkout first.',
    };
  }
  const baseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/$/, '');
  const portal = await stripe.billingPortal.sessions.create({
    customer: params.stripeCustomerId,
    return_url: `${baseUrl}/?tab=billing`,
  });
  return {
    configured: true,
    url: portal.url,
  };
}

export function verifyStripeWebhook(rawBody: Buffer, signature: string | undefined) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret || !signature) {
    return { verified: false, event: null };
  }
  try {
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    return { verified: true, event };
  } catch {
    return { verified: false, event: null };
  }
}
