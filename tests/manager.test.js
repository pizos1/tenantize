
jest.mock("mariadb", () => ({
    createPool: jest.fn(),
}));

const mariadb = require("mariadb");
const dbManager = require("../src/db/manager");

const config = {
    host: "localhost",
    dbName: "app",
    dbUser: "root",
    dbPassword: "password",
};

const createMockPool = (database, tenants = []) => ({
    query: jest.fn(async (sql) => {
        if (database === "app" && sql.includes("SELECT tenant")) {
            return tenants;
        }

        return [{ id: 1 }];
    }),
    getConnection: jest.fn(async () => ({
        ping: jest.fn(),
        release: jest.fn(),
    })),
    end: jest.fn().mockResolvedValue(undefined),
});

beforeEach(() => {
    jest.clearAllMocks();

    mariadb.createPool.mockImplementation((options) =>
        createMockPool(
            options.database,
            [{ tenant: "tenant_a" }]
        )
    );
});

describe("Database Manager", () => {
    test("should create independent managers", async () => {
        const managerA = dbManager(config);
        const managerB = dbManager(config);

        const poolA = await managerA.getDB("app");
        const poolB = await managerB.getDB("app");

        expect(poolA).not.toBe(poolB);
        expect(mariadb.createPool).toHaveBeenCalledTimes(2);
    });

    test("should reuse pools within the same manager", async () => {
        const manager = dbManager(config);

        const poolA = await manager.getDB("app");
        const poolB = await manager.getDB("app");

        expect(poolA).toBe(poolB);
        expect(mariadb.createPool).toHaveBeenCalledTimes(1);
    });

    test("should reject queries without a tenant", async () => {
        const manager = dbManager(config);

        await expect(
            manager.query({}, "SELECT 1")
        ).rejects.toThrow("Missing tenant ID");
    });

    test("should reject nonexistent tenants", async () => {
        const manager = dbManager(config);

        const masterPool = createMockPool("app", []);

        mariadb.createPool.mockReturnValue(masterPool);

        await expect(
            manager.query(
                { id_tenant: 999 },
                "SELECT 1"
            )
        ).rejects.toThrow("Tenant not found: 999");
    });

    test("should route queries to the correct tenant database", async () => {
        const manager = dbManager(config);

        const result = await manager.query(
            { id_tenant: 1 },
            "SELECT * FROM users",
            []
        );

        expect(result).toEqual([{ id: 1 }]);

        expect(mariadb.createPool).toHaveBeenCalledWith(
            expect.objectContaining({
                database: "app_tenant_a",
            })
        );
    });

    test("should close only its own pools", async () => {
        const managerA = dbManager(config);
        const managerB = dbManager(config);

        const poolA = await managerA.getDB("app");
        const poolB = await managerB.getDB("app");

        await managerA.closeAll();

        expect(poolA.end).toHaveBeenCalledTimes(1);
        expect(poolB.end).not.toHaveBeenCalled();
    });
});
