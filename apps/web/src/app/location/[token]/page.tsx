'use client';

import { use, useEffect, useState } from 'react';

interface TokenInfo {
  farmerFirstName: string;
  village: string;
  block: string;
  district: string;
  type: string;
  expiresAt: string;
}

export default function ShareFarmerLocationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [acc, setAcc] = useState('18');
  const [source, setSource] = useState<'FARMER_LINK' | 'SATELLITE_PIN'>('FARMER_LINK');
  const [consent, setConsent] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/backend/public/location/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) {
          const b = (await r.json().catch(() => ({}))) as { message?: string };
          throw new Error(b.message || 'यह लिंक अमान्य या समाप्त हो चुका है।');
        }
        return r.json() as Promise<TokenInfo>;
      })
      .then(setInfo)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'लिंक लोड नहीं हो सका।'));
  }, [token]);

  function capturePhoneGps() {
    if (!navigator.geolocation) {
      setErr('आपके फ़ोन में GPS उपलब्ध नहीं है। कृपया नीचे निर्देशांक चुनें।');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setAcc(String(Math.round(pos.coords.accuracy)));
        setSource('FARMER_LINK');
      },
      () => {
        setLocating(false);
        setErr('GPS लोकेशन नहीं मिल सकी। फ़ोन की लोकेशन चालू करें या नक्शे पर पिन चुनें।');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function submitLocation(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/backend/public/location/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: Number(lat),
          longitude: Number(lng),
          accuracyMeters: Number(acc || 25),
          source,
          consentConfirmed: consent,
        }),
      });
      if (!res.ok) {
        const b = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(b.message || 'स्थान सहेजा नहीं जा सका।');
      }
      setDone(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'त्रुटि हुई');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">AGAHANI · सहमति-आधारित स्थान</p>
        <h1 className="mt-1 font-display text-2xl text-slate-900">Agahani को अपने खेत की जगह बताएं</h1>
        <p className="mt-1 text-sm text-slate-600">
          Share your farm or pickup point only with your permission. It is never tracked automatically.
        </p>

        {err && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}

        {done ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <svg className="mx-auto size-10 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <p className="mt-2 text-lg font-semibold text-emerald-950">धन्यवाद! आपका स्थान सुरक्षित सहेज लिया गया है।</p>
            <p className="mt-1 text-sm text-emerald-800">
              Agahani अब आपको आपके नज़दीकी 2 मंडियों के सही भाव भेज पाएगी। आप कभी भी इसे हटवा सकते हैं।
            </p>
          </div>
        ) : info ? (
          <form onSubmit={submitLocation} className="mt-5 space-y-4">
            <div className="rounded-lg bg-stone-50 p-3 text-sm text-slate-700">
              नमस्ते <strong>{info.farmerFirstName}</strong> जी · {info.village}, {info.block}, {info.district}
            </div>

            <button
              type="button"
              onClick={capturePhoneGps}
              disabled={locating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="2" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              {locating ? 'GPS खोजा जा रहा है...' : 'खेत पर खड़े हैं? अभी अपना GPS स्थान लें'}
            </button>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="block">
                <span className="text-xs text-slate-600">Latitude (अक्षांश)</span>
                <input
                  required
                  type="number"
                  step="0.000001"
                  value={lat}
                  onChange={(e) => {
                    setLat(e.target.value);
                    setSource('SATELLITE_PIN');
                  }}
                  className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  placeholder="24.162000"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Longitude (देशांतर)</span>
                <input
                  required
                  type="number"
                  step="0.000001"
                  value={lng}
                  onChange={(e) => {
                    setLng(e.target.value);
                    setSource('SATELLITE_PIN');
                  }}
                  className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  placeholder="83.809000"
                />
              </label>
            </div>

            {lat && lng && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-800">
                सटीकता (Accuracy): ±{acc} मीटर
              </p>
            )}

            <label className="flex items-start gap-2.5 rounded-lg border border-stone-200 p-3 text-xs text-slate-700">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" required />
              <span>
                मैं सहमत हूँ कि Agahani केवल मंडी भाव अपडेट और उपज संग्रहण के लिए यह स्थान सहेजे।
              </span>
            </label>

            <button
              type="submit"
              disabled={!consent || !lat || !lng || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting ? 'सहेजा जा रहा है...' : 'स्थान सुरक्षित सहेजें'}
            </button>
          </form>
        ) : !err ? (
          <p className="mt-4 text-sm text-slate-500">लिंक की जांच हो रही है...</p>
        ) : null}
      </div>
    </main>
  );
}
