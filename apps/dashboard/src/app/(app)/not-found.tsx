import Link from 'next/link';
import { Button } from '@/shared/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto mt-24 max-w-md text-center">
      <h1 className="font-display text-3xl text-neel-900">This page doesn’t exist</h1>
      <p className="mt-2 text-ink-600">
        The link may be old, or the record may have been archived.
      </p>
      <Link href="/" className="mt-6 inline-block">
        <Button>Go to the home page</Button>
      </Link>
    </div>
  );
}
