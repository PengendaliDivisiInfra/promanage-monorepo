import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  ribbon?: string;
  className?: string;
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  ribbon,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4 flex-wrap', className)}>
      <div className="flex items-start gap-4 min-w-0">
        {Icon && (
          <div className="icon-circle icon-circle-lg shrink-0">
            <Icon className="h-6 w-6" />
          </div>
        )}
        <div className="space-y-1.5 min-w-0">
          {ribbon && (
            <div className="ribbon ribbon-emerald">
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
              {ribbon}
            </div>
          )}
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}