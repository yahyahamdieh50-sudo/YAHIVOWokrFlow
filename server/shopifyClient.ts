import { normalizeShopifyDomain, sanitizePromptInput } from './crypto.ts';

export const SHOPIFY_API_VERSION = '2025-01';

export const REQUIRED_SHOPIFY_STOREFRONT_SCOPES = [
  'unauthenticated_read_product_listings',
  'unauthenticated_read_product_inventory',
  'unauthenticated_write_checkouts',
  'unauthenticated_read_checkouts',
  'unauthenticated_read_customer_tags',
] as const;

export const REQUIRED_SHOPIFY_ADMIN_SCOPES = [
  'read_orders',
  'read_fulfillments',
  'read_shipping',
] as const;

export interface ShopifyConfigStatus {
  rawDomain: string;
  normalizedDomain: string | null;
  invalidDomain: boolean;
  hasStorefrontToken: boolean;
  hasAdminToken: boolean;
  storefrontConfigured: boolean;
  adminConfigured: boolean;
  configured: boolean;
  missingEnvVars: string[];
}

export interface StorefrontVariantDTO {
  id: string;
  title: string;
  sku: string;
  price: number;
  currencyCode: string;
  availableForSale: boolean;
  quantityAvailable: number | null;
  selectedOptions: { name: string; value: string }[];
  imageUrl: string;
}

export interface StorefrontProductDTO {
  id: string;
  shopifyGid: string;
  handle: string;
  title: string;
  sku: string;
  price: number;
  currencyCode: string;
  cost: null;
  inventory: number;
  status: 'active' | 'draft';
  category: string;
  description: string;
  variants: string[];
  variantDetails: StorefrontVariantDTO[];
  image: string;
  url: string;
}

export interface ShopifyDeliveryOptionDTO {
  handle: string;
  title: string;
  description: string;
  code: string;
  deliveryMethodType: string;
  estimatedCost: number;
  currencyCode: string;
}

export interface ShopifyDeliveryGroupDTO {
  id: string;
  selectedDeliveryOption: ShopifyDeliveryOptionDTO | null;
  deliveryOptions: ShopifyDeliveryOptionDTO[];
}

export interface ShopifyCartDTO {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  subtotalAmount: number;
  totalAmount: number;
  totalTaxAmount: number;
  currencyCode: string;
  lines: {
    id: string;
    quantity: number;
    merchandiseId: string;
    title: string;
    productTitle: string;
    sku: string;
    unitPrice: number;
    lineTotal: number;
    currencyCode: string;
  }[];
  deliveryGroups: ShopifyDeliveryGroupDTO[];
}

