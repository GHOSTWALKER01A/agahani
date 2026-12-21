'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  PUBLIC_PRODUCT_SLUGS,
  REVIEW_SOURCES,
  formatNumber,
  humanize,
  type CreateReviewSchema,
  type PublicFarmerStory,
  type PublicReview,
  type PublicReviewSummary,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { EmptyState } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { useApi, useApiMutation, useSession } from '@/core/api/queries';

const AddReviewFormSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter customer name').max(60),
  locality: z.string().trim().min(2, 'Enter locality').max(80),
  productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(5, 'Enter review text').max(1000),
  source: z.enum(REVIEW_SOURCES, { message: 'Choose where this review came from' }),
  verifiedOrder: z.boolean(),
  replyText: z.string().max(600).optional(),
});

type AddReviewFormValues = z.input<typeof AddReviewFormSchema>;
type CreateReviewBody = z.input<typeof CreateReviewSchema>;
type Visibility = 'APPROVED' | 'PENDING';

const REVIEW_DEFAULTS: AddReviewFormValues = {
  customerName: '',
  locality: '',
  productSlug: 'katarni-rice',
  rating: 5,
  body: '',
  source: 'WHATSAPP_ORDER',
  // Only true when someone has matched the review to a real order.
  verifiedOrder: false,
  replyText: '',
};

function toPayload(
  v: AddReviewFormValues,
  status: Visibility,
  replyBy: string | undefined,
): CreateReviewBody {
  const reply = v.replyText?.trim();
  return {
    customerName: v.customerName.trim(),
    locality: v.locality.trim(),
    productSlug: v.productSlug,
    rating: Number(v.rating),
    body: v.body.trim(),
    source: v.source,
    verifiedOrder: v.verifiedOrder,
    status,
    ...(reply ? { replyText: reply, ...(replyBy ? { replyBy } : {}) } : {}),
  };
}

export function ReviewsStoriesTab({ writer }: { writer: boolean }) {
  const { data: user } = useSession();
  const reviews = useApi<{ summary: PublicReviewSummary; items: PublicReview[] }>(
    ['public-reviews'],
    '/public/reviews',
  );
  const stories = useApi<PublicFarmerStory[]>(['public-farmer-stories'], '/public/farmers');
  const [openReview, setOpenReview] = useState(false);

  const form = useForm<AddReviewFormValues>({
    resolver: zodFormResolver(AddReviewFormSchema),
    defaultValues: REVIEW_DEFAULTS,
  });
  const errors = form.formState.errors;

  const addReview = useApiMutation(
    ({ values, status }: { values: AddReviewFormValues; status: Visibility }) =>
      api.post('/leads/reviews', toPayload(values, status, user?.name)),
    {
      invalidate: [['public-reviews']],
      success: 'Review saved',
      onSuccess: () => setOpenReview(false),
    },
  );

  const openSheet = () => {
    form.reset(REVIEW_DEFAULTS);
    setOpenReview(true);
  };
  const submitAs = (status: Visibility) =>
    form.handleSubmit((values) => addReview.mutate({ values, status }));

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-xl text-neel-900">
            Household reviews ({formatNumber(reviews.data?.summary.totalCount ?? 0)})
          </h3>
          {writer && (
            <Button size="sm" onClick={openSheet}>
              Add review
            </Button>
          )}
        </div>
        {reviews.isLoading ? (
          <p className="text-sm text-ink-500">Loading reviews…</p>
        ) : reviews.error ? (
          <EmptyState title="Reviews could not be loaded" body={reviews.error.message} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {(reviews.data?.items ?? []).map((r) => (
              <div key={r.id} className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink-900">
                    {r.customerName} · {r.locality}
                  </span>
                  <Badge tone="accent">
                    {r.rating} ★ · {r.productName}
                  </Badge>
                </div>
                <p className="mt-2 text-ink-700">{r.body}</p>
                <p className="mt-2 text-xs text-ink-500">
                  {humanize(r.source)}
                  {r.verified ? ' · Verified order' : ''}
                </p>
                {r.replyText && (
                  <p className="mt-2 border-l-2 border-neel-400 pl-3 text-xs text-ink-600">
                    Reply{r.replyBy ? ` (${r.replyBy})` : ''}: {r.replyText}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-3 font-display text-xl text-neel-900">
          Consent-signed farmer stories ({stories.data?.length ?? 0})
        </h3>
        {stories.isLoading ? (
          <p className="text-sm text-ink-500">Loading stories…</p>
        ) : stories.error ? (
          <EmptyState title="Farmer stories could not be loaded" body={stories.error.message} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {(stories.data ?? []).map((s) => (
              <div key={s.id} className="rounded-lg border border-ink-200 bg-white p-4 text-sm">
                <p className="font-medium text-ink-900">
                  {s.farmerName} — {s.district}, {s.stateCode}
                </p>
                <p className="text-xs text-ink-500">
                  {s.cropLabel} · {s.fpoName}
                </p>
                <p className="mt-2 text-ink-700">“{s.quoteEn}”</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <Sheet
        open={openReview}
        onClose={() => setOpenReview(false)}
        title="Add household review"
        description="Enter the review exactly as the customer gave it."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenReview(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={addReview.isPending && addReview.variables?.status === 'PENDING'}
              disabled={addReview.isPending}
              onClick={submitAs('PENDING')}
            >
              Save as pending
            </Button>
            <Button
              type="button"
              loading={addReview.isPending && addReview.variables?.status === 'APPROVED'}
              disabled={addReview.isPending}
              onClick={submitAs('APPROVED')}
            >
              Publish review
            </Button>
          </>
        }
      >
        <form
          id="add-review-form"
          // Pressing Enter saves safely as pending; publishing is always an explicit click.
          onSubmit={submitAs('PENDING')}
          className="space-y-4"
          noValidate
        >
          <Field label="Customer name" required error={errors.customerName?.message}>
            <Input {...form.register('customerName')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Locality" required error={errors.locality?.message}>
              <Input {...form.register('locality')} placeholder="e.g. Kadma" />
            </Field>
            <Field label="Rating (1-5)" error={errors.rating?.message}>
              <Input type="number" min="1" max="5" {...form.register('rating')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product" required error={errors.productSlug?.message}>
              <Select
                {...form.register('productSlug')}
                options={PUBLIC_PRODUCT_SLUGS.map((s) => ({
                  value: s,
                  label: humanize(s.replace(/-/g, '_')),
                }))}
              />
            </Field>
            <Field label="Where it came from" required error={errors.source?.message}>
              <Select
                {...form.register('source')}
                options={REVIEW_SOURCES.map((s) => ({ value: s, label: humanize(s) }))}
              />
            </Field>
          </div>
          <Field label="Review quote" required error={errors.body?.message}>
            <Textarea rows={3} {...form.register('body')} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-ink-800">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-neel-900"
              {...form.register('verifiedOrder')}
            />
            <span>
              Verified order
              <span className="block text-ink-500">
                Tick only if you matched this review to a real Agahani order. It is shown publicly
                as a verified purchase.
              </span>
            </span>
          </label>
          <Field
            label="Hub team reply (optional)"
            hint={user?.name ? `Signed as ${user.name}` : undefined}
            error={errors.replyText?.message}
          >
            <Textarea rows={2} {...form.register('replyText')} />
          </Field>
        </form>
      </Sheet>
    </div>
  );
}
