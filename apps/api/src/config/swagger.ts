export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FreightFlow ERP & Logistics API',
    version: '1.0.0',
    description:
      'Modular monolith REST API for multi-tenant warehouse inventory, shipment tracking, and UAE 5% VAT invoicing.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        security: [],
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Login with email and password',
        security: [],
        responses: { '200': { description: 'JWT token and user profile' } },
      },
    },
    '/auth/demo': {
      post: {
        summary: 'One-click recruiter demo login',
        security: [],
        responses: { '200': { description: 'Demo admin JWT token' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get current authenticated user',
        responses: { '200': { description: 'Authenticated user profile' } },
      },
    },
    '/dashboard/summary': {
      get: {
        summary: 'Dashboard KPI aggregations',
        responses: { '200': { description: 'Inventory, shipment, and revenue KPIs' } },
      },
    },
    '/warehouses': {
      get: { summary: 'List warehouses', responses: { '200': { description: 'Array of warehouses' } } },
      post: { summary: 'Create warehouse', responses: { '201': { description: 'Created warehouse' } } },
    },
    '/inventory/products': {
      get: { summary: 'List products with total stock', responses: { '200': { description: 'Array of products' } } },
      post: { summary: 'Create product', responses: { '201': { description: 'Created product' } } },
    },
    '/inventory/adjust': {
      post: {
        summary: 'Transactional stock adjustment with immutable ledger entry',
        responses: { '200': { description: 'Updated stock level and movement record' } },
      },
    },
    '/inventory/movements': {
      get: {
        summary: 'Query immutable stock movement ledger',
        responses: { '200': { description: 'Array of stock movement audit entries' } },
      },
    },
    '/inventory/import/validate': {
      post: {
        summary: 'Dry-run CSV product validation with SHA-256 checksum and duplicate detection',
        responses: { '200': { description: 'Validation report with row-level statuses' } },
      },
    },
    '/inventory/import/commit': {
      post: {
        summary: 'Transactionally commit validated CSV rows and record AuditLog entry',
        responses: { '201': { description: 'Import commit summary' } },
      },
    },
    '/orders': {
      get: { summary: 'List orders and shipments', responses: { '200': { description: 'Array of orders' } } },
      post: {
        summary: 'Create order, atomically deduct stock, and generate UAE 5% VAT invoice',
        responses: { '201': { description: 'Created order with invoice' } },
      },
    },
    '/orders/{id}/status': {
      patch: {
        summary: 'Update shipment status',
        responses: { '200': { description: 'Updated order status' } },
      },
    },
    '/invoices': {
      get: { summary: 'List UAE VAT invoices', responses: { '200': { description: 'Array of invoices' } } },
    },
    '/invoices/{id}/status': {
      patch: { summary: 'Update invoice status (e.g. PAID)', responses: { '200': { description: 'Updated invoice' } } },
    },
  },
};
