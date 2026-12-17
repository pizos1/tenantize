
const mariadb = require("mariadb");

module.exports = (config) => {
    if (!config || typeof config !== "object") {
        throw new Error("Missing database configuration");
    }

    if (!config.dbName || !config.dbUser) {
        throw new Error("Missing dbName or dbUser configuration");
    }

    const validateDatabaseName = (name) => {
        if (
            typeof name !== "string" ||
            !/^[a-zA-Z0-9_]+$/.test(name) ||
            name.length > 64
        ) {
            throw new Error("Invalid database name");
        }
    };

    validateDatabaseName(config.dbName);

    const pools = new Map();

    let closing = false;

    const getDB = async (dbName = config.dbName) => {
        if (closing) {
            throw new Error("Database manager is closing");
        }

        validateDatabaseName(dbName);

        if (pools.has(dbName)) {
            return pools.get(dbName);
        }

        const pool = mariadb.createPool({
            host: config.host || "localhost",
            user: config.dbUser,
            password: config.dbPassword,
            database: dbName,
            connectionLimit: 5,
        });

        pools.set(dbName, pool);

        return pool;
    };

    const healthCheck = async () => {
        const results = {};

        for (const [dbName, pool] of pools.entries()) {
            let conn = null;

            try {
                conn = await pool.getConnection();
                await conn.ping();

                results[dbName] = { healthy: true };
            } catch (err) {
                results[dbName] = {
                    healthy: false,
                    error: err.message,
                };
            } finally {
                if (conn) conn.release();
            }
        }

        return results;
    };

    const closeAll = async () => {
        if (closing) {
            throw new Error("Database manager is already closing");
        }

        closing = true;

        try {
            const currentPools = [...pools.values()];

            const results = await Promise.allSettled(
                currentPools.map((pool) => pool.end())
            );

            pools.clear();

            const errors = results
                .filter((result) => result.status === "rejected")
                .map((result) => result.reason);

            if (errors.length > 0) {
                throw new Error(
                    `Failed to close ${errors.length} database pool(s): ${
                        errors.map((err) => err.message).join(", ")
                    }`
                );
            }
        } finally {
            closing = false;
        }
    };

    const resolveTenant = async (tenantId) => {
        if (
            tenantId === undefined ||
            tenantId === null ||
            tenantId === ""
        ) {
            throw new Error("Missing tenant ID");
        }

        const master = await getDB(config.dbName);

        const tenantRows = await master.query(
            "SELECT tenant FROM tenants WHERE id_tenant = ?",
            [tenantId]
        );

        if (!tenantRows || tenantRows.length === 0) {
            throw new Error(`Tenant not found: ${tenantId}`);
        }

        const tenantName = tenantRows[0].tenant;

        validateDatabaseName(tenantName);

        const databaseName = `${config.dbName}_${tenantName}`;

        validateDatabaseName(databaseName);

        return databaseName;
    };

    const query = async (opt, queryStr, params = []) => {
        const tenantId = opt?.id_tenant;

        const tenantDatabase = await resolveTenant(tenantId);

        const db = await getDB(tenantDatabase);

        return db.query(queryStr, params);
    };

    return {
        query,
        getDB,
        healthCheck,
        closeAll,
    };
};
