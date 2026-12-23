import { useEffect, useRef, type ReactNode } from 'react';
/** One gentle entrance per section; content stays visible without observer support. */
export function Reveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      !globalThis.IntersectionObserver ||
      !globalThis.matchMedia ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    element.dataset.visible = 'false';
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          element.dataset.visible = 'true';
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.dataset.visible = 'true';
    };
  }, []);
  return (
    <div ref={ref} className={`reveal-section ${className}`}>
      {children}
    </div>
  );
}
