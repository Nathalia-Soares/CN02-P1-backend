import { BlobServiceClient } from '@azure/storage-blob';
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

export function getBlobServiceClient() {
  return BlobServiceClient.fromConnectionString(requireConnectionString());
}

export async function ensureContainer() {
  const service = getBlobServiceClient();
  const containerClient = service.getContainerClient(config.azure.blobContainerName);
  await containerClient.createIfNotExists();
  return containerClient;
}

function getBlobEndpointBase() {
  const cs = config.azure.connectionString || '';
  const match = cs.match(/BlobEndpoint=([^;]+)/i);
  const endpoint = match?.[1] ? String(match[1]).trim() : '';
  if (!endpoint) {
    throw httpError(500, 'BlobEndpoint ausente na connection string');
  }
  return endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
}

export function buildBlobUrlForName(blobName) {
  const base = getBlobEndpointBase();
  const container = config.azure.blobContainerName;
  const encodedName = encodeURIComponent(blobName).replace(/%2F/g, '/');
  return `${base}/${container}/${encodedName}`;
}

export function buildPublicBlobUrl(blobUrl) {
  const sas = (config.azure.blobSasToken || '').trim();
  if (!sas) return blobUrl;

  // Se o client já traz SAS na URL, não anexa novamente.
  // (Evita querystring duplicada do tipo sv=...&sig=...&sv=...&sig=...)
  if (blobUrl.includes('?')) return blobUrl;

  return `${blobUrl}?${sas}`;
}
