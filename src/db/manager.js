const mariadb = require("mariadb");
const dbs = {};

module.exports = (config) => {
    const getDB = async (dbName) => {
        const targetDb = dbName || config.dbName;
        if (dbs[targetDb]) return dbs[targetDb];

        const pool = mariadb.createPool({
            host: config.host || "localhost",
            user: config.dbUser,
            password: config.dbPassword,
            database: targetDb,
            connectionLimit: 5,
        });

        dbs[targetDb] = pool;
        return pool;
    };

    const healthCheck = async () => {
        const results = {};
        for (const [dbName, pool] of Object.entries(dbs)) {
            let conn = null;
            try {
                conn = await pool.getConnection();
                await conn.ping();
                results[dbName] = { healthy: true };
            } catch (err) {
                results[dbName] = { healthy: false, error: err.message };
            } finally {
                if (conn) conn.release();
            }
        }
        return results;
    };

    const closeAll = async () => {
        for (const [dbName, pool] of Object.entries(dbs)) {
            await pool.end();
            delete dbs[dbName];
        }
    };

    const query = async (opt, queryStr, params) => {
        const tenantId = opt?.id_tenant || 1;
        const master = await getDB(config.dbName);

        const tenantRows = await master.query(
            "SELECT tenant FROM tenants WHERE id_tenant = ?",
            [tenantId],
        );
        const tenantName = `${config.dbName}_${tenantRows[0].tenant}`;

        const db = await getDB(tenantName);
        return db.query(queryStr, params);
    };

    return { query, getDB, healthCheck, closeAll };
};
