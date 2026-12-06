import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  LifeBuoy,
  Sparkles,
  X,
} from 'lucide-react';
import type { DiscountCode, Order, Product } from '../types/saas';
import {
  diagnoseWebsiteIssueDeterministically,
  type WebsiteProblemCategory,
} from '../lib/websiteProblemDetector';

interface FloatingStoreRescueWidgetProps {
  products: Product[];
  orders: Order[];
  discounts: DiscountCode[];
  openAlertCount: number;
  onOpenFullSolver: () => void;
}

const QUICK_TOPICS: {
  id: WebsiteProblemCategory;
  label: string;
  sampleMessage: string;
  promoCode?: string;
  cartTotal?: number;
  orderNumber?: string;
}[] = [
  {
    id: 'discount',
    label: 'Promo Code Not Working',
    sampleMessage: 'My VIP15 discount code says not eligible at checkout.',
    promoCode: 'VIP15',
    cartTotal: 95,
  },
  {
    id: 'payment',
    label: 'Card / Payment Declined',
    sampleMessage: 'My Visa card keeps declining when I try to pay.',
    cartTotal: 195,
  },
  {
    id: 'checkout',
    label: 'Checkout Button Stuck',
    sampleMessage: 'The Complete Order button keeps spinning and will not load.',
    cartTotal: 195,
  },
  {
    id: 'order_tracking',
    label: 'Where Is My Order?',
    sampleMessage: 'I cannot track order #YH-1041 and it has not shipped yet.',
    orderNumber: '#YH-1041',
  },
  {
    id: 'login',
    label: 'Cannot Log In',
    sampleMessage: 'I did not receive my password reset link to sign in.',
  },
  {
    id: 'cart',
    label: 'Cart / Quantity Reset',
    sampleMessage: 'My cart items disappeared when I went to checkout.',
  },
];

export const FloatingStoreRescueWidget: React.FC<FloatingStoreRescueWidgetProps> = ({
  products,
  orders,
  discounts,
  openAlertCount,
  onOpenFullSolver,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<WebsiteProblemCategory>('discount');

  const selectedTopic =
    QUICK_TOPICS.find((t) => t.id === selectedTopicId) || QUICK_TOPICS[0];

  const diagnostic = diagnoseWebsiteIssueDeterministically({
    message: selectedTopic.sampleMessage,
    enteredDiscountCode: selectedTopic.promoCode,
    cartSubtotalUsd: selectedTopic.cartTotal,
    enteredOrderNumber: selectedTopic.orderNumber,
    discounts,
    orders,
    products,
  });

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {isOpen ? (
        <div className="w-[360px] sm:w-[400px] bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
          {/* Header */}
          <div className="p-4 bg-[#1a1a1a] dark:bg-slate-950 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-[#2563eb] flex items-center justify-center shrink-0">
                <LifeBuoy className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-blue-300">
                  24/7 STORE RESCUE ASSISTANT
                </span>
                <h3 className="text-xs font-semibold truncate">
                  Need help completing your purchase?
                </h3>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close 24/7 Rescue Assistant"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto">
            <p className="text-xs text-[#555555] dark:text-slate-300 leading-relaxed">
              Pick what you need help with below for an instant step-by-step fix, or open the full rescue console to chat with AI &amp; alert an admin immediately.
            </p>

            {/* Quick Topic Selector */}
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_TOPICS.map((topic) => {
                const active = topic.id === selectedTopicId;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopicId(topic.id)}
                    className={`px-2.5 py-2 rounded-md border text-left text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white border-[#1a1a1a] dark:border-[#2563eb]'
                        : 'bg-[#f8f9fa] dark:bg-slate-950 text-[#1a1a1a] dark:text-slate-200 border-[#e5e7eb] dark:border-slate-800 hover:border-[#2563eb]'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>

            {/* Instant Explanation & Steps */}
            <div className="p-3 rounded-md bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase text-[#2563eb] font-semibold">
                  {diagnostic.categoryLabel}
                </span>
                {!diagnostic.requiresImmediateAdminAlert ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    Fast Self-Fix
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-3 h-3" />
                    Priority Support
                  </span>
                )}
              </div>

              <p className="text-xs font-medium text-[#1a1a1a] dark:text-white leading-relaxed">
                {diagnostic.detectedIssueTitle}
              </p>

              <p className="text-[11px] text-[#555555] dark:text-slate-300 leading-relaxed">
                {diagnostic.customerFriendlySummary}
              </p>

              <ol className="space-y-1.5 pt-1">
                {diagnostic.suggestedSteps.slice(0, 3).map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[11px] text-[#1a1a1a] dark:text-slate-200"
                  >
                    <span className="w-4 h-4 rounded-full bg-[#2563eb] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Open Full AI Solver / Ticket Creator */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenFullSolver();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open Full 24/7 Problem Solver &amp; Support Ticket
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Store Help Desk"
          className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold shadow-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <LifeBuoy className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
          <span className="hidden sm:inline">Store Help Desk</span>
          {openAlertCount > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold">
              <BellRing className="w-2.5 h-2.5" />
              {openAlertCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
};
