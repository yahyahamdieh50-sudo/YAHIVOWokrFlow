/**
 * Pure website problem detection, store diagnostic checks (login, checkout, payment,
 * discount, cart, product, order tracking), and support ticket escalation helpers.
 */

export type WebsiteProblemCategory =
  | 'login'
  | 'checkout'
  | 'payment'
  | 'discount'
  | 'cart'
  | 'product'
  | 'order_tracking'
  | 'general_complaint';

export interface DiagnosticDiscountInput {
  code: string;
  active: boolean;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  minOrderUsd: number;
  expiresAt: string;
}

export interface DiagnosticOrderInput {
  orderNumber: string;
  customerEmail: string;
  fulfillmentStatus: 'fulfilled' | 'in_transit' | 'unfulfilled' | 'delayed' | 'cancelled';
  financialStatus: 'paid' | 'refunded' | 'partially_refunded' | 'pending';
  trackingCode?: string;
  total: number;
}

export interface DiagnosticProductInput {
  id: string;
  title: string;
  sku: string;
  price: number;
  inventory: number;
  variants: string[];
}

export interface AutoDiagnosticFinding {
  category: WebsiteProblemCategory;
  categoryLabel: string;
  detectedIssueTitle: string;
  technicalFinding: string;
  customerFriendlySummary: string;
  suggestedSteps: string[];
  requiresImmediateAdminAlert: boolean;
  recommendedQuickAction:
    | 'apply_working_discount'
    | 'refresh_checkout_session'
    | 'reset_login_popup'
    | 'verify_order_tracking'
    | 'check_product_stock'
    | 'escalate_to_admin';
}

const CATEGORY_LABELS: Record<WebsiteProblemCategory, string> = {
  login: 'Login & Account Access',
  checkout: 'Checkout & Shipping Form',
  payment: 'Payment & Card Processing',
  discount: 'Discount & Promo Code',
  cart: 'Shopping Cart & Totals',
  product: 'Product, Stock & Sizing',
  order_tracking: 'Order Tracking & Delivery',
  general_complaint: 'Customer Care & Complaint',
};

export function getProblemCategoryLabel(category: WebsiteProblemCategory): string {
  return CATEGORY_LABELS[category] || CATEGORY_LABELS.general_complaint;
}

export function detectProblemCategoryFromText(rawMessage: string): WebsiteProblemCategory {
  const text = (rawMessage || '').toLowerCase();

  if (/\b(login|log in|sign in|signin|password|otp|2fa|account locked|google auth|verification code)\b/.test(text)) {
    return 'login';
  }
  if (/\b(discount|promo|coupon|voucher|code|welcome10|vip25|eid15)\b/.test(text)) {
    return 'discount';
  }
  if (/\b(payment|card declined|credit card|debit|apple pay|stripe|charged twice|double charged|3d secure|billing error)\b/.test(text)) {
    return 'payment';
  }
  if (/\b(track|tracking|where is my order|order status|shipment|delivery delay|dhl|aramex|not arrived|yh-\d+)\b/.test(text)) {
    return 'order_tracking';
  }
  if (/\b(checkout|shipping address|postal code|delivery rate|shipping option|place order button|stuck at checkout)\b/.test(text)) {
    return 'checkout';
  }
  if (/\b(cart|basket|remove item|quantity|cart empty|items disappeared|subtotal)\b/.test(text)) {
    return 'cart';
  }
  if (/\b(out of stock|size|variant|damaged|broken|defective|strap|flacon|weekender|watch|material|authentic)\b/.test(text)) {
    return 'product';
  }
  return 'general_complaint';
}

