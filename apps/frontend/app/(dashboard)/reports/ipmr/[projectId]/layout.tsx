export const revalidate = 60;
// dynamic force-dynamic removed for ISR

export default function EvmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}