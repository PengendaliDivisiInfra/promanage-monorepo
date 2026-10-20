export const revalidate = 60;
import { redirect } from 'next/navigation';

export default async function OldHSDBookRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect('/settings/master-hsd?tab=override&project=' + id);
}