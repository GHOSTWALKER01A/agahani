'use client';

import type { ContactOptions, MessageChannel } from '@agahani/shared';
import { Segmented } from '@/shared/components/ui/segmented';

export const CHANNEL_LABEL: Record<MessageChannel, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS' };

/** WhatsApp or SMS, with a line saying why a channel is blocked or how it will be sent. */
export function ChannelPicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ContactOptions;
  value: MessageChannel;
  onChange: (channel: MessageChannel) => void;
}) {
  const { mode, reason } = options.messages[value];
  return (
    <div>
      <Segmented
        label={label}
        value={value}
        onChange={onChange}
        options={[
          { value: 'WHATSAPP', label: CHANNEL_LABEL.WHATSAPP },
          { value: 'SMS', label: CHANNEL_LABEL.SMS },
        ]}
      />
      {reason && (
        <p
          role="status"
          className={
            mode === 'BLOCKED' ? 'mt-2 text-sm text-sindoor-700' : 'mt-2 text-sm text-ink-500'
          }
        >
          {reason}
        </p>
      )}
    </div>
  );
}
