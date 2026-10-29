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
    <div className={cn("overflow-hidden rounded-xl pm-glass-card", className)}>
      {/* Hapus bg-card/40 agar container dalam juga transparan */}
      <div className="overflow-x-auto bg-transparent">
        <table className="w-full text-xs">
          {/* Header sedikit lebih gelap agar kontras */}
          <thead className="border-b border-border/50 bg-muted/30 backdrop-blur-md text-[10px] uppercase tracking-wide text-muted-foreground">
            <tr>
              {headers.map((header, i) => {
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
          {/* Hapus bg-card, ganti jadi bg-transparent */}
          <tbody className="divide-y divide-border/20 bg-transparent">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}