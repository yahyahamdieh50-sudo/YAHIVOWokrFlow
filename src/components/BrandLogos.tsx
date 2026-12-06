import React, { useId } from 'react';

export type PlatformLogoId =
  | 'shopify'
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'facebook_business'
  | 'messenger'
  | 'meta'
  | 'meta_ads'
  | 'snapchat'
  | 'webchat'
  | 'google_analytics'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'stripe'
  | 'email'
  | 'multi';

interface PlatformLogoProps {
  id: PlatformLogoId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  withTile?: boolean;
  className?: string;
}

const ICON_SIZES: Record<NonNullable<PlatformLogoProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

const TILE_SIZES: Record<NonNullable<PlatformLogoProps['size']>, string> = {
  xs: 'w-5 h-5 rounded',
  sm: 'w-7 h-7 rounded-md',
  md: 'w-9 h-9 rounded-lg',
  lg: 'w-11 h-11 rounded-xl',
};

const TILE_BG: Record<PlatformLogoId, string> = {
  shopify: 'bg-[#95BF47]/15 dark:bg-[#95BF47]/20 border-[#95BF47]/30',
  whatsapp: 'bg-[#25D366]/15 dark:bg-[#25D366]/20 border-[#25D366]/30',
  instagram: 'bg-pink-500/10 dark:bg-pink-500/15 border-pink-500/25',
  facebook: 'bg-[#1877F2]/12 dark:bg-[#1877F2]/20 border-[#1877F2]/25',
  facebook_business: 'bg-[#1877F2]/12 dark:bg-[#1877F2]/20 border-[#1877F2]/25',
  messenger: 'bg-[#0084FF]/12 dark:bg-[#0084FF]/20 border-[#0084FF]/25',
  meta: 'bg-[#0081FB]/12 dark:bg-[#0081FB]/20 border-[#0081FB]/25',
  meta_ads: 'bg-[#0081FB]/12 dark:bg-[#0081FB]/20 border-[#0081FB]/25',
  snapchat: 'bg-[#FFFC00] border-amber-300 dark:border-amber-400',
  webchat: 'bg-blue-600/12 dark:bg-blue-500/20 border-blue-500/25',
  google_analytics: 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/30',
  gemini: 'bg-indigo-500/12 dark:bg-indigo-500/20 border-indigo-500/25',
  openai: 'bg-emerald-500/12 dark:bg-emerald-500/20 border-emerald-500/25',
  anthropic: 'bg-orange-500/12 dark:bg-orange-500/20 border-orange-500/25',
  stripe: 'bg-[#635BFF]/12 dark:bg-[#635BFF]/20 border-[#635BFF]/25',
  email: 'bg-slate-200/70 dark:bg-slate-800 border-slate-300 dark:border-slate-700',
  multi: 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
};

export function inferPlatformLogoId(input: string): PlatformLogoId {
  const key = input.toLowerCase();
  if (key.includes('shopify')) return 'shopify';
  if (key.includes('whatsapp')) return 'whatsapp';
  if (key.includes('instagram') || key === 'ig') return 'instagram';
  if (key.includes('messenger')) return 'messenger';
  if (key.includes('facebook')) return 'facebook_business';
  if (key.includes('meta')) return 'meta_ads';
  if (key.includes('snap')) return 'snapchat';
  if (key.includes('widget') || key.includes('webchat') || key.includes('website')) return 'webchat';
  if (key.includes('analytics') || key.includes('ga4')) return 'google_analytics';
  if (key.includes('gemini')) return 'gemini';
  if (key.includes('openai') || key.includes('chatgpt')) return 'openai';
  if (key.includes('anthropic') || key.includes('claude')) return 'anthropic';
  if (key.includes('stripe')) return 'stripe';
  if (key.includes('email') || key.includes('mail')) return 'email';
  return 'multi';
}

