# CN02 P1 — Backend (Node.js + Express + Azure Blob/Table)

API do projeto (somente backend), com persistência no **Azure Table Storage** e imagens no **Azure Blob Storage**.

## Pré-requisitos

- Node.js 18+ (recomendado 20+)
- (Opcional) Docker + Docker Compose
- Acesso a um Storage Account no Azure com **Blob** e **Table** habilitados

## Configuração (.env)

1. Copie `./.env.example` para `./.env`.
2. Preencha as variáveis:

- `PORT` (padrão: `4000`)
- `CORS_ORIGINS`
  - Lista separada por vírgula (ex.: `http://localhost:5173,http://127.0.0.1:5173`)
  - Pode usar `*` para permitir qualquer origem (útil em ambientes publicados)
- `AZURE_STORAGE_CONNECTION_STRING`
  - Recomenda-se usar connection string com SAS (incluindo `BlobEndpoint=...;TableEndpoint=...;SharedAccessSignature=...`)
- `AZURE_BLOB_CONTAINER_NAME` (padrão: `nathaliasoaresblob`)
- `AZURE_TABLE_PRODUCTS` (padrão: `NathaliaProducts`)
- `AZURE_TABLE_CUSTOMERS` (padrão: `NathaliaCustomers`)
- `AZURE_TABLE_ORDERS` (padrão: `NathaliaOrders`)
- `AZURE_BLOB_SAS_TOKEN` (opcional)
  - Se você já usa `AZURE_STORAGE_CONNECTION_STRING` com `SharedAccessSignature`, pode deixar vazio.

Observações:
- O backend **cria/garante** automaticamente o container e as tabelas no startup.
- Renomear tabelas no `.env` faz o backend passar a usar/criar **tabelas novas** (não move dados).

## Rodar local (Node)

```bash
cd backend
npm install
npm run dev
```

API sobe em `http://localhost:4000`.

## Rodar com Docker

### Opção A — Docker Compose

```bash
cd backend
docker compose up --build
```

### Opção B — Docker run

```bash
cd backend
docker build -t cn02-p1-backend .
docker run --rm -p 4000:4000 --env-file .env cn02-p1-backend
```

## Endpoints

Base URL: `http://localhost:4000`

- `GET /api/health`
- `GET /api/products`
- `GET /api/products/:id`
- `POST /api/products` (multipart/form-data: `brand`, `model`, `price`, `quantity`, `image`)
- `PUT /api/products/:id` (multipart/form-data)
- `DELETE /api/products/:id`

- `GET /api/customers`
- `GET /api/customers/:id`
- `POST /api/customers`
- `PUT /api/customers/:id`
- `DELETE /api/customers/:id`
- `GET /api/customers/:id/orders`

- `POST /api/checkout`
- `GET /api/orders?customerId=<id>` (se implementado no route de orders)

## Estrutura de dados (Azure Table)

- Produtos: `PartitionKey = 'PRODUCT'`, `RowKey = <productId>`
- Clientes: `PartitionKey = 'CUSTOMER'`, `RowKey = <customerId>`
- Pedidos: `PartitionKey = <customerId>`, `RowKey = <orderId>`

## Deploy (Azure) — visão geral

O backend pode ser publicado como container (ex.: Azure App Service for Containers / Azure Container Apps), usando:

- Build/push da imagem para um **Azure Container Registry (ACR)**
- Configuração das env vars no serviço (`PORT=4000`, `WEBSITES_PORT=4000`, etc.)

Dica: para aplicar env vars em lote no App Service via Azure CLI, é comum usar um arquivo local (ex.: `azure-appsettings.json`).
Esse repositório já ignora esse arquivo em `./.gitignore`.
