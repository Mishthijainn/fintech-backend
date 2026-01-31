import { db } from '../../core/db';
import { UserTable } from '../../core/db.types';

export class UserRepository {
    static async findByEmail(email: string) {
        return await db.selectFrom('users')
            .selectAll()
            .where('email', '=', email)
            .executeTakeFirst();
    }

    static async findById(id: string) {
        return await db.selectFrom('users')
            .selectAll()
            .where('id', '=', id)
            .executeTakeFirst();
    }

    static async create(user: Omit<UserTable, 'id' | 'created_at' | 'updated_at' | 'role' | 'is_2fa_enabled' | 'two_factor_secret' | 'backup_codes'> & { role?: 'ADMIN' | 'USER' | 'FINANCE' }) {
        return await db.insertInto('users')
            .values(user)
            .returningAll()
            .executeTakeFirstOrThrow();
    }
}
