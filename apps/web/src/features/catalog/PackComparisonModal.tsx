'use client';

import { useLocale } from '@/core/i18n/locale-provider';
import { Modal } from '@/shared/components/Modal';

export function PackComparisonModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();

  return (
    <Modal
      open={open}
      onClose={onClose}
      headerVariant="plain"
      title={t('How we compare market prices', 'हम बाज़ार के दामों की तुलना कैसे करते हैं')}
      closeLabel={t('Close comparison method', 'बंद करें')}
      maxWidthClass="sm:max-w-lg"
      bodyClassName="p-6"
    >
      <div className="space-y-3 text-sm leading-relaxed text-ink-700">
        <p>
          {t(
            'We compare like with like: the same grain or pulse, the same pack weight, packed and branded (not loose mandi grain).',
            'हम एक जैसे उत्पाद की तुलना करते हैं: एक ही अनाज/दाल, समान पैक वज़न, और पैक्ड-ब्रांडेड उत्पाद (खुला अनाज नहीं)।',
          )}
        </p>
        <p>
          {t(
            'On the 20th of each month, our Jamshedpur team records shelf prices from 3 comparable branded packs in Kadma & Bistupur stores, keeps a dated photo/bill of each check, and publishes the arithmetic mean per kg.',
            'हर महीने की 20 तारीख को हमारी जमशेदपुर टीम कदमा और बिष्टुपुर की दुकानों से 3 समान ब्रांडेड पैक के दाम नोट करती है और प्रति किग्रा औसत प्रकाशित करती है।',
          )}
        </p>
        <p>
          {t(
            'Where Agahani costs more than the market average, we say so openly and state why (single-origin small batches, date-stamped, and NABL-tested).',
            'जहाँ अगहनी का दाम बाज़ार औसत से अधिक है, वहाँ हम साफ लिखते हैं कि क्यों अधिक है (छोटी खेप, पिसाई की तारीख और लैब जांच)।',
          )}
        </p>
      </div>
    </Modal>
  );
}
