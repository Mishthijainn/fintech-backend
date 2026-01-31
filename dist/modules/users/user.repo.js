"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserRepository = void 0;
const db_1 = require("../../core/db");
class UserRepository {
    static async findByEmail(email) {
        return await db_1.db.selectFrom('users')
            .selectAll()
            .where('email', '=', email)
            .executeTakeFirst();
    }
    static async findById(id) {
        return await db_1.db.selectFrom('users')
            .selectAll()
            .where('id', '=', id)
            .executeTakeFirst();
    }
    static async create(user) {
        return await db_1.db.insertInto('users')
            .values(user)
            .returningAll()
            .executeTakeFirstOrThrow();
    }
}
exports.UserRepository = UserRepository;
