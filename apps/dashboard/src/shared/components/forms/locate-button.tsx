'use client';

import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { toast } from 'sonner';
import { Crosshair } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

/** Fills latitude/longitude fields from the device's GPS. */
export function LocateButton({
  latName = 'latitude',
  lngName = 'longitude',
}: {
  latName?: string;
  lngName?: string;
}) {
  const { setValue } = useFormContext();
  const [busy, setBusy] = useState(false);
  const locate = () => {
    if (!navigator.geolocation) return toast.error('This device cannot share its location');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue(latName, Number(pos.coords.latitude.toFixed(6)), {
          shouldDirty: true,
          shouldValidate: true,
        });
        setValue(lngName, Number(pos.coords.longitude.toFixed(6)), {
          shouldDirty: true,
          shouldValidate: true,
        });
        toast.success(`Location captured (within about ${Math.round(pos.coords.accuracy)} m)`);
        setBusy(false);
      },
      (err) => {
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied'
            : 'Could not get the location',
        );
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };
  return (
    <Button variant="secondary" onClick={locate} loading={busy}>
      <Crosshair className="size-4" aria-hidden />
      Use this device’s location
    </Button>
  );
}
