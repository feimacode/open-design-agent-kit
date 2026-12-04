import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props = { initialEmail?: string };

export default function SignupCard({ initialEmail = '' }: Props) {
  const [email, setEmail] = useState<string>(initialEmail);
  const [sent, setSent] = useState(false);
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100">
      <Card className={cn('w-96', sent && 'border-green-500')}>
        <CardHeader>
          <CardTitle>Join the beta</CardTitle>
        </CardHeader>
        <CardContent>
          <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded border p-2" placeholder="you@example.com" />
          <Button onClick={() => setSent(true)}>{sent ? 'Thanks!' : 'Sign up'}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
