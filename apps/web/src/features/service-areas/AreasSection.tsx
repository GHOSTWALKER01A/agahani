'use client';

import type { PublicNetwork } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { BiharJharkhandMap } from './BiharJharkhandMap';
import { PincodeCheckerCard } from './PincodeCheckerCard';

interface AreasSectionProps {
  network: PublicNetwork;
}

export function AreasSection({ network }: AreasSectionProps) {
  const { t } = useLocale();

  return (
    <section id="areas" className="border-t border-ink-200 bg-paper-50 py-14 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
            {t(
              'Where it is grown, and whether we deliver to you',
              'कहाँ उगाया जाता है, और कहाँ डिलीवरी होती है',
            )}
          </h2>
          <p className="mt-2 text-base text-ink-600">
            {t(
              'Both sides read live records from our operations ledger: only districts at Sampling stage or beyond appear on the map.',
              'दोनों हिस्से हमारे लाइव रिकॉर्ड से जुड़े हैं: मानचित्र पर केवल वे जिले दिखते हैं जहाँ से सैंपलिंग या खरीद शुरू हो चुकी है।',
            )}
          </p>
        </div>

        <div className="mt-9 grid gap-8 lg:grid-cols-2">
          <BiharJharkhandMap network={network} />
          <PincodeCheckerCard />
        </div>
      </div>
    </section>
  );
}
