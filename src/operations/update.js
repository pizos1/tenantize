module.exports = function (dbInstance, Models) {
    const { query } = dbInstance;

    return async function update(opts) {
        const { tenant, table, where, inputs, allowedFields, id_utente } = opts;

        if (!table || !where || !inputs)
            throw new Error("Missing table, tenant, where or values option");

        const Model = Models[table] || {};
        const attrs = Model.attributes || {};
        const operations = ["calculate", "validate", "formatDb"];

        let whitelist = null;
        if (Array.isArray(allowedFields) && allowedFields.length) {
            whitelist = allowedFields;
        } else if (Object.keys(attrs).length) {
            whitelist = Object.keys(attrs);
        }

        const finalUpdates = {};
        for (const key in inputs) {
            const attrDef = attrs[key];
            const isPhysicalColumn =
                attrDef && (attrDef.type || attrDef.columnName);
            const isPrivate = attrDef && attrDef.private;
            const isAllowed = !whitelist || whitelist.includes(key);

            if (
                !isPhysicalColumn ||
                isPrivate ||
                !isAllowed ||
                inputs[key] === undefined
            ) {
                continue;
            }

            const dbCol = attrDef.columnName || key;
            let valueToUpdate = inputs[key];

            for (const op of operations) {
                if (typeof attrs[key]?.[op] === "function") {
                    const result = attrs[key][op](valueToUpdate, inputs);
                    if (result === false) {
                        throw new Error(`Validation failed for field ${key}`);
                    }

                    if (
                        result !== undefined &&
                        result !== null &&
                        typeof result !== "boolean"
                    ) {
                        valueToUpdate = result;
                    }
                }
            }
            finalUpdates[dbCol] = valueToUpdate;
        }

        if (Object.keys(finalUpdates).length === 0) {
            throw new Error("No valid fields provided for update");
        }

        const setClause = Object.keys(finalUpdates)
            .map((k) => `\`${k}\` = ?`)
            .join(", ");
        const updateValues = Object.values(finalUpdates);

        const whereKeys = Object.keys(where);
        if (whereKeys.length === 0)
            throw new Error("Where clause cannot be empty");

        const whereClause = whereKeys
            .map((k) => {
                const attr = attrs[k];
                const colName = attr && attr.columnName ? attr.columnName : k;
                return `\`${colName}\` = ?`;
            })
            .join(" AND ");
        const whereValues = whereKeys.map((k) => where[k]);

        const params = [...updateValues, ...whereValues];
        const queryStr = `UPDATE \`${table}\` SET ${setClause} WHERE ${whereClause}`;

        return await query({ id_tenant: tenant, id_utente }, queryStr, params);
    };
};
