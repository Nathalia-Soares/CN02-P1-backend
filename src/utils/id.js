import { nanoid } from 'nanoid';

export function newId(prefix = '') {
  const id = nanoid(12);
  return prefix ? `${prefix}_${id}` : id;
}