export interface ShopifyDeliveryAddressInput {
  address1?: string;
  address2?: string;
  city?: string;
  province?: string;
  country: string;
  zip?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface ShopifyFulfillmentTrackingDTO {
  company: string;
  number: string;
  url: string;
}

export interface ShopifyFulfillmentDTO {
  id: string;
  status: string;
  createdAt: string;
  inTransitAt: string | null;
  deliveredAt: string | null;
  trackingInfo: ShopifyFulfillmentTrackingDTO[];
}

export interface ShopifyAdminOrderDTO {
  id: string;
  shopifyGid: string;
  orderNumber: string;
  createdAt: string;
  financialStatus: 'paid' | 'refunded' | 'partially_refunded' | 'pending';
  rawFinancialStatus: string;
  fulfillmentStatus: 'fulfilled' | 'in_transit' | 'unfulfilled' | 'delayed' | 'cancelled';
  rawFulfillmentStatus: string;
  currencyCode: string;
  subtotal: number;
  shippingCost: number;
  refundAmount: number;
  total: number;
  country: string;
  shippingMethod: string;
  trackingCode: string | null;
  trackingUrl: string | null;
  trackingCarrier: string | null;
  fulfillments: ShopifyFulfillmentDTO[];
  items: { sku: string; title: string; qty: number; unitPrice: number }[];
  customerName: string;
  customerEmail: string;
}

function hasEnvValue(name: string): boolean {
  const val = process.env[name];
  return Boolean(val && val.trim().length > 0);
}

export function getShopifyConfigStatus(domainInput?: string): ShopifyConfigStatus {
  const rawDomain = (domainInput && domainInput.trim()) || process.env.SHOPIFY_STORE_DOMAIN || '';
  const normalizedDomain = normalizeShopifyDomain(rawDomain);
  const invalidDomain = Boolean(rawDomain.trim() && !normalizedDomain);
  const hasStorefrontToken = hasEnvValue('SHOPIFY_STOREFRONT_ACCESS_TOKEN');
  const hasAdminToken = hasEnvValue('SHOPIFY_ADMIN_ACCESS_TOKEN');
  const storefrontConfigured = Boolean(normalizedDomain && hasStorefrontToken);
  const adminConfigured = Boolean(normalizedDomain && hasAdminToken);

  const missingEnvVars: string[] = [];
  if (!normalizedDomain) missingEnvVars.push('SHOPIFY_STORE_DOMAIN');
  if (!hasStorefrontToken) missingEnvVars.push('SHOPIFY_STOREFRONT_ACCESS_TOKEN');
  if (!hasAdminToken) missingEnvVars.push('SHOPIFY_ADMIN_ACCESS_TOKEN');

  return {
    rawDomain,
    normalizedDomain,
    invalidDomain,
    hasStorefrontToken,
    hasAdminToken,
    storefrontConfigured,
    adminConfigured,
    configured: storefrontConfigured || adminConfigured,
    missingEnvVars,
  };
}

async function runShopifyGraphql<T = Record<string, unknown>>(params: {
  domain: string;
  endpointType: 'storefront' | 'admin';
  token: string;
  query: string;
  variables?: Record<string, unknown>;
}): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const normalized = normalizeShopifyDomain(params.domain);
  if (!normalized) {
    return {
      ok: false,
      status: 400,
      error:
        'Invalid Shopify domain. Only official *.myshopify.com domains or admin.shopify.com/store/<handle> URLs are permitted.',
    };
  }

  const url =
    params.endpointType === 'storefront'
      ? `https://${normalized}/api/${SHOPIFY_API_VERSION}/graphql.json`
      : `https://${normalized}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    [params.endpointType === 'storefront'
      ? 'X-Shopify-Storefront-Access-Token'
      : 'X-Shopify-Access-Token']: params.token,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query: params.query, variables: params.variables || {} }),
  });

  const text = await res.text();
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: `Shopify ${params.endpointType === 'storefront' ? 'Storefront' : 'Admin'} API returned HTTP ${res.status}: ${text.slice(0, 220)}`,
    };
  }

  let parsed: { data?: T; errors?: { message?: string }[] };
  try {
    parsed = JSON.parse(text) as { data?: T; errors?: { message?: string }[] };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Shopify GraphQL returned invalid JSON.',
    };
  }

  if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
    const messages = parsed.errors.map((e) => e.message || 'Unknown GraphQL error').join('; ');
    return {
      ok: false,
      status: 400,
      error: `Shopify GraphQL error: ${messages}`,
    };
  }

  return { ok: true, data: (parsed.data || {}) as T };
}

export function mapStorefrontProductNode(
  node: Record<string, unknown>,
  shopDomain: string
): StorefrontProductDTO {
  const gid = String(node.id || '');
  const handle = String(node.handle || '');
  const numericId = gid.split('/').pop() || handle || Date.now().toString(36);
  const variantEdges = Array.isArray((node.variants as Record<string, unknown> | undefined)?.edges)
    ? ((node.variants as { edges: { node: Record<string, unknown> }[] }).edges || [])
    : [];

  const variantDetails: StorefrontVariantDTO[] = variantEdges.map(({ node: v }) => {
    const priceObj = (v.price as Record<string, unknown> | undefined) || {};
    const imgObj = (v.image as Record<string, unknown> | undefined) || {};
    const selectedOpts = Array.isArray(v.selectedOptions)
      ? (v.selectedOptions as { name?: string; value?: string }[]).map((o) => ({
          name: String(o.name || ''),
          value: String(o.value || ''),
        }))
      : [];
    return {
      id: String(v.id || ''),
      title: String(v.title || 'Default Title'),
      sku: String(v.sku || ''),
      price: Number(priceObj.amount || 0),
      currencyCode: String(priceObj.currencyCode || 'USD'),
      availableForSale: Boolean(v.availableForSale),
      quantityAvailable:
        typeof v.quantityAvailable === 'number' ? v.quantityAvailable : null,
      selectedOptions: selectedOpts,
      imageUrl: imgObj.url ? String(imgObj.url) : '',
    };
  });

  const firstVariant = variantDetails[0];
  const minPriceObj = (
    (node.priceRange as Record<string, unknown> | undefined)?.minVariantPrice as
      | Record<string, unknown>
      | undefined
  ) || {};
  const featuredImg = (node.featuredImage as Record<string, unknown> | undefined) || {};
  const computedInventory =
    typeof node.totalInventory === 'number'
      ? node.totalInventory
      : variantDetails.reduce((sum, v) => sum + (v.quantityAvailable ?? (v.availableForSale ? 1 : 0)), 0);

  return {
    id: `shp-${numericId}`,
    shopifyGid: gid,
    handle,
    title: String(node.title || 'Untitled Product'),
    sku: firstVariant?.sku || `SKU-${numericId.slice(-5).toUpperCase()}`,
    price: Number(firstVariant?.price ?? minPriceObj.amount ?? 0),
    currencyCode: String(firstVariant?.currencyCode || minPriceObj.currencyCode || 'USD'),
    cost: null,
    inventory: Math.max(0, computedInventory),
    status: variantDetails.some((v) => v.availableForSale) || computedInventory > 0 ? 'active' : 'draft',
    category: String(node.productType || 'Print-on-Demand & Apparel'),
    description: String(node.description || '').trim(),
    variants: variantDetails.length > 0 ? variantDetails.map((v) => v.title) : ['Default'],
    variantDetails,
    image: featuredImg.url ? String(featuredImg.url) : firstVariant?.imageUrl || '',
    url: node.onlineStoreUrl
      ? String(node.onlineStoreUrl)
      : `https://${shopDomain}/products/${handle}`,
  };
}

