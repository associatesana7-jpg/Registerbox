import { Link } from 'expo-router';
import { useState } from 'react';
import { pinDistance, validatePins, type PinDirectory } from '@/lib/pin-distance';

let directory: PinDirectory | undefined;
export function PinDistance() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [result, setResult] = useState<ReturnType<typeof pinDistance>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function calculate() {
    setBusy(true);
    setError('');
    try {
      validatePins(origin, destination);
      if (!directory) {
        const response = await fetch('/pin-areas.json', {
          signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : undefined,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data?.['560001'])) throw new Error();
        directory = data;
      }
      setResult(pinDistance(origin, destination, directory!));
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError || e instanceof DOMException) && e.message ||
        'Could not load PIN areas. Try again or enter your journey distance below.');
    } finally {
      setBusy(false);
    }
  }

  function field(label: string, value: string, update: (pin: string) => void, hint: string) {
    return <label className="tax-field">{label}
      <input inputMode="numeric" autoComplete="off" placeholder={hint} value={value} disabled={busy}
        onKeyDown={e => { if (e.key === 'Enter') void calculate(); }}
        onChange={e => { update(e.target.value.trim()); setError(''); setResult(undefined); }}/>
    </label>;
  }

  return <section className="rb-pin" aria-label="PIN to PIN distance">
    <h2>Distance between PIN codes</h2>
    <div className="tax-fields">
      {field('Origin PIN code', origin, setOrigin, '560001')}
      {field('Destination PIN code', destination, setDestination, '600001')}
    </div>
    <button type="button" className="tax-button" disabled={busy} onClick={calculate}>{busy ? 'Checking PIN areas…' : 'Calculate distance'}</button>
    {error && <p role="alert" className="tax-error">{error}</p>}
    {result && <div className="rb-pin-answer" role="status">
      <strong>{result.km} km</strong> straight-line estimate
      <p>{origin} · {result.from} → {destination} · {result.to}</p>
      <p>Road distance can differ. Check your route and use the distance accepted by the e-way bill portal below.</p>
      <a href={`https://www.google.com/maps/dir/?api=1&origin=${origin}%2CIndia&destination=${destination}%2CIndia&travelmode=driving`} target="_blank" rel="noreferrer">Check driving route on Google Maps ↗</a>
    </div>}
    <p className="tax-note">Approximate distance between postal areas. Never use it as the official GST distance. PIN codes stay on this page unless you open Maps.</p>
    <p className="tax-note"><Link href="/services/e-way-bill">Check e-way bill requirements</Link> · <Link href="/services/gst-returns">Get GST filing help</Link></p>
    <details><summary>How we estimate distance</summary>
      <p>We use the shortest distance over a sphere between representative post office coordinates. We prefer delivery offices and take median coordinates where several offices share a PIN. Coverage and coordinates can be incomplete.</p>
      <p>Department of Posts, <a href="https://www.data.gov.in/catalog/all-india-pincode-directory-through-webservice">All India Pincode Directory, Open Government Data Platform India</a>, adapted from a <a href="https://github.com/dropdevrahul/pincodes-india">CSV snapshot</a> accessed 24 December 2026 under the <a href="https://data.gov.in/Godl">Government Open Data License – India</a>.</p>
    </details>
  </section>;
}
