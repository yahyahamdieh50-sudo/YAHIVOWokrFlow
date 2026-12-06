import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeShopifyDomain } from './crypto.ts';
import {
  buildSnapchatAuthUrl,
  exchangeSnapchatCode,
  getSnapchatRedirectUri,
} from './snapchatOAuth.ts';

test('normalizeShopifyDomain normalizes official Shopify Admin store URLs', () => {
  assert.equal(
    normalizeShopifyDomain('https://admin.shopify.com/store/yahivo-store?ui_locales=en&country=QA'),
    'yahivo-store.myshopify.com'
  );
  assert.equal(
    normalizeShopifyDomain('https://yahivo-store.myshopify.com/admin'),
    'yahivo-store.myshopify.com'
  );
  assert.equal(normalizeShopifyDomain('yahivo-store.myshopify.com'), 'yahivo-store.myshopify.com');
});

test('normalizeShopifyDomain rejects non-Shopify and SSRF domains', () => {
  assert.equal(normalizeShopifyDomain('https://www.yahivo.com'), null);
  assert.equal(normalizeShopifyDomain('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(normalizeShopifyDomain('https://evil.com/store/yahivo-store'), null);
  assert.equal(normalizeShopifyDomain('https://yahivo.myshopify.com.evil.com'), null);
});

test('getSnapchatRedirectUri appends /api/oauth/snapchat/callback cleanly', () => {
  const prev = process.env.APP_URL;
  try {
    process.env.APP_URL = 'https://ais-dev-example.europe-west2.run.app/';
    assert.equal(
      getSnapchatRedirectUri('http://localhost:3000'),
      'https://ais-dev-example.europe-west2.run.app/api/oauth/snapchat/callback'
    );
  } finally {
    if (prev === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prev;
  }
});

test('buildSnapchatAuthUrl builds valid Snapchat authorize URL when client ID is set', () => {
  const prevId = process.env.SNAPCHAT_CLIENT_ID;
  const prevApp = process.env.APP_URL;
  try {
    process.env.APP_URL = 'https://ais-dev-example.europe-west2.run.app';
    process.env.SNAPCHAT_CLIENT_ID = 'test-snap-client-id';
    const result = buildSnapchatAuthUrl();
    assert.equal(result.ok, true);
    assert.ok(result.url?.startsWith('https://accounts.snapchat.com/login/oauth2/authorize?'));
    const parsed = new URL(result.url!);
    assert.equal(parsed.searchParams.get('client_id'), 'test-snap-client-id');
    assert.equal(
      parsed.searchParams.get('redirect_uri'),
      'https://ais-dev-example.europe-west2.run.app/api/oauth/snapchat/callback'
    );
    assert.equal(parsed.searchParams.get('response_type'), 'code');
    assert.equal(parsed.searchParams.get('scope'), 'snapchat-marketing-api');
    assert.ok((parsed.searchParams.get('state') || '').length >= 32);
  } finally {
    if (prevId === undefined) delete process.env.SNAPCHAT_CLIENT_ID;
    else process.env.SNAPCHAT_CLIENT_ID = prevId;
    if (prevApp === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevApp;
  }
});

test('exchangeSnapchatCode rejects invalid or forged OAuth state', async () => {
  const res = await exchangeSnapchatCode({ code: 'fake-code', state: 'forged-state' });
  assert.equal(res.ok, false);
  assert.match(res.error || '', /invalid or expired/i);
});

test('getShopifyConfigStatus validates SHOPIFY_STORE_DOMAIN, Storefront, and Admin tokens', async () => {
  const { getShopifyConfigStatus } = await import('./shopifyClient.ts');
  const prevDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const prevSf = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  const prevAdm = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  try {
    process.env.SHOPIFY_STORE_DOMAIN = 'https://yahivo-store.myshopify.com';
    process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN = 'sf-token-test';
    delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;

    const partial = getShopifyConfigStatus();
    assert.equal(partial.normalizedDomain, 'yahivo-store.myshopify.com');
    assert.equal(partial.storefrontConfigured, true);
    assert.equal(partial.adminConfigured, false);
    assert.equal(partial.configured, true);
    assert.deepEqual(partial.missingEnvVars, ['SHOPIFY_ADMIN_ACCESS_TOKEN']);

    process.env.SHOPIFY_ADMIN_ACCESS_TOKEN = 'adm-token-test';
    const full = getShopifyConfigStatus();
    assert.equal(full.storefrontConfigured, true);
    assert.equal(full.adminConfigured, true);
    assert.deepEqual(full.missingEnvVars, []);
  } finally {
    if (prevDomain === undefined) delete process.env.SHOPIFY_STORE_DOMAIN;
    else process.env.SHOPIFY_STORE_DOMAIN = prevDomain;
    if (prevSf === undefined) delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
    else process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN = prevSf;
    if (prevAdm === undefined) delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    else process.env.SHOPIFY_ADMIN_ACCESS_TOKEN = prevAdm;
  }
});

test('Storefront GraphQL product, Cart shipping rates, and Admin fulfillment tracking mappers extract Shopify + Tapstitch fields accurately', async () => {
  const { mapStorefrontProductNode, mapStorefrontCart, mapAdminOrderNode } = await import(
    './shopifyClient.ts'
  );

  const mappedProduct = mapStorefrontProductNode(
    {
      id: 'gid://shopify/Product/91028374',
      title: 'Heavyweight Oversized Hoodie',
      handle: 'heavyweight-hoodie',
      description: '480gsm organic fleece',
      productType: 'Hoodies',
      totalInventory: 42,
      featuredImage: { url: 'https://cdn.shopify.com/hoodie.jpg' },
      priceRange: { minVariantPrice: { amount: '89.00', currencyCode: 'USD' } },
      variants: {
        edges: [
          {
            node: {
              id: 'gid://shopify/ProductVariant/44112233',
              title: 'Black / L',
              sku: 'TAP-HOOD-BLK-L',
              availableForSale: true,
              quantityAvailable: 20,
              price: { amount: '89.00', currencyCode: 'USD' },
              selectedOptions: [
                { name: 'Color', value: 'Black' },
                { name: 'Size', value: 'L' },
              ],
              image: { url: 'https://cdn.shopify.com/hoodie-black.jpg' },
            },
          },
        ],
      },
    },
    'yahivo-store.myshopify.com'
  );

  assert.equal(mappedProduct.id, 'shp-91028374');
  assert.equal(mappedProduct.sku, 'TAP-HOOD-BLK-L');
  assert.equal(mappedProduct.variantDetails[0].id, 'gid://shopify/ProductVariant/44112233');
  assert.equal(mappedProduct.url, 'https://yahivo-store.myshopify.com/products/heavyweight-hoodie');

  const mappedCart = mapStorefrontCart({
    id: 'gid://shopify/Cart/c1-abc',
    checkoutUrl: 'https://yahivo-store.myshopify.com/cart/c/c1-abc',
    totalQuantity: 1,
    cost: {
      subtotalAmount: { amount: '89.00', currencyCode: 'USD' },
      totalAmount: { amount: '101.00', currencyCode: 'USD' },
      totalTaxAmount: { amount: '0.00', currencyCode: 'USD' },
    },
    lines: { edges: [] },
    deliveryGroups: {
      edges: [
        {
          node: {
            id: 'gid://shopify/CartDeliveryGroup/1',
            selectedDeliveryOption: {
              handle: 'tapstitch-std',
              title: 'Tapstitch Standard POD Shipping',
              description: '5-8 business days',
              code: 'TAP_STD',
              deliveryMethodType: 'SHIPPING',
              estimatedCost: { amount: '12.00', currencyCode: 'USD' },
            },
            deliveryOptions: [
              {
                handle: 'tapstitch-std',
                title: 'Tapstitch Standard POD Shipping',
                description: '5-8 business days',
                code: 'TAP_STD',
                deliveryMethodType: 'SHIPPING',
                estimatedCost: { amount: '12.00', currencyCode: 'USD' },
              },
            ],
          },
        },
      ],
    },
  });

  assert.equal(mappedCart.checkoutUrl, 'https://yahivo-store.myshopify.com/cart/c/c1-abc');
  assert.equal(mappedCart.deliveryGroups[0].deliveryOptions[0].estimatedCost, 12);
  assert.equal(
    mappedCart.deliveryGroups[0].deliveryOptions[0].title,
    'Tapstitch Standard POD Shipping'
  );

  const mappedOrder = mapAdminOrderNode({
    id: 'gid://shopify/Order/55001122',
    name: '#1099',
    createdAt: '2026-12-01T10:00:00Z',
    displayFinancialStatus: 'PAID',
    displayFulfillmentStatus: 'FULFILLED',
    totalPriceSet: { shopMoney: { amount: '101.00', currencyCode: 'USD' } },
    subtotalPriceSet: { shopMoney: { amount: '89.00', currencyCode: 'USD' } },
    totalShippingPriceSet: { shopMoney: { amount: '12.00', currencyCode: 'USD' } },
    totalRefundedSet: { shopMoney: { amount: '0.00', currencyCode: 'USD' } },
    shippingAddress: { country: 'Qatar', countryCode: 'QA' },
    shippingLines: { edges: [{ node: { title: 'Tapstitch Standard POD Shipping' } }] },
    lineItems: { edges: [{ node: { title: 'Heavyweight Oversized Hoodie', sku: 'TAP-HOOD-BLK-L', quantity: 1, originalUnitPriceSet: { shopMoney: { amount: '89.00' } } } }] },
    fulfillments: [
      {
        id: 'gid://shopify/Fulfillment/778899',
        status: 'SUCCESS',
        createdAt: '2026-12-01T12:00:00Z',
        inTransitAt: '2026-12-01T13:00:00Z',
        deliveredAt: null,
        trackingInfo: [
          {
            company: 'DHL Express (Tapstitch)',
            number: 'DHL9988776655',
            url: 'https://www.dhl.com/en/express/tracking.html?AWB=DHL9988776655',
          },
        ],
      },
    ],
  });

  assert.equal(mappedOrder.orderNumber, '#1099');
  assert.equal(mappedOrder.financialStatus, 'paid');
  assert.equal(mappedOrder.fulfillmentStatus, 'in_transit');
  assert.equal(mappedOrder.trackingCode, 'DHL9988776655');
  assert.equal(mappedOrder.trackingCarrier, 'DHL Express (Tapstitch)');
  assert.equal(mappedOrder.shippingCost, 12);
});