function mapDeliveryOption(opt: Record<string, unknown> | null | undefined): ShopifyDeliveryOptionDTO | null {
  if (!opt) return null;
  const costObj = (opt.estimatedCost as Record<string, unknown> | undefined) || {};
  return {
    handle: String(opt.handle || ''),
    title: String(opt.title || 'Standard Shipping'),
    description: String(opt.description || ''),
    code: String(opt.code || ''),
    deliveryMethodType: String(opt.deliveryMethodType || 'SHIPPING'),
    estimatedCost: Number(costObj.amount || 0),
    currencyCode: String(costObj.currencyCode || 'USD'),
  };
}

export function mapStorefrontCart(cart: Record<string, unknown>): ShopifyCartDTO {
  const costObj = (cart.cost as Record<string, unknown> | undefined) || {};
  const subtotalObj = (costObj.subtotalAmount as Record<string, unknown> | undefined) || {};
  const totalObj = (costObj.totalAmount as Record<string, unknown> | undefined) || {};
  const taxObj = (costObj.totalTaxAmount as Record<string, unknown> | undefined) || {};

  const lineEdges = Array.isArray((cart.lines as Record<string, unknown> | undefined)?.edges)
    ? ((cart.lines as { edges: { node: Record<string, unknown> }[] }).edges || [])
    : [];

  const lines = lineEdges.map(({ node: line }) => {
    const qty = Number(line.quantity || 1);
    const merch = (line.merchandise as Record<string, unknown> | undefined) || {};
    const product = (merch.product as Record<string, unknown> | undefined) || {};
    const merchPrice = (merch.price as Record<string, unknown> | undefined) || {};
    const lineTotalObj = (
      (line.cost as Record<string, unknown> | undefined)?.totalAmount as
        | Record<string, unknown>
        | undefined
    ) || {};
    return {
      id: String(line.id || ''),
      quantity: qty,
      merchandiseId: String(merch.id || ''),
      title: String(merch.title || 'Default Variant'),
      productTitle: String(product.title || ''),
      sku: String(merch.sku || ''),
      unitPrice: Number(merchPrice.amount || 0),
      lineTotal: Number(lineTotalObj.amount || Number(merchPrice.amount || 0) * qty),
      currencyCode: String(lineTotalObj.currencyCode || merchPrice.currencyCode || 'USD'),
    };
  });

  const groupEdges = Array.isArray((cart.deliveryGroups as Record<string, unknown> | undefined)?.edges)
    ? ((cart.deliveryGroups as { edges: { node: Record<string, unknown> }[] }).edges || [])
    : [];

  const deliveryGroups: ShopifyDeliveryGroupDTO[] = groupEdges.map(({ node: g }) => {
    const rawOptions = Array.isArray(g.deliveryOptions) ? (g.deliveryOptions as Record<string, unknown>[]) : [];
    const options = rawOptions
      .map((opt) => mapDeliveryOption(opt))
      .filter((o): o is ShopifyDeliveryOptionDTO => Boolean(o));
    return {
      id: String(g.id || ''),
      selectedDeliveryOption: mapDeliveryOption(g.selectedDeliveryOption as Record<string, unknown> | null),
      deliveryOptions: options,
    };
  });

  return {
    id: String(cart.id || ''),
    checkoutUrl: String(cart.checkoutUrl || ''),
    totalQuantity: Number(cart.totalQuantity || 0),
    subtotalAmount: Number(subtotalObj.amount || 0),
    totalAmount: Number(totalObj.amount || 0),
    totalTaxAmount: Number(taxObj.amount || 0),
    currencyCode: String(totalObj.currencyCode || subtotalObj.currencyCode || 'USD'),
    lines,
    deliveryGroups,
  };
}

