const _ = require("lodash");

module.exports = function (dbInstance, Models) {
  const { query, pagination } = dbInstance;

  return async function find(opts) {
    const {
      tenant,
      table,
      where,
      joins,
      limit,
      offset,
      orderBy,
      groupBy,
      includePrivates = false,
      excludes,
      id_utente,
      sortingField,
      sortingDirection,
    } = opts;

    if (!table || !tenant) {
      throw new Error("Missing table or tenant option");
    }

    const Model = Models[table] || {};
    const tableAbbreviation = Model.tableAbbreviation || table.substring(0, 1);
    let attrs = Model.attributes || {};

    const selectColumns = [];
    const operations = ["calculate", "validate", "formatDb"];

    for (const key of Object.keys(attrs)) {
      const attr = attrs[key];
      const columnName = attr.columnName || key;

      if (!attr.type && !attr.columnName) continue;

      if (excludes && (excludes.includes(key) || excludes.includes(columnName))) {
        continue;
      }

      if (attr.private && !includePrivates) continue;

      selectColumns.push(
        `${tableAbbreviation}.\`${columnName}\` AS \`${key}\``
      );
    }

    if (joins && Array.isArray(joins)) {
      joins.forEach((join) => {
        if (join.select && Array.isArray(join.select)) {
          const jAbbr = join.tableAbbreviation || join.table.substring(0, 1);
          join.select.forEach((col) => {
            selectColumns.push(`${jAbbr}.\`${col}\` AS \`${col}\``);
          });
        }
      });
    }

    const selectClause = selectColumns.join(", ");
    let sql = `SELECT ${selectClause} FROM \`${table}\` AS ${tableAbbreviation}`;
    let countSql = `SELECT COUNT(*) as total FROM \`${table}\` AS ${tableAbbreviation}`;
    const sqlArgs = [];

    if (joins && Array.isArray(joins)) {
      joins.forEach((join) => {
        const jAbbr =
          join.tableAbbreviation || join.table.substring(0, 1);
        const joinType =
          join.type?.toUpperCase() === 'LEFT' ? 'LEFT JOIN' :
            join.type?.toUpperCase() === 'RIGHT' ? 'RIGHT JOIN' :
              'JOIN';
        const joinString = ` ${joinType} \`${join.table}\` AS ${jAbbr} ON ${join.on}`;
        sql += joinString;
        countSql += joinString;
      });
    }

    if (where && Object.keys(where).length > 0) {
      const conditions = Object.keys(where).map((key) => {
        const value = where[key];
        let column;
        let alias;

        if (key.includes(".")) {
          const parts = key.split(".");
          alias = parts[0];
          const actualKey = parts[1];
          column = attrs[actualKey]?.columnName || actualKey;
        } else {
          alias = tableAbbreviation;
          column = attrs[key]?.columnName || key;
        }

        if (value && typeof value === "object" && !Array.isArray(value)) {
          if (value.Between) {
            sqlArgs.push(value.Between[0], value.Between[1]);
            return `\`${alias}\`.\`${column}\` BETWEEN ? AND ?`;
          }
          if (value.Like) {
            sqlArgs.push(`%${value.Like}%`);
            return `\`${alias}\`.\`${column}\` LIKE ?`;
          }
          if (value.In && Array.isArray(value.In)) {
            sqlArgs.push(...value.In);
            const placeholders = value.In.map(() => "?").join(", ");
            return `\`${alias}\`.\`${column}\` IN (${placeholders})`;
          }
          if (value.JSON_CONTAINS) {
            if (
              typeof value.JSON_CONTAINS === "object" &&
              value.JSON_CONTAINS.path
            ) {
              const path = value.JSON_CONTAINS.path || "$";
              sqlArgs.push(
                JSON.stringify(value.JSON_CONTAINS.value),
              );
              return `JSON_CONTAINS (\`${alias}\`.\`${column}\`, ?, '${path}')`;
            }
            sqlArgs.push(JSON.stringify(value.JSON_CONTAINS));
            return `JSON_CONTAINS (\`${alias}\`.\`${column}\`, ?)`;
          }
        }

        sqlArgs.push(value);
        return `\`${alias}\`.\`${column}\` = ?`;
      });

      const whereClause = ` WHERE ${conditions.join(" AND ")}`;
      sql += whereClause;
      countSql += whereClause;
    }

    const countResult = await query(
      { id_tenant: tenant, id_utente },
      countSql,
      sqlArgs
    );
    const total = countResult[0]?.total || 0;

    if (groupBy) sql += ` GROUP BY ${groupBy}`;
    if (orderBy) sql += ` ORDER BY ${orderBy}`;

    if (limit) {
      sql += pagination({
        limit: Number(limit),
        offset: offset ? Number(offset) : undefined,
        sortingField,
        sortingDirection,
      });
    }

    const data = await query(
      { id_tenant: tenant, id_utente },
      sql,
      sqlArgs
    );

    const result = data.map((row) => {
      for (const key in attrs) {
        const attr = attrs[key];
        if (!attr.type && !attr.columnName) continue;

        let value = row[key];
        for (const op of operations) {
          if (typeof attr[op] !== "function") continue;
          if (op === "validate" && value === undefined) continue;

          const opResult = attr[op](value, row);

          if (op === "validate" && opResult === false) {
            throw new Error(`Validation failed for field ${key} with value ${value}`);
          }

          if (opResult !== undefined && typeof opResult !== "boolean") {
            value = opResult;
          }
        }
        row[key] = value;
      }
      return row;
    });

    const page = offset !== undefined && limit ? Math.floor(offset / limit) + 1 : 1;
    const totalPages = limit ? Math.ceil(total / limit) : 1;

    return {
      data: result,
      count: total,
      pagination: {
        page,
        limit: limit || total,
        totalPages,
        total,
      },
    };
  };
};