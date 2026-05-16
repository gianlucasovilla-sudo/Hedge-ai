import React from 'react';

type BadgeVariant = 'recommended' | 'active' | 'alternative' | 'balanced' | 'aggressive' | 'defensive' | 'live' | 'warning' | 'info' | 'default';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantMap: Record<BadgeVariant, string> = {
  recommended: 'badge badge-recommended',
  active: 'badge badge-active',
  alternative: 'badge badge-alternative',
  balanced: 'badge badge-balanced',
  aggressive: 'badge badge-aggressive',
  defensive: 'badge badge-defensive',
  live: 'badge badge-live',
  warning: 'badge badge-warning',
  info: 'badge badge-info',
  default: 'badge',
};

export const Badge: React.FC<BadgeProps> = ({ variant = 'default', children, className = '' }) => {
  return <span className={[variantMap[variant], className].filter(Boolean).join(' ')}>{children}</span>;
};