function normalizeFinancialStatus(raw: string): ShopifyAdminOrderDTO['financialStatus'] {
  const upper = raw.toUpperCase();
  if (upper === 'PAID' || upper === 'AUTHORIZED') return 'paid';
  if (upper === 'REFUNDED') return 'refunded';
  if (upper === 'PARTIALLY_REFUNDED') return 'partially_refunded';
  return 'pending';
}

function normalizeFulfillmentStatus(
  rawStatus: string,
  cancelledAt: unknown,
  fulfillments: ShopifyFulfillmentDTO[]
): ShopifyAdminOrderDTO['fulfillmentStatus'] {
  if (cancelledAt) return 'cancelled';
  const upper = rawStatus.toUpperCase();
  const hasDelivered = fulfillments.some((f) => Boolean(f.deliveredAt));
  const hasInTransit = fulfillments.some((f) => Boolean(f.inTransitAt) || f.trackingInfo.length > 0);
  if (upper === 'FULFILLED' && hasDelivered) return 'fulfilled';
  if (upper === 'FULFILLED' && hasInTransit) return 'in_transit';
  if (upper === 'FULFILLED') return 'fulfilled';
  if (upper === 'IN_PROGRESS' || upper === 'PARTIALLY_FULFILLED') return 'in_transit';
  return 'unfulfilled';
}

