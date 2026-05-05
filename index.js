const dbManager = require("./src/db/manager");
const operations = require("./src/index");
const utils = require("./src/utils/formatter");

const createManager = (config) => {
    const { query, getDB, healthCheck, closeAll } = dbManager(config);
    return { query, getDB, healthCheck, closeAll };
};

const opsFactory = (dbInstance, Models) => {
    const find = operations.find(dbInstance, Models);
    const create = operations.create(dbInstance, Models);
    const update = operations.update(dbInstance, Models);
    const remove = operations.remove(dbInstance, Models);
    return { find, create, update, remove };
};

module.exports = {
    createManager,
    operations: opsFactory,
    utils,
};
