import { Preview } from '@satu-rt/ui/preview';
import { notFound } from 'next/navigation';

export default function PreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto max-w-[430px] p-4">
      <Preview />
    </main>
  );
}