export function mapAdminOrderNode(node: Record<string, unknown>): ShopifyAdminOrderDTO {
  const gid = String(node.id || '');
  const numericId = gid.split('/').pop() || Date.now().toString(36);
  const totalMoney =
    ((node.totalPriceSet as Record<string, unknown> | undefined)?.shopMoney as Record<string, unknown> | undefined) || {};
  const subtotalMoney =
    ((node.subtotalPriceSet as Record<string, unknown> | undefined)?.shopMoney as Record<string, unknown> | undefined) || {};
  const shippingMoney =
    ((node.totalShippingPriceSet as Record<string, unknown> | undefined)?.shopMoney as Record<string, unknown> | undefined) || {};
  const refundMoney =
    ((node.totalRefundedSet as Record<string, unknown> | undefined)?.shopMoney as Record<string, unknown> | undefined) || {};

  const shippingAddr = (node.shippingAddress as Record<string, unknown> | undefined) || {};
  const shippingLineEdges = Array.isArray((node.shippingLines as Record<string, unknown> | undefined)?.edges)
    ? ((node.shippingLines as { edges: { node: Record<string, unknown> }[] }).edges || [])
    : [];
  const firstShippingLine = shippingLineEdges[0]?.node;

  const rawFulfillments = Array.isArray(node.fulfillments)
    ? (node.fulfillments as Record<string, unknown>[])
    : [];
  const fulfillments: ShopifyFulfillmentDTO[] = rawFulfillments.map((f) => {
    const rawTracking = Array.isArray(f.trackingInfo) ? (f.trackingInfo as Record<string, unknown>[]) : [];
    return {
      id: String(f.id || ''),
      status: String(f.status || ''),
      createdAt: String(f.createdAt || ''),
      inTransitAt: f.inTransitAt ? String(f.inTransitAt) : null,
      deliveredAt: f.deliveredAt ? String(f.deliveredAt) : null,
      trackingInfo: rawTracking.map((t) => ({
        company: String(t.company || ''),
        number: String(t.number || ''),
        url: String(t.url || ''),
      })),
    };
  });

  const firstTracking = fulfillments.flatMap((f) => f.trackingInfo).find((t) => t.number);
  const lineItemEdges = Array.isArray((node.lineItems as Record<string, unknown> | undefined)?.edges)
    ? ((node.lineItems as { edges: { node: Record<string, unknown> }[] }).edges || [])
    : [];
  const items = lineItemEdges.map(({ node: li }) => {
    const unitMoney =
      ((li.originalUnitPriceSet as Record<string, unknown> | undefined)?.shopMoney as
        | Record<string, unknown>
        | undefined) || {};
    return {
      sku: String(li.sku || 'POD-SKU'),
      title: String(li.title || 'Item'),
      qty: Number(li.quantity || 1),
      unitPrice: Number(unitMoney.amount || 0),
    };
  });

  const rawFinancial = String(node.displayFinancialStatus || 'PENDING');
  const rawFulfillment = String(node.displayFulfillmentStatus || 'UNFULFILLED');

  return {
    id: `ord-${numericId}`,
    shopifyGid: gid,
    orderNumber: String(node.name || `#${numericId}`),
    createdAt: String(node.createdAt || new Date().toISOString()),
    financialStatus: normalizeFinancialStatus(rawFinancial),
    rawFinancialStatus: rawFinancial,
    fulfillmentStatus: normalizeFulfillmentStatus(rawFulfillment, node.cancelledAt, fulfillments),
    rawFulfillmentStatus: rawFulfillment,
    currencyCode: String(totalMoney.currencyCode || 'USD'),
    subtotal: Number(subtotalMoney.amount || 0),
    shippingCost: Number(shippingMoney.amount || 0),
    refundAmount: Number(refundMoney.amount || 0),
    total: Number(totalMoney.amount || 0),
    country: String(shippingAddr.country || shippingAddr.countryCode || 'International'),
    shippingMethod: firstShippingLine ? String(firstShippingLine.title || 'Standard') : 'Standard',
    trackingCode: firstTracking?.number || null,
    trackingUrl: firstTracking?.url || null,
    trackingCarrier: firstTracking?.company || null,
    fulfillments,
    items,
    customerName: `Shopify Order ${String(node.name || `#${numericId}`)}`,
    customerEmail: '',
  };
}

const STOREFRONT_CART_FRAGMENT = `
  id
  checkoutUrl
  totalQuantity
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
    totalTaxAmount { amount currencyCode }
  }
  lines(first: 50) {
    edges {
      node {
        id
        quantity
        cost { totalAmount { amount currencyCode } }
        merchandise {
          ... on ProductVariant {
            id
            title
            sku
            price { amount currencyCode }
            product { title handle }
          }
        }
      }
    }
  }
  deliveryGroups(first: 10) {
    edges {
      node {
        id
        selectedDeliveryOption {
          handle
          title
          description
          code
          deliveryMethodType
          estimatedCost { amount currencyCode }
        }
        deliveryOptions {
          handle
          title
          description
          code
          deliveryMethodType
          estimatedCost { amount currencyCode }
        }
      }
    }
  }
`;

