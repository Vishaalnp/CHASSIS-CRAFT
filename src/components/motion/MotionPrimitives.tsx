import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { cn } from '../../lib/format';
import { formatINR } from '../../lib/format';

export const INDUSTRIAL_EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease: INDUSTRIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.07 },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: INDUSTRIAL_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function TactileCard({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18, ease: INDUSTRIAL_EASE }}
      onClick={onClick}
      className={cn(
        'bg-white border border-slate-200 rounded-xl shadow-[0_4px_20px_-2px_rgba(20,43,69,0.06)] transition-shadow hover:shadow-[0_10px_28px_-4px_rgba(20,43,69,0.12)]',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedINR({ value, className }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    const duration = 380;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={cn('font-mono tabular-nums', className)}>{formatINR(display)}</span>;
}

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  dark = false,
  className,
}: {
  options: SegmentedTabOption<T>[];
  value: T;
  onChange: (val: T) => void;
  layoutId: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-lg border',
        dark
          ? 'bg-[#0E2035] border-white/15'
          : 'bg-slate-100 border-slate-200',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              active
                ? dark
                  ? 'text-[#142B45]'
                  : 'text-[#142B45]'
                : dark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-[#142B45]'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.25, ease: INDUSTRIAL_EASE }}
                className={cn(
                  'absolute inset-0 rounded-md',
                  dark ? 'bg-[#F28C28]' : 'bg-white shadow-sm'
                )}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ScrollTimelineBar({
  progressPercent,
  dark = false,
}: {
  progressPercent: number;
  dark?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });

  return (
    <div
      ref={ref}
      className={cn(
        'w-full h-1.5 rounded-full overflow-hidden',
        dark ? 'bg-white/15' : 'bg-slate-200'
      )}
    >
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: inView ? Math.min(1, Math.max(0, progressPercent / 100)) : 0 }}
        transition={{ duration: 0.7, ease: INDUSTRIAL_EASE }}
        style={{ transformOrigin: 'left center' }}
        className={cn('h-full rounded-full', dark ? 'bg-[#F28C28]' : 'bg-[#142B45]')}
      />
    </div>
  );
}
