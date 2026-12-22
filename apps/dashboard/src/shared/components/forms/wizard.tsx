'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/core/utils/cn';

export interface WizardStep {
  id: string;
  title: string;
  description: string;
}

interface WizardProps {
  steps: readonly WizardStep[];
  current: number;
  completed: Set<number>;
  errorSteps: Set<number>;
  onJump: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
  submitLabel: string;
  submitting?: boolean;
  aside?: ReactNode;
  children: ReactNode;
}

/** Multi-step form layout: numbered step rail (the steps really are a sequence) + one step at a time. */
export function Wizard({
  steps,
  current,
  completed,
  errorSteps,
  onJump,
  onBack,
  onNext,
  submitLabel,
  submitting,
  aside,
  children,
}: WizardProps) {
  const last = current === steps.length - 1;
  const step = steps[current]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <nav aria-label="Form steps" className="lg:sticky lg:top-6 lg:self-start">
        <ol className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible">
          {steps.map((s, i) => {
            const isCurrent = i === current;
            const done = completed.has(i) && !errorSteps.has(i);
            const hasError = errorSteps.has(i);
            return (
              <li key={s.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                    isCurrent ? 'bg-neel-900 text-white' : 'text-ink-700 hover:bg-ink-100',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums',
                      isCurrent
                        ? 'bg-haldi-500 text-neel-950'
                        : hasError
                          ? 'bg-sindoor-600 text-white'
                          : done
                            ? 'bg-dhaan-600 text-white'
                            : 'bg-ink-200 text-ink-700',
                    )}
                  >
                    {done && !isCurrent ? (
                      <Check className="size-3.5" aria-label="complete" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="font-medium">{s.title}</span>
                  {hasError && <span className="sr-only">has errors</span>}
                </button>
              </li>
            );
          })}
        </ol>
        {aside && <div className="mt-6 hidden lg:block">{aside}</div>}
      </nav>

      <section aria-labelledby="step-title" className="rounded-lg border border-ink-200 bg-white">
        <header className="border-b border-ink-100 px-6 py-4">
          <p className="text-sm text-ink-500">
            Step {current + 1} of {steps.length}
          </p>
          <h2 id="step-title" className="font-display text-2xl text-neel-900">
            {step.title}
          </h2>
          <p className="text-sm text-ink-600">{step.description}</p>
        </header>
        <div className="space-y-6 px-6 py-6">{children}</div>
        <footer className="flex items-center justify-between gap-3 border-t border-ink-100 bg-ink-50 px-6 py-3">
          <Button variant="ghost" onClick={onBack} disabled={current === 0}>
            Back
          </Button>
          {last ? (
            <Button type="submit" loading={submitting}>
              {submitLabel}
            </Button>
          ) : (
            <Button onClick={onNext}>Continue</Button>
          )}
        </footer>
      </section>
    </div>
  );
}