export const PlatformLogo: React.FC<PlatformLogoProps> = ({
  id,
  size = 'md',
  withTile = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const iconCls = `${ICON_SIZES[size]} shrink-0 ${withTile ? '' : className}`;

  const renderSvg = () => {
    switch (id) {
      case 'shopify':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <path
              d="M17.8 5.6c-.1-.2-.3-.3-.5-.3h-1.8c-.3-1.4-1.3-2.5-2.7-2.5-.3 0-.6.1-.8.2-.5-.4-1.1-.6-1.8-.6-1.7 0-2.9 1.5-3.2 2.9H5.2c-.3 0-.5.2-.5.5L3.3 19.6c0 .3.2.6.5.7l11.6 1.9c.1 0 .2 0 .3 0l4.6-1c.3-.1.5-.3.4-.6L17.8 5.6z"
              fill="#95BF47"
            />
            <path
              d="M17.3 5.3h-1.8c-.1-.6-.4-1.2-.8-1.6v18.5l4.6-1c.3-.1.5-.3.4-.6L17.8 5.6c-.1-.2-.3-.3-.5-.3z"
              fill="#5E8E3E"
            />
            <path
              d="M12.2 10.6c-.5-.2-1-.3-1.4-.3-.9 0-1.4.4-1.4 1 0 .7.6 1 1.4 1.3 1.2.4 2 1 2 2.2 0 1.4-1.1 2.4-2.8 2.4-.9 0-1.8-.2-2.4-.6l.4-1.3c.6.3 1.2.5 1.9.5.7 0 1.2-.3 1.2-.9 0-.6-.4-.9-1.3-1.2-1.2-.4-2-1-2-2.2 0-1.3 1-2.3 2.7-2.3.8 0 1.5.2 2 .4l-.3 1z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'whatsapp':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <path
              d="M12 2a9.9 9.9 0 0 0-8.6 14.9L2 22l5.3-1.4A10 10 0 1 0 12 2z"
              fill="#25D366"
            />
            <path
              d="M17.4 14.5c-.3-.2-1.7-.8-2-.9-.3-.1-.5-.2-.7.2-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.4-2.3-1.4-.9-.8-1.5-1.7-1.6-2-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.2-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'instagram':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <defs>
              <radialGradient id={`ig-${uid}`} cx="30%" cy="107%" r="150%">
                <stop offset="0%" stopColor="#FDF497" />
                <stop offset="10%" stopColor="#FDF497" />
                <stop offset="45%" stopColor="#FD5949" />
                <stop offset="65%" stopColor="#D6249F" />
                <stop offset="95%" stopColor="#285AEB" />
              </radialGradient>
            </defs>
            <rect x="2" y="2" width="20" height="20" rx="5.5" fill={`url(#ig-${uid})`} />
            <rect
              x="5.8"
              y="5.8"
              width="12.4"
              height="12.4"
              rx="3.4"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.65"
            />
            <circle cx="12" cy="12" r="3.1" fill="none" stroke="#FFFFFF" strokeWidth="1.65" />
            <circle cx="16.1" cy="7.9" r="0.95" fill="#FFFFFF" />
          </svg>
        );

      case 'facebook':
      case 'facebook_business':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="#1877F2" />
            <path
              d="M15.4 12.8l.4-2.8h-2.6V8.2c0-.8.4-1.5 1.6-1.5H16V4.3s-1.1-.2-2.2-.2c-2.3 0-3.7 1.4-3.7 3.8V10H7.7v2.8h2.4v7.1a10.2 10.2 0 0 0 3.1 0v-7.1h2.2z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'messenger':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <defs>
              <linearGradient id={`msg-${uid}`} x1="15%" y1="90%" x2="85%" y2="10%">
                <stop offset="0%" stopColor="#0099FF" />
                <stop offset="55%" stopColor="#A033FF" />
                <stop offset="100%" stopColor="#FF5280" />
              </linearGradient>
            </defs>
            <path
              d="M12 2C6.4 2 2 6.1 2 11.4c0 2.9 1.4 5.5 3.6 7.2V22l3.3-1.8c.9.3 2 .4 3.1.4 5.6 0 10-4.1 10-9.2C22 6.1 17.6 2 12 2z"
              fill={`url(#msg-${uid})`}
            />
            <path
              d="M6.4 14.3l3.1-4.9 2.4 2.1 2.9-2.1 2.8 4.9-3.1-2-2.5 2-2.4-2-3.2 2z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'meta':
      case 'meta_ads':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <defs>
              <linearGradient id={`meta-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#0081FB" />
                <stop offset="50%" stopColor="#0064E0" />
                <stop offset="100%" stopColor="#0099FF" />
              </linearGradient>
            </defs>
            <path
              d="M7.2 7.5c-2.5 0-4.4 2.5-4.4 5.5 0 2.1 1.1 3.5 2.7 3.5 1.5 0 2.7-1.2 4.4-4.1l1.2-2c1.4-2.3 2.7-2.9 3.9-2.9 2.5 0 4.2 2.4 4.2 5.4 0 2.1-1.1 3.6-2.7 3.6-1.5 0-2.6-1.1-4.1-3.6l-.8-1.4"
              fill="none"
              stroke={`url(#meta-${uid})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'snapchat':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            {!withTile && <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#FFFC00" />}
            <path
              d="M12 4.8c-2.3 0-4 1.6-4.1 4.1 0 .6.1 1.4.2 1.9-.3.1-.7 0-1-.1-.2-.1-.5 0-.6.2-.1.3 0 .6.3.8.4.2 1 .4 1.1.7.1.3-.6 1.8-2.3 2.3-.3.1-.5.3-.4.6.1.3.7.5 1.6.7.2.1.3.5.4.8.1.2.3.3.6.3.4 0 .9-.1 1.5-.1.8 0 1.4.8 2.7.8s1.9-.8 2.7-.8c.6 0 1.1.1 1.5.1.3 0 .5-.1.6-.3.1-.3.2-.7.4-.8.9-.2 1.5-.4 1.6-.7.1-.3-.1-.5-.4-.6-1.7-.5-2.4-2-2.3-2.3.1-.3.7-.5 1.1-.7.3-.2.4-.5.3-.8-.1-.2-.4-.3-.6-.2-.3.1-.7.2-1 .1.1-.5.2-1.3.2-1.9-.1-2.5-1.8-4.1-4.1-4.1z"
              fill="#FFFFFF"
              stroke="#0F172A"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'webchat':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <rect x="2.5" y="3.5" width="19" height="14.5" rx="4" fill="#1D4ED8" />
            <path d="M7.5 17.8L5.2 21l4.8-3.2z" fill="#1D4ED8" />
            <circle cx="8.5" cy="10.8" r="1.35" fill="#FFFFFF" />
            <circle cx="12" cy="10.8" r="1.35" fill="#FFFFFF" />
            <circle cx="15.5" cy="10.8" r="1.35" fill="#FFFFFF" />
          </svg>
        );

      case 'google_analytics':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <rect x="16" y="3.5" width="4.5" height="17" rx="2.25" fill="#F9AB00" />
            <rect x="9.8" y="9.8" width="4.5" height="10.7" rx="2.25" fill="#E37400" />
            <circle cx="5.7" cy="18.2" r="2.3" fill="#E37400" />
          </svg>
        );

      case 'gemini':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <defs>
              <linearGradient id={`gem-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4285F4" />
                <stop offset="50%" stopColor="#9B72CB" />
                <stop offset="100%" stopColor="#D96570" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.2c.8 5.2 4.6 9 9.8 9.8-5.2.8-9 4.6-9.8 9.8-.8-5.2-4.6-9-9.8-9.8 5.2-.8 9-4.6 9.8-9.8z"
              fill={`url(#gem-${uid})`}
            />
          </svg>
        );

      case 'openai':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <g fill="none" stroke="#10A37F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M12 3.2a4.3 4.3 0 0 1 3.7 2.2l1.6 2.8a4.3 4.3 0 0 1-1.6 5.9" />
              <path d="M19.6 7.6a4.3 4.3 0 0 1 0 4.4L18 14.8a4.3 4.3 0 0 1-5.9 1.6" />
              <path d="M19.6 16.4a4.3 4.3 0 0 1-3.7 2.2h-3.2a4.3 4.3 0 0 1-4.3-4.3" />
              <path d="M12 20.8a4.3 4.3 0 0 1-3.7-2.2l-1.6-2.8a4.3 4.3 0 0 1 1.6-5.9" />
              <path d="M4.4 16.4a4.3 4.3 0 0 1 0-4.4L6 9.2a4.3 4.3 0 0 1 5.9-1.6" />
              <path d="M4.4 7.6a4.3 4.3 0 0 1 3.7-2.2h3.2a4.3 4.3 0 0 1 4.3 4.3" />
            </g>
          </svg>
        );

      case 'anthropic':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#D97757" />
            <path d="M8.8 17l3.3-10h1.8l3.3 10h-2l-.7-2.3H11.5L10.8 17H8.8zm3.3-4.1h1.8l-.9-3-.9 3z" fill="#FFFFFF" />
          </svg>
        );

      case 'stripe':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#635BFF" />
            <path
              d="M11.6 9.7c0-.7.6-1 1.5-1 1.3 0 2.9.4 4.1 1.1V6.1c-1.4-.5-2.7-.8-4.1-.8-3.3 0-5.6 1.8-5.6 4.7 0 4.6 6.3 3.9 6.3 5.9 0 .8-.7 1.1-1.7 1.1-1.5 0-3.4-.6-4.9-1.4v3.8c1.7.7 3.3 1 4.9 1 3.4 0 5.8-1.7 5.8-4.7 0-5-6.3-4.1-6.3-6z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'email':
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="#475569" />
            <path
              d="M4.5 7l7.5 5.4L19.5 7"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'multi':
      default:
        return (
          <svg viewBox="0 0 24 24" className={iconCls} aria-hidden="true">
            <circle cx="8" cy="8.5" r="4.2" fill="#0081FB" />
            <circle cx="16.2" cy="8.5" r="4.2" fill="#E1306C" />
            <circle cx="12" cy="15.8" r="4.2" fill="#FFFC00" stroke="#0F172A" strokeWidth="1" />
          </svg>
        );
    }
  };

  if (withTile) {
    return (
      <span
        className={`inline-flex items-center justify-center border shrink-0 ${TILE_SIZES[size]} ${TILE_BG[id]} ${className}`}
      >
        {renderSvg()}
      </span>
    );
  }

  return renderSvg();
};
