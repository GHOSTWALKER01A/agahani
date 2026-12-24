/** Smooth curves through [frame, value] keys. Never overshoots, so nothing drifts past its mark. */
export type Key = readonly [number, number];

export function curve(keys: readonly Key[], f: number): number {
  const n = keys.length;
  const first = keys[0] as Key;
  const last = keys[n - 1] as Key;
  if (f <= first[0]) return first[1];
  if (f >= last[0]) return last[1];
  let i = 0;
  while (i < n - 2 && f > (keys[i + 1] as Key)[0]) i++;
  const slope = (j: number) => {
    const a = keys[j] as Key;
    const b = keys[j + 1] as Key;
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const tangent = (j: number) => {
    if (j === 0) return slope(0);
    if (j === n - 1) return slope(n - 2);
    const l = slope(j - 1);
    const r = slope(j);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  };
  const a = keys[i] as Key;
  const b = keys[i + 1] as Key;
  const h = b[0] - a[0];
  const t = (f - a[0]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * a[1] +
    (t3 - 2 * t2 + t) * h * tangent(i) +
    (-2 * t3 + 3 * t2) * b[1] +
    (t3 - t2) * h * tangent(i + 1)
  );
}
