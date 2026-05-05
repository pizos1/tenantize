const validateIdentifier = (value, fieldName) => {
  if (!value) return;
  const validPattern = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
  if (!validPattern.test(value)) {
    throw new Error(`Invalid ${fieldName}: must be a valid identifier`);
  }
};

const buildConditions = (whereObj, attrs, sqlArgs) => {
  return Object.keys(whereObj).map((key) => {
    const value = whereObj[key];

    if (key.toLowerCase() === "or" && Array.isArray(value)) {
      const orConditions = value.map((condition) => {
        const innerConditions = buildConditions(condition, attrs, sqlArgs);
        return `(${innerConditions.join(" AND ")})`;
      });
      return `(${orConditions.join(" OR ")})`;
    }

    let column;
    let alias = "t";
    column = attrs[key]?.columnName || key;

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
    }

    sqlArgs.push(value);
    return `\`${alias}\`.\`${column}\` = ?`;
  });
};

describe("validateIdentifier", () => {
  test("accepts valid identifiers", () => {
    expect(() => validateIdentifier("user_id", "groupBy")).not.toThrow();
    expect(() => validateIdentifier("created_at", "orderBy")).not.toThrow();
    expect(() => validateIdentifier("_private", "groupBy")).not.toThrow();
  });

  test("rejects invalid identifiers", () => {
    expect(() => validateIdentifier("user; DROP TABLE", "groupBy")).toThrow();
    expect(() => validateIdentifier("123abc", "orderBy")).toThrow();
    expect(() => validateIdentifier("user-name", "groupBy")).toThrow();
    expect(() => validateIdentifier("", "groupBy")).not.toThrow();
  });

  test("handles undefined/null", () => {
    expect(() => validateIdentifier(undefined, "groupBy")).not.toThrow();
    expect(() => validateIdentifier(null, "orderBy")).not.toThrow();
  });
});

describe("buildConditions OR support", () => {
  test("handles simple OR conditions", () => {
    const sqlArgs = [];
    const attrs = {};
    const where = {
      Or: [{ status: "active" }, { status: "pending" }]
    };
    const result = buildConditions(where, attrs, sqlArgs);
    expect(result[0]).toBe("((`t`.`status` = ?) OR (`t`.`status` = ?))");
    expect(sqlArgs).toEqual(["active", "pending"]);
  });

  test("handles nested OR with AND", () => {
    const sqlArgs = [];
    const attrs = {};
    const where = {
      Or: [
        { status: "active", type: "A" },
        { status: "pending" }
      ]
    };
    const result = buildConditions(where, attrs, sqlArgs);
    expect(result[0]).toBe("((`t`.`status` = ? AND `t`.`type` = ?) OR (`t`.`status` = ?))");
  });

  test("handles simple where without OR", () => {
    const sqlArgs = [];
    const attrs = {};
    const where = { status: "active" };
    const result = buildConditions(where, attrs, sqlArgs);
    expect(result).toEqual(["`t`.`status` = ?"]);
    expect(sqlArgs).toEqual(["active"]);
  });
});