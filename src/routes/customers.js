import express from 'express';
import { escapeODataString } from '../azure/tables.js';
import { asyncHandler } from '../utils/http.js';
import { newId } from '../utils/id.js';
import { coerceText } from '../utils/coerce.js';
import { parseOrThrow, customerSchema } from '../utils/validation.js';

export function customersRouter(tableClients) {
  const router = express.Router();
  const customersTable = tableClients.customers;
  const ordersTable = tableClients.orders;

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { email } = req.query;
      const filters = ["PartitionKey eq 'CUSTOMER'"];
      if (email) filters.push(`email eq '${escapeODataString(email)}'`);

      const items = [];
      for await (const entity of customersTable.listEntities({ queryOptions: { filter: filters.join(' and ') } })) {
        items.push(mapCustomerEntity(entity));
      }
      res.json({ items });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const entity = await customersTable.getEntity('CUSTOMER', req.params.id);
      res.json(mapCustomerEntity(entity));
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const data = parseOrThrow(customerSchema, req.body);
      const customerId = newId('cus');
      const entity = {
        partitionKey: 'CUSTOMER',
        rowKey: customerId,
        name: data.name,
        email: data.email,
        phone: data.phone || '',
        address: data.address || '',
        createdAt: new Date().toISOString()
      };
      await customersTable.createEntity(entity);
      res.status(201).json(mapCustomerEntity(entity));
    })
  );

  router.put(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      const existing = await customersTable.getEntity('CUSTOMER', id);
      const data = parseOrThrow(customerSchema.partial(), req.body);

      const updated = {
        partitionKey: 'CUSTOMER',
        rowKey: id,
        name: data.name ?? existing.name,
        email: data.email ?? existing.email,
        phone: data.phone ?? existing.phone ?? '',
        address: data.address ?? existing.address ?? '',
        createdAt: existing.createdAt || new Date().toISOString()
      };
      await customersTable.updateEntity(updated, 'Replace', { etag: existing.etag });
      res.json(mapCustomerEntity(updated));
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      await customersTable.deleteEntity('CUSTOMER', req.params.id);
      res.status(204).send();
    })
  );

  router.get(
    '/:id/orders',
    asyncHandler(async (req, res) => {
      const customerId = req.params.id;
      const items = [];
      for await (const entity of ordersTable.listEntities({
        queryOptions: { filter: `PartitionKey eq '${escapeODataString(customerId)}'` }
      })) {
        items.push(mapOrderEntity(entity));
      }
      items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      res.json({ items });
    })
  );

  return router;
}

function mapCustomerEntity(entity) {
  return {
    id: entity.rowKey ?? entity.RowKey,
    name: coerceText(entity.name),
    email: coerceText(entity.email),
    phone: coerceText(entity.phone),
    address: coerceText(entity.address),
    createdAt: coerceText(entity.createdAt)
  };
}

function mapOrderEntity(entity) {
  let items = [];
  try {
    items = JSON.parse(coerceText(entity.itemsJson) || '[]');
  } catch {
    items = [];
  }
  return {
    id: entity.rowKey ?? entity.RowKey,
    customerId: entity.partitionKey ?? entity.PartitionKey,
    total: Number(entity.total || 0),
    paymentMethod: coerceText(entity.paymentMethod),
    deliveryMethod: coerceText(entity.deliveryMethod),
    status: coerceText(entity.status),
    items,
    createdAt: coerceText(entity.createdAt)
  };
}
