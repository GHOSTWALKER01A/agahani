import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/core/config/site';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description:
    'How Agahani collects, stores and deletes household delivery requests, farmer consents and enquiries under Indian data protection law.',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <Link href="/" className="text-sm font-semibold text-neel-900 underline underline-offset-4">
        ← Back to Agahani home
      </Link>

      <h1 className="mt-6 font-display text-4xl text-neel-900">Privacy notice (DPDP Act 2023)</h1>
      <p className="mt-3 text-base text-ink-700">
        Last updated November 2026. This notice explains what household and partner details{' '}
        {SITE.legalName} collects on agahani.in, why we collect them, and how to have your details
        deleted.
      </p>

      <div className="mt-8 space-y-6 rounded-2xl border border-ink-200 bg-white p-6 text-sm leading-relaxed text-ink-800 sm:p-8">
        <section>
          <h2 className="text-lg font-semibold text-neel-900">1. What we collect</h2>
          <p className="mt-2">
            When you submit a delivery check or subscribe in the footer, we record your 6-digit
            pincode, locality, city/state, selected staples and monthly estimate, name, 10-digit
            mobile number, optional email, optional GPS point (only if you tap “Use my location”),
            and the campaign tag (UTM) of the visit.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neel-900">2. Purpose and consent</h2>
          <p className="mt-2">
            We use your contact details strictly to confirm delivery availability in your pincode,
            share batch milling dates, and coordinate your household request on WhatsApp or phone.
            Optional WhatsApp updates about new batches are controlled by a separate, unticked
            checkbox.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neel-900">3. Storage and spreadsheet sync</h2>
          <p className="mt-2">
            Every request is validated and stored in Agahani’s encrypted PostgreSQL database first,
            then synced by our backend server to an internal operations spreadsheet accessible only
            to named Agahani staff. The spreadsheet is never shared by public link.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neel-900">4. Deletion within 7 days</h2>
          <p className="mt-2">
            You may ask to view, correct, or erase your details at any time by writing to{' '}
            <a
              href={`mailto:${SITE.email}`}
              className="font-semibold text-neel-900 underline underline-offset-4"
            >
              {SITE.email}
            </a>
            . Upon request, we erase your lead record from the database and remove the corresponding
            row from our internal operations sheet within 7 working days. Partner farmer stories and
            portraits are similarly withdrawn within 48 hours of request.
          </p>
        </section>
      </div>
    </main>
  );
}