export async function fetchStorefrontProducts(params?: {
  domain?: string;
  first?: number;
  query?: string;
}): Promise<{
  connected: boolean;
  shopDomain?: string;
  products: StorefrontProductDTO[];
  error?: string;
}> {
  const status = getShopifyConfigStatus(params?.domain);
  const storefrontToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '';

  if (!status.normalizedDomain || !storefrontToken.trim()) {
    return {
      connected: false,
      error: status.invalidDomain
        ? `SHOPIFY_STORE_DOMAIN ("${status.rawDomain}") is invalid. Expected *.myshopify.com or admin.shopify.com/store/<handle>.`
        : 'Shopify Storefront API credentials missing. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN in server environment secrets.',
      products: [],
    };
  }

  const first = Math.min(Math.max(1, Number(params?.first || 50)), 100);
  const queryText = params?.query ? sanitizePromptInput(params.query, 120) : undefined;

  const gql = `
    query StorefrontProducts($first: Int!, $query: String) {
      products(first: $first, query: $query) {
        edges {
          node {
            id
            title
            handle
            description
            productType
            onlineStoreUrl
            totalInventory
            featuredImage { url altText }
            priceRange {
              minVariantPrice { amount currencyCode }
            }
            variants(first: 25) {
              edges {
                node {
                  id
                  title
                  sku
                  availableForSale
                  quantityAvailable
                  price { amount currencyCode }
                  selectedOptions { name value }
                  image { url }
                }
              }
            }
          }
        }
      }
    }
  `;

  const res = await runShopifyGraphql<{ products?: { edges?: { node: Record<string, unknown> }[] } }>({
    domain: status.normalizedDomain,
    endpointType: 'storefront',
    token: storefrontToken,
    query: gql,
    variables: { first, query: queryText || null },
  });

  if (!res.ok) {
    return {
      connected: false,
      error: res.error,
      products: [],
    };
  }

  const edges = res.data.products?.edges || [];
  return {
    connected: true,
    shopDomain: status.normalizedDomain,
    products: edges.map((e) => mapStorefrontProductNode(e.node, status.normalizedDomain!)),
  };
}

function sanitizeDeliveryAddress(addr: ShopifyDeliveryAddressInput) {
  return {
    address1: sanitizePromptInput(addr.address1 || '', 160) || undefined,
    address2: sanitizePromptInput(addr.address2 || '', 120) || undefined,
    city: sanitizePromptInput(addr.city || '', 100) || undefined,
    province: sanitizePromptInput(addr.province || '', 100) || undefined,
    country: sanitizePromptInput(addr.country || '', 64),
    zip: sanitizePromptInput(addr.zip || '', 32) || undefined,
    firstName: sanitizePromptInput(addr.firstName || '', 80) || undefined,
    lastName: sanitizePromptInput(addr.lastName || '', 80) || undefined,
    phone: sanitizePromptInput(addr.phone || '', 40) || undefined,
  };
}

