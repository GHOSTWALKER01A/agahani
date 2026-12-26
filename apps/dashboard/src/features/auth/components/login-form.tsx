'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { RequestOtpSchema, VerifyOtpSchema, type SessionUser } from '@agahani/shared';
import type { z } from 'zod';
import { api, ApiError, describeError } from '@/core/api/client';
import { sessionKeys } from '@/core/api/query-keys';
import { sessionQueries } from '@/core/api/session';
import { safeNextPath } from '@/core/router/safe-next';
import { Button } from '@/shared/components/ui/button';
import { Field } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Segmented } from '@/shared/components/ui/segmented';

type Channel = 'EMAIL' | 'SMS';
const CHANNELS: { value: Channel; label: string }[] = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'SMS', label: 'Mobile number' },
];
type RequestOtpBody = z.output<typeof RequestOtpSchema>;
type VerifyOtpBody = z.output<typeof VerifyOtpSchema>;

/** Two-step OTP sign-in form supporting email and Indian mobile authentication. */
export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [chosen, setChosen] = useState<Channel>('EMAIL');
  // Offer only what the server can send codes by; both, until or unless it says so.
  const { data: options } = useQuery(sessionQueries.options());
  const offered = CHANNELS.filter((c) => options?.channels.includes(c.value) ?? true);
  const channel = offered.some((c) => c.value === chosen) ? chosen : (offered[0]?.value ?? chosen);
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'identify' | 'verify'>('identify');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  // The API's resend cooldown is per target, so the countdown only applies to the address or
  // number it was started for: switching to a different one must not stay blocked.
  const [cooldownFor, setCooldownFor] = useState('');
  const codeRef = useRef<HTMLInputElement>(null);
  const target = `${channel}:${identifier.trim().toLowerCase()}`;
  const wait = cooldownFor === target ? cooldown : 0;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 'verify') codeRef.current?.focus();
  }, [step]);

  // The cooldown target travels with the request, so typing a different address while it is in
  // flight can't attach the cooldown to the wrong one.
  const requestOtp = useMutation({
    mutationFn: ({ body }: { body: RequestOtpBody; target: string }) =>
      api.post<{ message: string; retryAfter: number }>('/auth/otp/request', body),
    onSuccess: (res, { target: sentTo }) => {
      setNotice(res.message);
      setStep('verify');
      setCooldown(res.retryAfter);
      setCooldownFor(sentTo);
    },
    onError: (err, { target: sentTo }) => {
      if (err instanceof ApiError && err.retryAfter) {
        setCooldown(err.retryAfter);
        setCooldownFor(sentTo);
      }
      setError(describeError(err));
    },
  });

  const verifyOtp = useMutation({
    mutationFn: (body: VerifyOtpBody) => api.post<{ user: SessionUser }>('/auth/otp/verify', body),
    onSuccess: (res) => {
      // Seed the session so the dashboard renders signed-in at once, without a /auth/me trip.
      qc.setQueryData(sessionKeys.me(), res.user);
      router.replace(safeNextPath(params.get('next'), window.location.origin));
    },
    onError: (err) => {
      setError(describeError(err));
      // After an outage the same code still works, so keep it.
      if (err instanceof ApiError && err.status < 500) setCode('');
    },
  });

  // Stays true through the redirect after a successful verify, so the form can't be resubmitted.
  const busy = requestOtp.isPending || verifyOtp.isPending || verifyOtp.isSuccess;

  const sendCode = (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    const parsed = RequestOtpSchema.safeParse({ channel, identifier });
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? 'Check what you entered');
    requestOtp.mutate({ body: parsed.data, target });
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = VerifyOtpSchema.safeParse({ channel, identifier, code });
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? 'Enter the 6-digit code');
    verifyOtp.mutate(parsed.data);
  };

  const isEmail = channel === 'EMAIL';

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-[34px] leading-tight text-neel-900">Sign in</h1>
      <p className="mt-1 text-ink-600">
        We’ll send a one-time code to the {offered.map((c) => c.label.toLowerCase()).join(' or ')}{' '}
        on your team account.
      </p>

      {step === 'identify' ? (
        <form onSubmit={sendCode} className="mt-8 space-y-5" noValidate>
          {offered.length > 1 && (
            <Segmented
              label="Sign-in method"
              value={channel}
              onChange={(v) => {
                setChosen(v);
                setIdentifier('');
                setError(null);
              }}
              options={offered}
            />
          )}
          <Field
            label={isEmail ? 'Work email' : 'Mobile number'}
            htmlFor="identifier"
            error={error ?? undefined}
            hint={isEmail ? undefined : '10-digit Indian mobile number'}
          >
            <div className="relative">
              {isEmail ? (
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
                  aria-hidden
                />
              ) : (
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px] text-ink-500">
                  +91
                </span>
              )}
              <Input
                id="identifier"
                type={isEmail ? 'email' : 'tel'}
                inputMode={isEmail ? 'email' : 'numeric'}
                autoComplete={isEmail ? 'email' : 'tel-national'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={isEmail ? 'name@agahani.in' : '98765 43210'}
                className={isEmail ? 'pl-9' : 'pl-12'}
                aria-invalid={!!error}
                autoFocus
              />
            </div>
          </Field>
          <Button type="submit" loading={busy} disabled={wait > 0} className="w-full">
            {wait > 0 ? `Send code again in ${wait}s` : 'Send code'}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-8 space-y-5" noValidate>
          {notice && (
            <p className="rounded-md bg-dhaan-50 px-3 py-2 text-sm text-dhaan-700">{notice}</p>
          )}
          <Field
            label="6-digit code"
            htmlFor="code"
            error={error ?? undefined}
            hint={`Sent to ${isEmail ? identifier : `+91 ${identifier}`}`}
          >
            <Input
              ref={codeRef}
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              // No maxLength: it would cut a pasted "123 456" to "123 45" before the digits are
              // extracted. Strip non-digits first, then keep six.
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="h-12 text-center text-2xl tracking-[0.5em] tabular-nums"
              aria-invalid={!!error}
            />
          </Field>
          <Button type="submit" loading={busy} disabled={code.length !== 6} className="w-full">
            Sign in
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="text-neel-700 hover:underline"
              onClick={() => {
                setStep('identify');
                setCode('');
                setError(null);
              }}
            >
              Use a different {isEmail ? 'email' : 'number'}
            </button>
            <button
              type="button"
              className="text-neel-700 hover:underline disabled:text-ink-400 disabled:no-underline"
              disabled={wait > 0 || busy}
              onClick={() => sendCode()}
            >
              {wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
