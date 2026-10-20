import { Badge } from '@/components/ui/badge';
import { Shield, Eye, User } from 'lucide-react';

export function RoleBanner({ role }: { role: 'owner' | 'admin' | 'member' }) {
  if (role === 'owner') {
    return (
      <Badge variant="default" className="gap-1 bg-amber-600 hover:bg-amber-700">
        <Shield className="h-3 w-3" /> Owner — Full Access
      </Badge>
    );
  }
  if (role === 'admin') {
    return (
      <Badge variant="secondary" className="gap-1 bg-blue-100 text-blue-900 hover:bg-blue-100">
        <Eye className="h-3 w-3" /> Admin — Read-only Access
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1">
      <User className="h-3 w-3" /> Member
    </Badge>
  );
}
