import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Send people to the right screen.
export default async function Home() {
  const u = await currentUser();
  if (!u) redirect('/login');
  redirect(u.buyer ? '/buyer' : '/scan');
}