export async function createShopifyCartCheckout(params: {
  domain?: string;
  lines: { merchandiseId: string; quantity: number }[];
  deliveryAddress?: ShopifyDeliveryAddressInput;
  buyerEmail?: string;
  note?: string;
}): Promise<{ ok: boolean; shopDomain?: string; cart?: ShopifyCartDTO; error?: string }> {
  const status = getShopifyConfigStatus(params.domain);
  const storefrontToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '';

  if (!status.normalizedDomain || !storefrontToken.trim()) {
    return {
      ok: false,
      error:
        'Shopify Storefront API credentials missing. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN in server environment secrets.',
    };
  }

  if (!Array.isArray(params.lines) || params.lines.length === 0) {
    return { ok: false, error: 'At least one cart line with merchandiseId and quantity is required.' };
  }

  const sanitizedLines = params.lines
    .slice(0, 50)
    .map((line) => ({
      merchandiseId: sanitizePromptInput(String(line.merchandiseId || ''), 160),
      quantity: Math.min(100, Math.max(1, Math.floor(Number(line.quantity || 1)))),
    }))
    .filter((l) => l.merchandiseId.length > 0);

  if (sanitizedLines.length === 0) {
    return { ok: false, error: 'Valid Shopify ProductVariant merchandiseId values are required.' };
  }

  const gql = `
    mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          ${STOREFRONT_CART_FRAGMENT}
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const input: Record<string, unknown> = {
    lines: sanitizedLines,
    note: params.note ? sanitizePromptInput(params.note, 500) : undefined,
  };
  if (params.buyerEmail && params.buyerEmail.trim()) {
    input.buyerIdentity = { email: sanitizePromptInput(params.buyerEmail, 160) };
  }

  const createRes = await runShopifyGraphql<{
    cartCreate?: { cart?: Record<string, unknown>; userErrors?: { message: string }[] };
  }>({
    domain: status.normalizedDomain,
    endpointType: 'storefront',
    token: storefrontToken,
    query: gql,
    variables: { input },
  });

  if (!createRes.ok) {
    return { ok: false, error: createRes.error };
  }

  const userErrors = createRes.data.cartCreate?.userErrors || [];
  if (userErrors.length > 0) {
    return { ok: false, error: userErrors.map((e) => e.message).join('; ') };
  }

  const rawCart = createRes.data.cartCreate?.cart;
  if (!rawCart) {
    return { ok: false, error: 'Shopify Cart API did not return a cart object.' };
  }

  let mapped = mapStorefrontCart(rawCart);

  // If a delivery address was included, attach it to compute Shopify & Tapstitch-synced delivery options immediately
  if (params.deliveryAddress && params.deliveryAddress.country && mapped.id) {
    const rateRes = await calculateCartShippingRates({
      domain: status.normalizedDomain,
      cartId: mapped.id,
      deliveryAddress: params.deliveryAddress,
    });
    if (rateRes.ok && rateRes.cart) {
      mapped = rateRes.cart;
    }
  }

  return { ok: true, shopDomain: status.normalizedDomain, cart: mapped };
}

export async function calculateCartShippingRates(params: {
  domain?: string;
  cartId: string;
  deliveryAddress: ShopifyDeliveryAddressInput;
}): Promise<{ ok: boolean; shopDomain?: string; cart?: ShopifyCartDTO; error?: string }> {
  const status = getShopifyConfigStatus(params.domain);
  const storefrontToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '';

  if (!status.normalizedDomain || !storefrontToken.trim()) {
    return {
      ok: false,
      error:
        'Shopify Storefront API credentials missing. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN in server environment secrets.',
    };
  }

  const cartId = sanitizePromptInput(params.cartId || '', 220);
  if (!cartId) {
    return { ok: false, error: 'cartId is required to calculate Shopify shipping rates.' };
  }
  if (!params.deliveryAddress || !String(params.deliveryAddress.country || '').trim()) {
    return { ok: false, error: 'deliveryAddress.country is required to calculate Shopify shipping rates.' };
  }

  const addr = sanitizeDeliveryAddress(params.deliveryAddress);

  const gql = `
    mutation CartDeliveryAddressesReplace($cartId: ID!, $addresses: [CartSelectableAddressInput!]!) {
      cartDeliveryAddressesReplace(cartId: $cartId, addresses: $addresses) {
        cart {
          ${STOREFRONT_CART_FRAGMENT}
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const res = await runShopifyGraphql<{
    cartDeliveryAddressesReplace?: { cart?: Record<string, unknown>; userErrors?: { message: string }[] };
  }>({
    domain: status.normalizedDomain,
    endpointType: 'storefront',
    token: storefrontToken,
    query: gql,
    variables: {
      cartId,
      addresses: [{ address: { deliveryAddress: addr }, selected: true }],
    },
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  const userErrors = res.data.cartDeliveryAddressesReplace?.userErrors || [];
  if (userErrors.length > 0) {
    return { ok: false, error: userErrors.map((e) => e.message).join('; ') };
  }
  const rawCart = res.data.cartDeliveryAddressesReplace?.cart;
  if (!rawCart) {
    return { ok: false, error: 'Shopify Cart API did not return updated delivery options.' };
  }

  return {
    ok: true,
    shopDomain: status.normalizedDomain,
    cart: mapStorefrontCart(rawCart),
  };
}

export async function selectCartDeliveryOption(params: {
  domain?: string;
  cartId: string;
  deliveryGroupId: string;
  deliveryOptionHandle: string;
}): Promise<{ ok: boolean; shopDomain?: string; cart?: ShopifyCartDTO; error?: string }> {
  const status = getShopifyConfigStatus(params.domain);
  const storefrontToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '';

  if (!status.normalizedDomain || !storefrontToken.trim()) {
    return {
      ok: false,
      error:
        'Shopify Storefront API credentials missing. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN in server environment secrets.',
    };
  }

  const cartId = sanitizePromptInput(params.cartId || '', 220);
  const deliveryGroupId = sanitizePromptInput(params.deliveryGroupId || '', 220);
  const deliveryOptionHandle = sanitizePromptInput(params.deliveryOptionHandle || '', 220);

  if (!cartId || !deliveryGroupId || !deliveryOptionHandle) {
    return {
      ok: false,
      error: 'cartId, deliveryGroupId, and deliveryOptionHandle are required.',
    };
  }

  const gql = `
    mutation CartSelectedDeliveryOptionsUpdate($cartId: ID!, $selectedDeliveryOptions: [CartSelectedDeliveryOptionInput!]!) {
      cartSelectedDeliveryOptionsUpdate(cartId: $cartId, selectedDeliveryOptions: $selectedDeliveryOptions) {
        cart {
          ${STOREFRONT_CART_FRAGMENT}
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const res = await runShopifyGraphql<{
    cartSelectedDeliveryOptionsUpdate?: { cart?: Record<string, unknown>; userErrors?: { message: string }[] };
  }>({
    domain: status.normalizedDomain,
    endpointType: 'storefront',
    token: storefrontToken,
    query: gql,
    variables: {
      cartId,
      selectedDeliveryOptions: [{ deliveryGroupId, deliveryOptionHandle }],
    },
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  const userErrors = res.data.cartSelectedDeliveryOptionsUpdate?.userErrors || [];
  if (userErrors.length > 0) {
    return { ok: false, error: userErrors.map((e) => e.message).join('; ') };
  }
  const rawCart = res.data.cartSelectedDeliveryOptionsUpdate?.cart;
  if (!rawCart) {
    return { ok: false, error: 'Shopify Cart API did not return updated totals.' };
  }

  return {
    ok: true,
    shopDomain: status.normalizedDomain,
    cart: mapStorefrontCart(rawCart),
  };
}

export async function fetchAdminOrdersWithFulfillments(params?: {
  domain?: string;
  first?: number;
  query?: string;
}): Promise<{
  connected: boolean;
  shopDomain?: string;
  orders: ShopifyAdminOrderDTO[];
  error?: string;
}> {
  const status = getShopifyConfigStatus(params?.domain);
  const adminToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '';

  if (!status.normalizedDomain || !adminToken.trim()) {
    return {
      connected: false,
      error: status.invalidDomain
        ? `SHOPIFY_STORE_DOMAIN ("${status.rawDomain}") is invalid. Expected *.myshopify.com or admin.shopify.com/store/<handle>.`
        : 'Shopify Admin API credentials missing. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN in server environment secrets.',
      orders: [],
    };
  }

  const first = Math.min(Math.max(1, Number(params?.first || 50)), 100);
  const queryText = params?.query ? sanitizePromptInput(params.query, 120) : undefined;

  const gql = `
    query AdminOrdersWithTracking($first: Int!, $query: String) {
      orders(first: $first, sortKey: CREATED_AT, reverse: true, query: $query) {
        edges {
          node {
            id
            name
            createdAt
            updatedAt
            cancelledAt
            displayFinancialStatus
            displayFulfillmentStatus
            totalPriceSet { shopMoney { amount currencyCode } }
            subtotalPriceSet { shopMoney { amount currencyCode } }
            totalShippingPriceSet { shopMoney { amount currencyCode } }
            totalRefundedSet { shopMoney { amount currencyCode } }
            shippingAddress { countryCode country city }
            shippingLines(first: 5) {
              edges {
                node {
                  title
                  code
                  originalPriceSet { shopMoney { amount currencyCode } }
                }
              }
            }
            lineItems(first: 20) {
              edges {
                node {
                  title
                  sku
                  quantity
                  originalUnitPriceSet { shopMoney { amount currencyCode } }
                }
              }
            }
            fulfillments(first: 10) {
              id
              status
              createdAt
              inTransitAt
              deliveredAt
              trackingInfo(first: 5) {
                company
                number
                url
              }
            }
          }
        }
      }
    }
  `;

  const res = await runShopifyGraphql<{ orders?: { edges?: { node: Record<string, unknown> }[] } }>({
    domain: status.normalizedDomain,
    endpointType: 'admin',
    token: adminToken,
    query: gql,
    variables: { first, query: queryText || null },
  });

  if (!res.ok) {
    return {
      connected: false,
      error: res.error,
      orders: [],
    };
  }

  const edges = res.data.orders?.edges || [];
  return {
    connected: true,
    shopDomain: status.normalizedDomain,
    orders: edges.map((e) => mapAdminOrderNode(e.node)),
  };
}
