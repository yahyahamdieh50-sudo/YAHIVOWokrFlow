# Qantara Commerce OS

A production-ready, multi-tenant AI-powered e-commerce management SaaS platform built with React, TypeScript, Tailwind CSS, Express (`server.ts`), Firebase Authentication & Firestore, Stripe Billing, and a modular server-side AI provider router (Google Gemini, OpenAI, and Anthropic Claude).

Pre-loaded with a clearly labeled demonstration workspace for **www.yahivo.com**, while supporting live Shopify Admin API synchronization and independent multi-tenant business workspaces.

## Key Capabilities

1. **Integration Center (13 Platforms)**: Honest live connection verification for Shopify, WhatsApp Business Cloud API, Instagram Business, Facebook Business, Facebook Messenger, Meta Ads Manager, Snapchat Business & Marketing API, Website Live Chat Widget, Google Analytics 4, OpenAI, Anthropic Claude, Google Gemini, and Stripe.
2. **AI Customer Service Agent & Unified Inbox**: Catalog-grounded bilingual (Arabic RTL & English) replies across WhatsApp, Instagram, Messenger, and Website Chat with Manual, Hybrid, and Automatic operating modes, order verification checks, sentiment/intent analysis, and instant human takeover.
3. **AI Advertising Studio & Human Approval Pipeline**: Generates product campaigns, Reels scripts, Facebook/Snapchat copy, and A/B test variations directly from Shopify product data. Enforces `Draft → AI Generation → Preview → Human Review → Approved → Scheduled → Monitoring` with mandatory human confirmation before spending budget.
4. **Visual Marketing Automation**: 13 workflow templates (abandoned cart, welcome, order/shipping/delivery confirmations, reviews, VIP offers, restock alerts, reactivation, seasonal) honoring customer opt-outs and WhatsApp 24-hour customer service windows.
5. **Shopify Store Management**: Products, variants, inventory alerts, AI SEO copy generation, orders, refund/cancellation confirmation gates, customer segmentation, and promotional discount codes.
6. **Executive Analytics & AI Business Consultant**: Reconciles revenue, refunds, known COGS, shipping, payment fees, and ad spend while explicitly flagging missing cost inputs rather than presenting incomplete figures as confirmed profit.
7. **Subscription Billing & Super Admin Console**: Starter ($19.99/mo), Professional ($49.99/mo), and Business ($99.99/mo) tiers with 7-day free trials, Stripe Checkout & Billing Portal integration, AI usage credit caps, 6-role RBAC, and runtime feature flags.

## Environment Variables

Copy `.env.example` to `.env` (or configure in **Settings > Secrets** / Vercel Project Environment Variables):

- `GEMINI_API_KEY`: Server-side Google Gemini API key
- `OPENAI_API_KEY`: Optional server-side OpenAI API key
- `ANTHROPIC_API_KEY`: Optional server-side Anthropic API key
- `CREDENTIAL_ENCRYPTION_KEY`: 32+ char key for AES-256-GCM credential encryption
- `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_ADMIN_ACCESS_TOKEN`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_WEBHOOK_SECRET`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_*` price IDs
- `META_APP_ID`, `META_APP_SECRET`, `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, `META_WEBHOOK_VERIFY_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_ACCESS_TOKEN`
- `SNAPCHAT_CLIENT_ID`, `SNAPCHAT_CLIENT_SECRET`, `SNAPCHAT_ACCESS_TOKEN`, `SNAPCHAT_AD_ACCOUNT_ID`
- `GA4_PROPERTY_ID`, `GA4_MEASUREMENT_ID`, `GA4_API_SECRET`

## Local Development & Testing

```bash
npm install
npm run dev       # Starts Express + Vite middleware on http://localhost:3000
npm run lint      # TypeScript type-check
npm run lint:rules # ESLint security audit for firestore.rules
npx tsx --test src/lib/*.test.ts firestore.rules.test.ts
npm run build     # Production Vite bundle
npm start         # Production Express server
```
