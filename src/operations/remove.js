module.exports = function (dbInstance, Models) {
    const { query } = dbInstance;

    return async function remove(opts) {
        let { tenant, table, delete_id, where, id_utente } = opts || {};

        if (!table) throw new Error("Missing table option");
        if (!delete_id && (!where || Object.keys(where).length === 0))
            throw new Error("Missing delete_id or where option");

        const Model = Models[table] || {};
        const attrs = Model.attributes || {};
        const tableAbbreviation =
            Model.tableAbbreviation || table.substring(0, 1);

        const whereClause = [];
        const whereValues = [];

        if (delete_id) {
            let pkAttr = Object.keys(attrs).find(
                (k) =>
                    attrs[k] &&
                    (attrs[k].primaryKey === true || attrs[k].primaryKey),
            );
            if (!pkAttr) {
                pkAttr = "id";
            }
            const column =
                attrs[pkAttr] && attrs[pkAttr].columnName
                    ? attrs[pkAttr].columnName
                    : pkAttr;
            whereClause.push(`${tableAbbreviation}.${column} = ?`);
            whereValues.push(delete_id);
        } else {
            for (const key in where) {
                const column =
                    attrs[key] && attrs[key].columnName
                        ? attrs[key].columnName
                        : key;
                whereClause.push(`${tableAbbreviation}.\`${column}\` = ?`);
                whereValues.push(where[key]);
            }
        }
        if (whereClause.length === 0)
            throw new Error("No valid where conditions provided");

        const sql = `DELETE FROM \`${table}\` AS ${tableAbbreviation} WHERE ${whereClause.join(" AND ")}`;

        return await query({ id_tenant: tenant, id_utente }, sql, whereValues);
    };
};
