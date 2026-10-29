import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

interface HeaderObj {
  label: ReactNode;
  isNumeric?: boolean;
}

interface EnterpriseTableProps {
  headers: (ReactNode | HeaderObj)[];
  children: ReactNode;
  className?: string;
}

export function EnterpriseTable({ headers, children, className }: EnterpriseTableProps) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b border-border/80 bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
            <tr>
              {headers.map((header, i) => {
                // Cek apakah header berupa objek { label, isNumeric }
                const isObj = typeof header === 'object' && header !== null && 'label' in header;
                const label = isObj ? (header as HeaderObj).label : header;
                const isNumeric = isObj ? (header as HeaderObj).isNumeric : false;

                return (
                  <th 
                    key={i} 
                    className={cn(
                      "px-4 py-3 font-semibold whitespace-nowrap",
                      isNumeric ? "text-right" : "text-left"
                    )}
                  >
                    {label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">{children}</tbody>
        </table>
      </div>
    </div>
  );
}