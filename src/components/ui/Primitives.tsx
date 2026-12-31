import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PRODUCT_IMAGES, type ImageKey, type OrderStage } from '../../types';

export function TazLogoMark({ className = 'w-6 h-6 text-[#1E3A34]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="22" height="22" rx="3" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3 10.5H25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M14 10.5V25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9.5 10.5L11.5 6.5H16.5L18.5 10.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-[#E5E7EB] rounded-lg ${className}`}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A34]';
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const variants = {
    primary: 'bg-[#1E3A34] text-white hover:bg-[#162B26]',
    secondary: 'bg-white text-[#111827] border border-[#D1D5DB] hover:bg-[#F9FAFB]',
    danger: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2]',
    ghost: 'text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]',
  };
  return (
    <button className={`${base} ${sizes} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-[#E5E7EB] rounded-lg max-h-[90vh] flex flex-col my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5E7EB] shrink-0">
          <div>
            <h3 className="text-lg font-semibold text-[#111827]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#6B7280]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-md hover:bg-[#F3F4F6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="text-xs font-medium text-[#374151]">{label}</span>
        {hint && <span className="text-[11px] text-[#6B7280]">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export const inputCls =
  'w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#1E3A34] focus:ring-1 focus:ring-[#1E3A34] transition-colors';

export function stageTextColor(stage: OrderStage): string {
  switch (stage) {
    case 'delivered':
    case 'ready':
      return 'text-[#15803D]';
    case 'dispatched':
    case 'finishing':
      return 'text-[#1E3A34]';
    case 'milling':
    case 'assembly':
    case 'queued':
      return 'text-[#B45309]';
    case 'cancelled':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#6B7280]';
  }
}

export function ProductThumb({
  imageKey,
  alt,
  className = 'w-11 h-9 rounded object-cover shrink-0 border border-[#E5E7EB]',
}: {
  imageKey: ImageKey;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = imageKey ? PRODUCT_IMAGES[imageKey] : '';
  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F3F4F6] text-[#9CA3AF] font-mono text-[10px] font-medium shrink-0 border border-[#E5E7EB] ${className}`}
        aria-hidden="true"
      >
        TZ
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center">
      <h3 className="text-base font-semibold text-[#111827]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#6B7280] max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#E5E7EB]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-5 py-3.5 flex items-center gap-4 animate-pulse">
          <div className="h-3.5 w-20 bg-[#E5E7EB] rounded" />
          <div className="h-3.5 flex-1 bg-[#F3F4F6] rounded" />
          <div className="h-3.5 w-24 bg-[#E5E7EB] rounded" />
          <div className="h-3.5 w-16 bg-[#F3F4F6] rounded" />
        </div>
      ))}
    </div>
  );
}
