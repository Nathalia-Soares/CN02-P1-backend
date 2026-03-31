import { TableClient, TableServiceClient } from '@azure/data-tables';
import { config } from '../config.js';
import { httpError } from '../utils/http.js';

function requireConnectionString() {
  if (!config.azure.connectionString) {
    throw httpError(
      500,
      'Azure connection string ausente (AZURE_STORAGE_CONNECTION_STRING)'
    );
  }
  return config.azure.connectionString;
}

export function getTableServiceClient() {
  return TableServiceClient.fromConnectionString(requireConnectionString());
}

export async function ensureTables() {
  const svc = getTableServiceClient();
  const names = Object.values(config.azure.tables);
  await Promise.all(names.map((name) => svc.createTable(name).catch(() => undefined)));

  const cs = requireConnectionString();
  return {
    products: TableClient.fromConnectionString(cs, config.azure.tables.products),
    customers: TableClient.fromConnectionString(cs, config.azure.tables.customers),
    orders: TableClient.fromConnectionString(cs, config.azure.tables.orders)
  };
}

export function escapeODataString(value) {
  return String(value).replace(/'/g, "''");
}
