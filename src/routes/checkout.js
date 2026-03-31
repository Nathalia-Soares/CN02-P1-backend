import express from 'express';
import { asyncHandler, httpError } from '../utils/http.js';
import { newId } from '../utils/id.js';
import { checkoutSchema, parseOrThrow } from '../utils/validation.js';

export function checkoutRouter(tableClients) {
  const router = express.Router();
  const productsTable = tableClients.products;
  const customersTable = tableClients.customers;
  const ordersTable = tableClients.orders;

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const payload = parseOrThrow(checkoutSchema, req.body);

      // valida cliente
      await customersTable.getEntity('CUSTOMER', payload.customerId);

      // valida itens e calcula total
      const validatedItems = [];
      let total = 0;

      for (const item of payload.items) {
        const product = await productsTable.getEntity('PRODUCT', item.productId);
        const unitPrice = Number(product.price);
        const availableQty = Number(product.quantity);

        if (Number.isNaN(unitPrice) || unitPrice <= 0) {
          throw httpError(400, 'Produto com preço inválido');
        }
        if (item.expectedUnitPrice !== unitPrice) {
          throw httpError(400, 'Valor do produto divergente do catálogo', {
            productId: item.productId,
            expected: item.expectedUnitPrice,
            current: unitPrice
          });
        }
        if (item.quantity > availableQty) {
          throw httpError(400, 'Quantidade indisponível em estoque', {
            productId: item.productId,
            requested: item.quantity,
            available: availableQty
          });
        }

        const lineTotal = unitPrice * item.quantity;
        total += lineTotal;
        validatedItems.push({
          productId: item.productId,
          brand: product.brand,
          model: product.model,
          unitPrice,
          quantity: item.quantity,
          lineTotal
        });
      }

      // atualiza estoque
      for (const item of validatedItems) {
        const product = await productsTable.getEntity('PRODUCT', item.productId);
        const nextQty = Number(product.quantity) - Number(item.quantity);
        const updated = {
          partitionKey: 'PRODUCT',
          rowKey: item.productId,
          brand: product.brand,
          model: product.model,
          price: Number(product.price),
          quantity: nextQty,
          imageUrl: product.imageUrl || '',
          imageBlobName: product.imageBlobName || '',
          createdAt: product.createdAt || new Date().toISOString()
        };
        await productsTable.updateEntity(updated, 'Replace', { etag: product.etag });
      }

      const orderId = newId('ord');
      const now = new Date().toISOString();
      const orderEntity = {
        partitionKey: payload.customerId,
        rowKey: orderId,
        total,
        paymentMethod: payload.paymentMethod,
        deliveryMethod: payload.deliveryMethod,
        status: 'created',
        itemsJson: JSON.stringify(validatedItems),
        createdAt: now
      };
      await ordersTable.createEntity(orderEntity);

      res.status(201).json({
        id: orderId,
        customerId: payload.customerId,
        total,
        paymentMethod: payload.paymentMethod,
        deliveryMethod: payload.deliveryMethod,
        status: 'created',
        items: validatedItems,
        createdAt: now
      });
    })
  );

  return router;
}
