# tenantize

WIP ORM npm package to perform CRUD actions on a multi-tenant system.

## How it Works

Tenantize routes queries to tenant-specific databases using a naming convention: `${dbName}_${tenant}`.

### Setup

```javascript
const dbManager = require("tenantize/src/db/manager");
const operations = require("tenantize/src");

const config = {
    host: "localhost",
    dbName: "app",
    dbUser: "root",
    dbPassword: "secret",
};

const { query, healthCheck, closeAll } = dbManager(config);

const Models = {
    users: {
        tableAbbreviation: "u",
        attributes: {
            id: { type: "number", columnName: "id", primaryKey: true },
            name: { type: "string", columnName: "full_name" },
            email: { type: "string" },
            createdAt: {
                type: "timestamp",
                columnName: "created_at",
                calculate: () => new Date(),
            },
        },
    },
};

const find = operations.find({ query }, Models);
const create = operations.create({ query }, Models);
const update = operations.update({ query }, Models);
const remove = operations.remove({ query }, Models);
```

### Find

```javascript
const result = await find({
  tenant: 1,
  table: "users",
  where: { name: { Like: "John" } },
  limit: 10,
  offset: 0,
  sortingField: "created_at",       // or use orderBy for simple string
  sortingDirection: "DESC",        // ASC or DESC
  includePrivates: false,
  excludes: ["password"]
});

// Filtering operators: Like, Between, In, JSON_CONTAINS, Or

// Sorting: use sortingField + sortingDirection OR simple orderBy string
orderBy: "created_at",
```

#### OR Conditions

```javascript
const result = await find({
    tenant: 1,
    table: "users",
    where: {
        Or: [{ status: "active" }, { status: "pending" }],
    },
});

// Nested AND/OR
where: {
    Or: [{ status: "active", type: "A" }, { status: "pending" }];
}
```

### Create

```javascript
const id = await create({
    tenant: 1,
    table: "users",
    inputs: { name: "John Doe", email: "john@example.com" },
    allowedFields: ["name", "email"],
});
```

### Update

```javascript
await update({
    tenant: 1,
    table: "users",
    where: { id: 5 },
    inputs: { name: "Jane Doe" },
});
```

### Delete

```javascript
await remove({
    tenant: 1,
    table: "users",
    delete_id: 5,
});
// Or use where: { id: 5 }
```

### Health Check

```javascript
const status = await healthCheck();
// Returns { "app": { healthy: true }, "app_tenant1": { healthy: true } }

await closeAll(); // Close all connections
```

## Model Attributes

```javascript
{
  attributes: {
    fieldName: {
      type: "string" | "number" | "timestamp",
      columnName: "db_column_name",
      private: true,        // exclude from find by default
      primaryKey: true,
      calculate: (value, row) => computedValue,
      validate: (value, row) => boolean,
      formatDb: (value, row) => formattedValue
    }
  }
}
```
