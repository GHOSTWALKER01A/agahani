'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import {
  DIRECT_MESSAGE_MAX,
  deviceMessageLink,
  type MessageChannel,
  type SendDirectMessageData,
} from '@agahani/shared';
import { api, describeError } from '@/core/api/client';
import { writes } from '@/core/api/invalidation';
import { useApiMutation } from '@/core/api/queries';
import { Button, buttonClasses } from '@/shared/components/ui/button';
import { Field } from '@/shared/components/ui/field';
import { Textarea } from '@/shared/components/ui/input';
import { PanelSkeleton } from '@/shared/components/ui/skeletons';
import { Sheet } from '@/shared/components/ui/sheet';
import { contactQueries } from '../api/contact.queries';
import { CHANNEL_LABEL, ChannelPicker } from './channel-picker';
import type { ContactTarget } from './contact-provider';
import { RecentContact } from './recent-contact';

/** Writes one SMS or WhatsApp message to one person. Mount it only while it is open. */
export function MessageSheet({ target, onClose }: { target: ContactTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: options, error } = useQuery(contactQueries.options(target));
  const [picked, setPicked] = useState<MessageChannel | null>(null);
  const [body, setBody] = useState('');

  const channel = picked ?? options?.preferredChannel ?? 'SMS';
  const mode = options?.messages[channel].mode;
  const text = body.trim();

  const send = useApiMutation(
    (message: SendDirectMessageData) => api.post('/contact/messages', message),
    {
      invalidate: writes.contact(),
      success: `${CHANNEL_LABEL[channel]} sent to ${target.name}`,
      onSuccess: onClose,
      // What is allowed may have changed since the sheet opened: show the current ways to send.
      onError: () => void queryClient.invalidateQueries(contactQueries.options(target)),
    },
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Message ${target.name}`}
      description={options?.phone && `+91 ${options.phone}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {mode === 'DEVICE' && options?.phone && text ? (
            <a
              href={deviceMessageLink(channel, options.phone, text)}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              className={buttonClasses()}
            >
              <Send className="size-4" aria-hidden /> Open in {CHANNEL_LABEL[channel]}
            </a>
          ) : (
            <Button
              disabled={!text || mode !== 'SERVER'}
              loading={send.isPending}
              onClick={() =>
                send.mutate({ party: target.party, id: target.id, channel, body: text })
              }
            >
              <Send className="size-4" aria-hidden />{' '}
              {mode === 'DEVICE' ? `Open in ${CHANNEL_LABEL[channel]}` : 'Send'}
            </Button>
          )}
        </>
      }
    >
      {options ? (
        <div className="space-y-5">
          <RecentContact events={options.recent} />
          <ChannelPicker label="Send by" options={options} value={channel} onChange={setPicked} />
          <Field label="Message" hint={`${body.length} of ${DIRECT_MESSAGE_MAX} characters`}>
            <Textarea
              rows={7}
              maxLength={DIRECT_MESSAGE_MAX}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={mode === 'BLOCKED'}
            />
          </Field>
        </div>
      ) : error ? (
        <p role="alert" className="text-sm text-sindoor-700">
          {describeError(error)}
        </p>
      ) : (
        <PanelSkeleton lines={4} />
      )}
    </Sheet>
  );
}
