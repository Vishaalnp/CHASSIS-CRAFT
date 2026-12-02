import { useState } from 'react';
import { Truck } from 'lucide-react';
import { cn } from '../../lib/format';

export function IndustrialImage({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [errored, setErrored] = useState(false);

  if (errored || !src) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center bg-gradient-to-br from-[#0E2035] to-[#142B45] text-slate-200 p-6 text-center',
          className
        )}
      >
        <Truck className="w-8 h-8 text-[#F28C28] mb-2" />
        <span className="text-xs font-medium tracking-wide">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={cn('object-cover', className)}
    />
  );
}
