'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { acceptInvite } from '@/lib/invites/actions';
import { toast } from 'sonner';

export function AcceptButton({ token }: { token: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    startTransition(async () => {
      const res = await acceptInvite(token);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Berhasil bergabung ke proyek');
      router.push('/dashboard?project=' + res.project_id);
    });
  }

  return (
    <Button onClick={handleAccept} disabled={isPending} className="w-full">
      {isPending ? 'Memproses...' : 'Terima Undangan'}
    </Button>
  );
}
