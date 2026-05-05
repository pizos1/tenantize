module.exports = function (dbInstance, Models) {
    const { query } = dbInstance;

    return async function create(opts) {
        const { inputs, table, tenant, allowedFields, excludes, id_utente } =
            opts;

        if (!inputs || !table) {
            throw new Error("Missing inputs or table option");
        }

        const Model = Models[table] || {};
        const attrs = Model.attributes || {};
        const operations = ["calculate", "validate", "formatDb"];

        const whiteList =
            Array.isArray(allowedFields) && allowedFields.length > 0
                ? allowedFields
                : null;
        const excluded = Array.isArray(excludes) ? excludes : [];
        const columns = [];
        const placeholders = [];
        const values = [];

        const keysToProcess = whiteList || [
            ...new Set([...Object.keys(inputs), ...Object.keys(attrs)]),
        ];

        for (const key of keysToProcess) {
            const attr = attrs[key] || {};
            if (!attr.type && !attr.columnName) continue;
            if (excluded.includes(key)) continue;

            const colName = attr.columnName || key;
            let valueToProcess = inputs[key];

            for (const op of operations) {
                if (typeof attr[op] !== "function") continue;
                if (op === "validate" && valueToProcess === undefined) continue;

                const result = attr[op](valueToProcess, inputs);
                if (op !== "formatDb" && result === false)
                    throw new Error(`Validation failed for field ${key}`);
                if (result != null && typeof result !== "boolean")
                    valueToProcess = result;
            }

            if (valueToProcess === undefined) continue;
            columns.push(colName);
            placeholders.push("?");
            values.push(valueToProcess);
        }

        if (columns.length === 0) throw new Error("No valid fields to insert");

        const tableName = table.includes("-") ? `\`${table}\`` : table;
        const sql = `INSERT INTO ${tableName} (\`${columns.join("`, `")}\`) VALUES (${placeholders.join(", ")})`;

        const result = await query(
            { id_tenant: tenant, id_utente },
            sql,
            values,
        );

        return Number(result.insertId);
    };
};
