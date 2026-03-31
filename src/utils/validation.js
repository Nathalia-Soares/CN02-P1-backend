import { z } from 'zod';

export const productSchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  price: z.coerce.number().positive(),
  quantity: z.coerce.number().int().nonnegative()
});

export const customerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(6).max(30).optional().default(''),
  address: z.string().min(1).optional().default('')
});

export const checkoutSchema = z.object({
  customerId: z.string().min(1),
  paymentMethod: z.enum(['pix', 'credit_card', 'debit_card', 'boleto', 'cash']),
  deliveryMethod: z.enum(['pickup', 'delivery']),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        expectedUnitPrice: z.coerce.number().positive()
      })
    )
    .min(1)
});

export function parseOrThrow(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.flatten();
    const err = new Error('Validation error');
    err.status = 400;
    err.details = details;
    throw err;
  }
  return result.data;
}