export function diagnoseWebsiteIssueDeterministically(params: {
  message: string;
  enteredDiscountCode?: string;
  cartSubtotalUsd?: number;
  enteredOrderNumber?: string;
  customerEmail?: string;
  discounts?: DiagnosticDiscountInput[];
  orders?: DiagnosticOrderInput[];
  products?: DiagnosticProductInput[];
}): AutoDiagnosticFinding {
  const category = detectProblemCategoryFromText(
    `${params.message} ${params.enteredDiscountCode || ''} ${params.enteredOrderNumber || ''}`
  );
  const label = getProblemCategoryLabel(category);
  const discounts = params.discounts || [];
  const orders = params.orders || [];
  const products = params.products || [];

  // 1. Discount Code Automatic Inspection
  if (category === 'discount' || params.enteredDiscountCode) {
    const codeMatch =
      params.enteredDiscountCode?.trim().toUpperCase() ||
      params.message.match(/\b([A-Z0-9]{4,16})\b/i)?.[1]?.toUpperCase();
    const found = codeMatch
      ? discounts.find((d) => d.code.toUpperCase() === codeMatch)
      : undefined;
    const activeDiscounts = discounts.filter((d) => d.active);
    const subtotal = typeof params.cartSubtotalUsd === 'number' ? params.cartSubtotalUsd : 165;

    if (found && !found.active) {
      return {
        category: 'discount',
        categoryLabel: label,
        detectedIssueTitle: `Promo code "${found.code}" is currently inactive`,
        technicalFinding: `Discount record ${found.code} has active=false in store promotions.`,
        customerFriendlySummary: `We checked your code "${found.code}" right away—that promotion has ended, so checkout could not apply it.`,
        suggestedSteps: [
          `Remove "${found.code}" from the promo box at checkout.`,
          activeDiscounts.length > 0
            ? `Use active code "${activeDiscounts[0].code}" (${activeDiscounts[0].type === 'percentage' ? `${activeDiscounts[0].value}% off` : `$${activeDiscounts[0].value} off`} on orders over $${activeDiscounts[0].minOrderUsd}).`
            : 'Check our active banner offers on the store page.',
          'Click "Apply" and verify the green discount line appears before paying.',
        ],
        requiresImmediateAdminAlert: false,
        recommendedQuickAction: 'apply_working_discount',
      };
    }

    if (found && found.active && subtotal < found.minOrderUsd) {
      const shortfall = Number((found.minOrderUsd - subtotal).toFixed(2));
      return {
        category: 'discount',
        categoryLabel: label,
        detectedIssueTitle: `Cart subtotal ($${subtotal.toFixed(2)}) is $${shortfall.toFixed(2)} below "${found.code}" minimum`,
        technicalFinding: `Code ${found.code} is active but requires minOrderUsd=$${found.minOrderUsd} (current cart=$${subtotal}).`,
        customerFriendlySummary: `Your code "${found.code}" is valid, but it requires a minimum order of $${found.minOrderUsd}. You are just $${shortfall.toFixed(2)} away!`,
        suggestedSteps: [
          `Keep "${found.code}" saved—it is active and working.`,
          `Add $${shortfall.toFixed(2)} more to your cart (or switch to a lower-minimum code like "${activeDiscounts.find((d) => d.minOrderUsd <= subtotal)?.code || 'WELCOME10'}").`,
          'Re-enter the code at checkout to see your instant savings.',
        ],
        requiresImmediateAdminAlert: false,
        recommendedQuickAction: 'apply_working_discount',
      };
    }

    return {
      category: 'discount',
      categoryLabel: label,
      detectedIssueTitle: codeMatch ? `Code "${codeMatch}" was not recognized` : 'Discount code validation issue',
      technicalFinding: `No matching active coupon found for input "${codeMatch || 'unspecified'}".`,
      customerFriendlySummary:
        'Discount codes can fail if there is an extra space or if two offers are combined on the same order.',
      suggestedSteps: [
        'Type the code in uppercase without spaces before or after.',
        activeDiscounts.length > 0
          ? `Try our verified active code "${activeDiscounts[0].code}" (min order $${activeDiscounts[0].minOrderUsd}).`
          : 'Make sure only one promo code is applied per order.',
        'If a promised VIP code still fails, click "Create Support Ticket" below and we will send you a fresh code immediately.',
      ],
      requiresImmediateAdminAlert: false,
      recommendedQuickAction: 'apply_working_discount',
    };
  }

  // 2. Order Tracking Automatic Inspection
  if (category === 'order_tracking' || params.enteredOrderNumber) {
    const orderToken =
      params.enteredOrderNumber?.trim() ||
      params.message.match(/#?(YH-\d+|\d{4,6})/i)?.[0]?.replace(/^#/, '');
    const matchedOrder = orderToken
      ? orders.find(
          (o) =>
            o.orderNumber.replace(/^#/, '').toLowerCase() === orderToken.toLowerCase()
        )
      : undefined;

    if (matchedOrder) {
      const isDelayed = matchedOrder.fulfillmentStatus === 'delayed';
      return {
        category: 'order_tracking',
        categoryLabel: label,
        detectedIssueTitle: `Order ${matchedOrder.orderNumber} status: ${matchedOrder.fulfillmentStatus.replace(/_/g, ' ').toUpperCase()}`,
        technicalFinding: `Found order ${matchedOrder.orderNumber} (${matchedOrder.financialStatus}, fulfillment=${matchedOrder.fulfillmentStatus}, tracking=${matchedOrder.trackingCode || 'pending'}).`,
        customerFriendlySummary: isDelayed
          ? `We located your order ${matchedOrder.orderNumber}. The carrier reported a transit delay—we are flagging our fulfillment team right now so you don't have to wait.`
          : `Good news! We found order ${matchedOrder.orderNumber}. Its current status is "${matchedOrder.fulfillmentStatus.replace(/_/g, ' ')}"${matchedOrder.trackingCode ? ` with tracking number ${matchedOrder.trackingCode}` : ''}.`,
        suggestedSteps: [
          matchedOrder.trackingCode
            ? `Use tracking code ${matchedOrder.trackingCode} on the courier tracking portal for live GPS scans.`
            : 'Your parcel is being prepared at our fulfillment center; tracking activates as soon as the courier scans the label.',
          'Check your email and WhatsApp for automated dispatch notifications.',
          isDelayed
            ? 'Because this shipment is marked delayed, let us open a priority ticket below so our admin team can expedite it for you immediately.'
            : 'Need to update your delivery phone or address notes? Let us know below.',
        ],
        requiresImmediateAdminAlert: isDelayed,
        recommendedQuickAction: isDelayed ? 'escalate_to_admin' : 'verify_order_tracking',
      };
    }

    return {
      category: 'order_tracking',
      categoryLabel: label,
      detectedIssueTitle: 'Order lookup needs order number & matching checkout email',
      technicalFinding: `Order token "${orderToken || 'none'}" not matched in current workspace cache.`,
      customerFriendlySummary:
        'We want to check your exact parcel status right away while keeping your delivery details private and secure.',
      suggestedSteps: [
        'Enter your Order Number (for example, #YH-1042) and the email address used at checkout.',
        'Check your spam/promotions folder for the subject line "YAHIVO Order Confirmation".',
        'If you did not receive a confirmation email after paying, submit a quick ticket below and our admin will verify your payment within minutes.',
      ],
      requiresImmediateAdminAlert: false,
      recommendedQuickAction: 'verify_order_tracking',
    };
  }

  // 3. Payment Failure / Double-Charge Inspection
  if (category === 'payment') {
    const isDoubleCharge = /\b(twice|double|charged but no order|took my money|refund)\b/i.test(params.message);
    return {
      category: 'payment',
      categoryLabel: label,
      detectedIssueTitle: isDoubleCharge
        ? 'Urgent Payment Hold / Duplicate Charge Investigation'
        : 'Payment Authorization or 3D Secure Verification Blocked',
      technicalFinding: isDoubleCharge
        ? 'Customer reported potential duplicate authorization or missing order after capture.'
        : 'Checkout payment step interrupted (common causes: 3DS popup blocked, billing ZIP mismatch, or cross-border card limit).',
      customerFriendlySummary: isDoubleCharge
        ? 'Please don’t worry—your money is safe. When a checkout retries, banks sometimes show a temporary pending hold that drops off automatically, and we will verify your exact transaction right now.'
        : 'Card declines usually happen when your bank’s 3D Secure verification popup is blocked by the browser or the billing address doesn’t match your card statement.',
      suggestedSteps: [
        'Do not click "Pay" repeatedly—Wait 30 seconds to avoid duplicate bank holds.',
        'Ensure pop-ups are allowed for this site so your bank’s 3D Secure / OTP screen can appear.',
        'Verify that your billing postal code matches the address registered with your bank, or switch to Apple Pay / alternative card.',
      ],
      requiresImmediateAdminAlert: isDoubleCharge,
      recommendedQuickAction: isDoubleCharge ? 'escalate_to_admin' : 'refresh_checkout_session',
    };
  }

  // 4. Login & Authentication Inspection
  if (category === 'login') {
    return {
      category: 'login',
      categoryLabel: label,
      detectedIssueTitle: 'Sign-In Popup or Session Cookie Blocked',
      technicalFinding: 'Browser popup blocker or third-party cookie restriction prevented OAuth/session completion.',
      customerFriendlySummary:
        'We can get you signed back in quickly! Most login issues happen when a browser blocks the Google sign-in window or holds onto an expired session.',
      suggestedSteps: [
        'Allow pop-up windows for this site in your browser address bar, then click "Sign In with Google" again.',
        'If you are using private/incognito browsing, enable cookies for firebaseapp.com and yahivo.com.',
        'You can also continue shopping and checking out as a Guest without losing any items in your cart.',
      ],
      requiresImmediateAdminAlert: false,
      recommendedQuickAction: 'reset_login_popup',
    };
  }

  // 5. Checkout & Shipping Form Inspection
  if (category === 'checkout') {
    return {
      category: 'checkout',
      categoryLabel: label,
      detectedIssueTitle: 'Checkout Address or Shipping Rate Calculation Blocker',
      technicalFinding: 'Shipping rate calculation requires complete country, city, and phone number in international format.',
      customerFriendlySummary:
        'Let’s get your checkout moving smoothly. The "Continue to Payment" button stays locked until a valid delivery phone number and shipping speed are selected.',
      suggestedSteps: [
        'Make sure all required fields—including City, Postal Code (use 00000 for UAE/GCC if your street has no postal code), and Mobile Phone—are filled in.',
        'Select one of the available DHL or Standard Courier shipping options that appear after entering your city.',
        'Click "Refresh Checkout Session" below if the shipping rates spinner stays stuck for more than 5 seconds.',
      ],
      requiresImmediateAdminAlert: false,
      recommendedQuickAction: 'refresh_checkout_session',
    };
  }

  // 6. Shopping Cart Inspection
  if (category === 'cart') {
    return {
      category: 'cart',
      categoryLabel: label,
      detectedIssueTitle: 'Shopping Cart Sync or Stock Limit Adjustment',
      technicalFinding: 'Cart state out of sync with live variant inventory or browser localStorage.',
      customerFriendlySummary:
        'If your cart total looks off or an item quantity won’t increase, it usually means that item has limited stock left in our warehouse.',
      suggestedSteps: [
        'Refresh your cart drawer to sync live warehouse inventory counts.',
        'Check if a low-stock item (such as Amber Oud Extrait with only 4 units remaining) reached its maximum available quantity.',
        'Re-add the item from the product page if your browser cleared your saved cart tab.',
      ],
      requiresImmediateAdminAlert: false,
      recommendedQuickAction: 'check_product_stock',
    };
  }

  // 7. Product / Stock / Defect Complaint Inspection
  if (category === 'product') {
    const isDefect = /\b(damaged|broken|defective|leaking|scratched|wrong item|complaint)\b/i.test(params.message);
    const lowStockNames = products
      .filter((p) => p.inventory <= 5)
      .map((p) => `${p.title} (${p.inventory} left)`);

    return {
      category: 'product',
      categoryLabel: label,
      detectedIssueTitle: isDefect
        ? 'Damaged or Defective Product Replacement Priority Care'
        : 'Live Product Availability & Specification Check',
      technicalFinding: isDefect
        ? 'Customer reported physical product defect requiring priority replacement/refund ticket.'
        : `Catalog verified (${products.length} active products; low stock: ${lowStockNames.join(', ') || 'none'}).`,
      customerFriendlySummary: isDefect
        ? 'We are truly sorry your item arrived anything less than perfect. You are covered by our 14-day replacement guarantee, and we will prioritize a free exchange or refund for you right away.'
        : 'All YAHIVO pieces are crafted in full-grain leather, 316L brushed steel, and extrait-grade fragrance oils with live stock counts shown on every card.',
      suggestedSteps: isDefect
        ? [
            'Keep your order number handy (and snap a quick photo of the item if possible).',
            'Click "Create Priority Ticket & Alert Admin" below so our store manager receives an immediate alert.',
            'We will email your prepaid DHL return label and dispatch your replacement first thing.',
          ]
        : [
            'Select your preferred finish or size variant on the product card to see exact unit availability.',
            'Use the 3D Product Showroom tab to inspect materials and dimensions from every angle.',
            'Add to cart now to reserve low-stock items during checkout.',
          ],
      requiresImmediateAdminAlert: isDefect,
      recommendedQuickAction: isDefect ? 'escalate_to_admin' : 'check_product_stock',
    };
  }

  // 8. General Customer Complaint or Unclassified Blocker
  const soundsUrgent = /\b(angry|frustrated|terrible|worst|urgent|manager|human|help me|still not working|broken)\b/i.test(
    params.message
  );
  return {
    category: 'general_complaint',
    categoryLabel: label,
    detectedIssueTitle: soundsUrgent
      ? 'Priority Customer Escalation & Human Concierge Request'
      : 'Step-by-Step Shopping Concierge Assistance',
    technicalFinding: soundsUrgent
      ? 'High customer frustration or explicit request for human manager intervention.'
      : 'General store inquiry routed to friendly step-by-step shopping assistant.',
    customerFriendlySummary:
      'We are right here with you 24/7 to make sure your shopping experience is easy, comfortable, and stress-free.',
    suggestedSteps: [
      'Tell us which page or step is giving you trouble (Login, Cart, Discount Code, Checkout, Payment, or Order Tracking).',
      'Follow the guided step-by-step fix or use our one-click diagnostic buttons.',
      'If the issue still isn’t solved, submit your contact details below and we will alert the store admin immediately.',
    ],
    requiresImmediateAdminAlert: soundsUrgent,
    recommendedQuickAction: soundsUrgent ? 'escalate_to_admin' : 'refresh_checkout_session',
  };
}

export function shouldEscalateToAdminTicket(params: {
  finding: AutoDiagnosticFinding;
  customerMarkedUnresolved?: boolean;
  decisionEscalationProbability?: number;
  decisionFrustrationScore?: number;
}): {
  shouldEscalate: boolean;
  priority: 'normal' | 'high' | 'urgent';
  reason: string;
} {
  const prob = params.decisionEscalationProbability ?? 0;
  const frustration = params.decisionFrustrationScore ?? 1;

  if (params.customerMarkedUnresolved) {
    return {
      shouldEscalate: true,
      priority: 'urgent',
      reason: 'Customer reported that automated troubleshooting did not resolve their issue.',
    };
  }
  if (params.finding.requiresImmediateAdminAlert || prob >= 0.65 || frustration >= 3.2) {
    return {
      shouldEscalate: true,
      priority: prob >= 0.8 || frustration >= 3.6 ? 'urgent' : 'high',
      reason: `High-priority ${params.finding.categoryLabel} issue detected (escalation confidence ${Math.round(Math.max(prob, 0.7) * 100)}%).`,
    };
  }
  return {
    shouldEscalate: false,
    priority: 'normal',
    reason: 'Issue can be resolved immediately with guided step-by-step customer actions.',
  };
}

export interface SupportTicketRecord {
  id: string;
  ticketNumber: string;
  createdAt: string;
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'normal' | 'high' | 'urgent';
  category: WebsiteProblemCategory;
  categoryLabel: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderNumber: string;
  problemSummary: string;
  detectedRootCause: string;
  stepsAttempted: string[];
  adminAlertSent: boolean;
  adminAlertMessage: string;
  resolutionNote?: string;
}

export function buildSupportTicketRecord(params: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderNumber?: string;
  category: WebsiteProblemCategory;
  priority?: 'normal' | 'high' | 'urgent';
  problemSummary: string;
  detectedRootCause: string;
  stepsAttempted?: string[];
  nowIso?: string;
  sequenceNumber?: number;
}): SupportTicketRecord {
  const cleanName = params.customerName.trim() || 'Valued Shopper';
  const cleanEmail = params.customerEmail.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('A valid customer email address is required to create a support ticket.');
  }
  const cleanSummary = params.problemSummary.trim();
  if (cleanSummary.length < 5) {
    throw new Error('Please describe the problem briefly so our admin can help right away.');
  }

  const seq = params.sequenceNumber ?? Math.floor(1000 + Math.random() * 9000);
  const ticketNumber = `TKT-${seq}`;
  const categoryLabel = getProblemCategoryLabel(params.category);
  const priority = params.priority || 'high';
  const nowIso = params.nowIso || new Date().toISOString();

  return {
    id: `ticket-${seq}-${Date.now().toString(36)}`,
    ticketNumber,
    createdAt: nowIso,
    status: 'open',
    priority,
    category: params.category,
    categoryLabel,
    customerName: cleanName,
    customerEmail: cleanEmail,
    customerPhone: (params.customerPhone || '').trim() || 'Not provided',
    orderNumber: (params.orderNumber || '').trim() || 'N/A',
    problemSummary: cleanSummary,
    detectedRootCause: params.detectedRootCause.trim() || `${categoryLabel} blocker identified by AI Rescue Assistant.`,
    stepsAttempted:
      Array.isArray(params.stepsAttempted) && params.stepsAttempted.length > 0
        ? params.stepsAttempted
        : ['Automated AI website diagnostic scan completed'],
    adminAlertSent: true,
    adminAlertMessage: `[ADMIN ALERT · ${priority.toUpperCase()}] ${ticketNumber}: ${cleanName} (${cleanEmail}) hit a ${categoryLabel} issue — "${cleanSummary.slice(0, 120)}"`,
  };
}
