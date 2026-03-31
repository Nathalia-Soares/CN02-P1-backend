import dotenv from 'dotenv';

dotenv.config();

function extractSasFromConnectionString(connectionString) {
  if (!connectionString) return '';
  const match = connectionString.match(/SharedAccessSignature=([^;]+)/i);
  return match?.[1] ? String(match[1]).trim() : '';
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  azure: {
    connectionString: process.env.AZURE_STORAGE_CONNECTION_STRING,
    blobContainerName: process.env.AZURE_BLOB_CONTAINER_NAME ?? 'nathaliasoaresblob',
    blobSasToken:
      process.env.AZURE_BLOB_SAS_TOKEN ||
      extractSasFromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING),
    tables: {
      products: process.env.AZURE_TABLE_PRODUCTS ?? 'NathaliaProducts',
      customers: process.env.AZURE_TABLE_CUSTOMERS ?? 'NathaliaCustomers',
      orders: process.env.AZURE_TABLE_ORDERS ?? 'NathaliaOrders'
    }
  }
};
