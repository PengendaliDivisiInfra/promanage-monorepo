'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createInvite } from '@/lib/invites/actions';
import { toast } from 'sonner';
import { Copy, Check } from 'lucide-react';

type Role = 'owner' | 'member' | 'viewer';

export function InviteDialog({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [role, setRole] = useState<Role>('member');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [copied, setCopied] = useState(false);

  function handleSubmit(formData: FormData) {
    formData.set('role', role);
    startTransition(async () => {
      const res = await createInvite(formData);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.pending_approval) {
        setPendingApproval(true);
        toast.success('Invite menunggu approval owner');
      } else {
        const url = window.location.origin + '/invite/' + res.invite.token;
        setInviteUrl(url);
        toast.success('Invite berhasil dibuat');
      }
    });
  }

  function copyToClipboard() {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    toast.success('Link disalin');
    setTimeout(() => setCopied(false), 2000);
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setInviteUrl(null);
      setPendingApproval(false);
      setCopied(false);
    }
    setOpen(nextOpen);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Undang Anggota</Button>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Undang ke Proyek</DialogTitle>
          </DialogHeader>

          {pendingApproval ? (
            <div className="space-y-4">
              <div className="rounded border border-yellow-200 bg-yellow-50 p-3 text-sm">
                <p className="font-medium text-yellow-900">Menunggu Approval Owner</p>
                <p className="mt-1 text-xs text-yellow-800">
                  Invite sudah dibuat dan menunggu persetujuan owner sebelum link bisa digunakan.
                </p>
              </div>
            </div>
          ) : inviteUrl ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Bagikan link ini ke anggota yang ingin diundang:
              </p>
              <div className="flex gap-2">
                <Input value={inviteUrl} readOnly className="font-mono text-xs" />
                <Button onClick={copyToClipboard} size="icon" variant="outline" type="button">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Link berlaku 14 hari dan hanya bisa digunakan sekali.
              </p>
            </div>
          ) : (
            <form action={handleSubmit} className="space-y-4">
              <input type="hidden" name="project_id" value={projectId} />
              <input type="hidden" name="expires_in_days" value="14" />

              <div className="space-y-2">
                <Label htmlFor="email">Email (opsional)</Label>
                <Input id="email" name="email" type="email" placeholder="nama@email.com" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owner">Owner - kontrol penuh</SelectItem>
                    <SelectItem value="member">Member - bisa edit</SelectItem>
                    <SelectItem value="viewer">Viewer - read-only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" disabled={isPending} className="w-full">
                {isPending ? 'Membuat...' : 'Buat Link Undangan'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
