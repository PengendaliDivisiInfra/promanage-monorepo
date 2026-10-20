export const revalidate = 60;
import { redirect } from 'next/navigation';

export default function TimeScheduleRedirect() {
  redirect('/scurve');
}
