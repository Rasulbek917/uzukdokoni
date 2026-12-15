import { redirect } from 'next/navigation';

/** Alohida admin kirishi yo'q: eski havola umumiy kirish oynasiga olib boradi. */
export default function AdminLoginPage() {
  redirect('/login?next=/admin');
}
