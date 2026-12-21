'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  CreateReviewSchema,
  PUBLIC_PRODUCT_SLUGS,
  formatNumber,
  humanize,
  type PublicFarmerStory,
  type PublicReview,
  type PublicReviewSummary,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Sheet } from '@/shared/components/ui/sheet';
import { api } from '@/core/api/client';
import { zodFormResolver } from '@/core/utils/forms';
import { useApi, useApiMutation } from '@/core/api/queries';

const AddReviewFormSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter customer name').max(60),
  locality: z.string().trim().min(2, 'Enter locality').max(80),
  productSlug: z.enum(PUBLIC_PRODUCT_SLUGS),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(5, 'Enter review text').max(1000),
  replyText: z.string().max(600).optional(),
});

type AddReviewFormValues = z.input<typeof AddReviewFormSchema>;

const REVIEW_DEFAULTS: AddReviewFormValues = {
  customerName: '',
  locality: 'Kadma',
  productSlug: 'katarni-rice',
  rating: 5,
  body: '',
  replyText: '',
};

export function ReviewsStoriesTab({ writer }: { writer: boolean }) {
  const { data: reviewData } = useApi<{ summary: PublicReviewSummary; items: PublicReview[] }>(
    ['public-reviews'],
    '/public/reviews',
  );
  const { data: stories } = useApi<PublicFarmerStory[]>(
    ['public-farmer-stories'],
    '/public/farmers',
  );
  const [openReview, setOpenReview] = useState(false);

  const form = useForm<AddReviewFormValues>({
    resolver: zodFormResolver(AddReviewFormSchema),
    defaultValues: REVIEW_DEFAULTS,
  });

  const addReview = useApiMutation(
    (values: AddReviewFormValues) => {
      const payload = CreateReviewSchema.parse({
        customerName: values.customerName.trim(),
        locality: values.locality.trim(),
        productSlug: values.productSlug,
        rating: Number(values.rating),
        body: values.body.trim(),
        ...(values.replyText?.trim()
          ? { replyText: values.replyText.trim(), replyBy: 'Ananya, Kadma Hub' }
          : {}),
        verifiedOrder: true,
        source: 'WHATSAPP_ORDER',
        status: 'APPROVED',
      });
      return api.post('/leads/reviews', payload);
    },
    {
      invalidate: [['public-reviews']],
      success: 'Review published',
      onSuccess: () => {
        form.reset(REVIEW_DEFAULTS);
        setOpenReview(false);
      },
    },
  );

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-xl text-neel-900">
            Household reviews ({formatNumber(reviewData?.summary.totalCount ?? 0)})
          </h3>
          {writer && (
            <Button size="sm" onClick={() => setOpenReview(true)}>
              Add verified review
            </Button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {(reviewData?.items ?? []).map((r) => (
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
              {r.replyText && (
                <p className="mt-2 border-l-2 border-neel-400 pl-3 text-xs text-ink-600">
                  Reply ({r.replyBy}): {r.replyText}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-display text-xl text-neel-900">
          Consent-signed farmer stories ({stories?.length ?? 0})
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {(stories ?? []).map((s) => (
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
      </div>

      <Sheet
        open={openReview}
        onClose={() => setOpenReview(false)}
        title="Add verified household review"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpenReview(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-review-form" loading={addReview.isPending}>
              Publish review
            </Button>
          </>
        }
      >
        <form
          id="add-review-form"
          onSubmit={form.handleSubmit((v) => addReview.mutate(v))}
          className="space-y-4"
        >
          <Field label="Customer name" required error={form.formState.errors.customerName?.message}>
            <Input {...form.register('customerName')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Locality" error={form.formState.errors.locality?.message}>
              <Input {...form.register('locality')} />
            </Field>
            <Field label="Rating (1-5)" error={form.formState.errors.rating?.message}>
              <Input type="number" min="1" max="5" {...form.register('rating')} />
            </Field>
          </div>
          <Field label="Product" required error={form.formState.errors.productSlug?.message}>
            <Select
              {...form.register('productSlug')}
              options={PUBLIC_PRODUCT_SLUGS.map((s) => ({
                value: s,
                label: humanize(s.replace(/-/g, '_')),
              }))}
            />
          </Field>
          <Field label="Review quote" required error={form.formState.errors.body?.message}>
            <Textarea rows={3} {...form.register('body')} />
          </Field>
          <Field label="Hub team reply (optional)" error={form.formState.errors.replyText?.message}>
            <Textarea rows={2} {...form.register('replyText')} />
          </Field>
        </form>
      </Sheet>
    </div>
  );
}
