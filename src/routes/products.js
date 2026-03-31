import express from 'express';
import multer from 'multer';
import { ensureContainer, buildBlobUrlForName, buildPublicBlobUrl } from '../azure/blob.js';
import { escapeODataString } from '../azure/tables.js';
import { asyncHandler } from '../utils/http.js';
import { newId } from '../utils/id.js';
import { coerceText } from '../utils/coerce.js';
import { parseOrThrow, productSchema } from '../utils/validation.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export function productsRouter(tableClients) {
  const router = express.Router();
  const productsTable = tableClients.products;

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { brand, model, minPrice, maxPrice } = req.query;
      const filters = ["PartitionKey eq 'PRODUCT'"];
      if (brand) filters.push(`brand eq '${escapeODataString(brand)}'`);
      if (model) filters.push(`model eq '${escapeODataString(model)}'`);
      if (minPrice !== undefined && minPrice !== '') filters.push(`price ge ${Number(minPrice)}`);
      if (maxPrice !== undefined && maxPrice !== '') filters.push(`price le ${Number(maxPrice)}`);

      const entities = [];
      for await (const entity of productsTable.listEntities({ queryOptions: { filter: filters.join(' and ') } })) {
        entities.push(entity);
      }

      res.json({ items: entities.map(mapProductEntity) });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const entity = await productsTable.getEntity('PRODUCT', req.params.id);
      res.json(mapProductEntity(entity));
    })
  );

  router.post(
    '/',
    upload.single('image'),
    asyncHandler(async (req, res) => {
      const data = parseOrThrow(productSchema, req.body);

      const productId = newId('prd');
      let imageUrl = '';
      let imageBlobName = '';

      if (req.file) {
        const container = await ensureContainer();
        const ext = (req.file.originalname.split('.').pop() || 'jpg').toLowerCase();
        imageBlobName = `${productId}.${ext}`;
        const blobClient = container.getBlockBlobClient(imageBlobName);
        await blobClient.uploadData(req.file.buffer, {
          blobHTTPHeaders: { blobContentType: req.file.mimetype || 'application/octet-stream' }
        });
        imageUrl = buildPublicBlobUrl(buildBlobUrlForName(imageBlobName));
      }

      const entity = {
        partitionKey: 'PRODUCT',
        rowKey: productId,
        brand: data.brand,
        model: data.model,
        price: data.price,
        quantity: data.quantity,
        imageUrl,
        imageBlobName,
        createdAt: new Date().toISOString()
      };

      await productsTable.createEntity(entity);
      res.status(201).json(mapProductEntity(entity));
    })
  );

  router.put(
    '/:id',
    upload.single('image'),
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      const existing = await productsTable.getEntity('PRODUCT', id);
      const data = parseOrThrow(productSchema.partial(), req.body);

      let imageUrl = existing.imageUrl || '';
      let imageBlobName = existing.imageBlobName || '';

      if (req.file) {
        const container = await ensureContainer();
        const ext = (req.file.originalname.split('.').pop() || 'jpg').toLowerCase();
        imageBlobName = `${id}.${ext}`;
        const blobClient = container.getBlockBlobClient(imageBlobName);
        await blobClient.uploadData(req.file.buffer, {
          blobHTTPHeaders: { blobContentType: req.file.mimetype || 'application/octet-stream' }
        });
        imageUrl = buildPublicBlobUrl(buildBlobUrlForName(imageBlobName));
      }

      const updated = {
        partitionKey: 'PRODUCT',
        rowKey: id,
        brand: data.brand ?? existing.brand,
        model: data.model ?? existing.model,
        price: data.price ?? existing.price,
        quantity: data.quantity ?? existing.quantity,
        imageUrl,
        imageBlobName,
        createdAt: existing.createdAt || new Date().toISOString()
      };

      await productsTable.updateEntity(updated, 'Replace', { etag: existing.etag });
      res.json(mapProductEntity(updated));
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      await productsTable.deleteEntity('PRODUCT', id);
      res.status(204).send();
    })
  );

  return router;
}

function mapProductEntity(entity) {
  const blobName = entity.imageBlobName || '';
  const dynamicImageUrl = blobName ? buildPublicBlobUrl(buildBlobUrlForName(blobName)) : '';

  return {
    id: entity.rowKey ?? entity.RowKey,
    brand: coerceText(entity.brand),
    model: coerceText(entity.model),
    price: Number(entity.price),
    quantity: Number(entity.quantity),
    imageUrl: dynamicImageUrl || entity.imageUrl || '',
    createdAt: coerceText(entity.createdAt)
  };
}
