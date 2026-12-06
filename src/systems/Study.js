export const mode = new URLSearchParams(globalThis.location?.search).get('mode') === 'control'
  ? 'control' : 'adaptive';

export function storageKey(kind, condition = mode) {
  const base = `it-remembers:${kind}:v1`;
  return condition === 'control' ? `${base}:control` : base;
}
