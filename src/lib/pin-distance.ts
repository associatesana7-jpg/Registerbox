export type PinDirectory = Record<string, [number, number, string]>;

export function validatePins(origin: string, destination: string) {
  for (const [label, pin] of [['origin', origin], ['destination', destination]]) {
    if (!/^[1-9]\d{5}$/.test(pin)) throw new Error(`Enter a six-digit Indian ${label} PIN code.`);
  }
  if (origin === destination) throw new Error('Both addresses share a PIN code. Use the actual journey distance below.');
}

export function pinDistance(origin: string, destination: string, directory: PinDirectory) {
  validatePins(origin, destination);
  const from = directory[origin], to = directory[destination];
  if (!from || !to) throw new Error(`PIN ${from ? destination : origin} is missing from this directory. Check the number or enter journey kilometres below.`);
  const rad = Math.PI / 180;
  const a = Math.sin((to[0] - from[0]) * rad / 2) ** 2 +
    Math.cos(from[0] * rad) * Math.cos(to[0] * rad) * Math.sin((to[1] - from[1]) * rad / 2) ** 2;
  const km = 2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1, a)));
  if (!Number.isFinite(km) || km === 0) throw new Error('These areas have no distinct coordinates. Use the actual journey distance below.');
  return { km: km < 1 ? 'Under 1' : Math.round(km).toLocaleString('en-IN'), from: from[2], to: to[2] };
}
