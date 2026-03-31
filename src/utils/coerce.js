function isBufferJson(value) {
  return (
    value &&
    typeof value === 'object' &&
    value.type === 'Buffer' &&
    Array.isArray(value.data) &&
    value.data.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
  );
}

export function coerceText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  if (value instanceof Date) return value.toISOString();

  // Azure Table pode devolver Binário como Uint8Array/Buffer; e logs/export podem trazer JSON do Buffer.
  if (value instanceof Uint8Array) return Buffer.from(value).toString('utf8');
  if (isBufferJson(value)) return Buffer.from(value.data).toString('utf8');

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
