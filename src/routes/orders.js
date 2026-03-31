import express from 'express';
import { escapeODataString } from '../azure/tables.js';
import { asyncHandler } from '../utils/http.js';

export function ordersRouter(tableClients) {
  const router = express.Router();
  const ordersTable = tableClients.orders;

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { customerId } = req.query;
      if (!customerId) {
        res.json({ items: [] });
        return;
      }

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

function mapOrderEntity(entity) {
  let items = [];
  try {
    items = JSON.parse(entity.itemsJson || '[]');
  } catch {
    items = [];
  }
  return {
    id: entity.rowKey ?? entity.RowKey,
    customerId: entity.partitionKey ?? entity.PartitionKey,
    total: Number(entity.total || 0),
    paymentMethod: entity.paymentMethod,
    deliveryMethod: entity.deliveryMethod,
    status: entity.status,
    items,
    createdAt: entity.createdAt || ''
  };
}
