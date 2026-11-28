import { ar } from '@/i18n/ar';

export function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label={ar.common.loading}>
      {[220, 260, 180, 160].map((h, i) => (
        <div key={i} className="skeleton rounded-[24px]" style={{ height: h }} />
      ))}
    </div>
  );
}
