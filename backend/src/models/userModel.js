const db = require('../config/db');

const User = {
    findByEmail: async (email) => {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        return rows[0];
    },

    create: async (userData) => {
        const { name, email, password, verification_code, code_expires_at } = userData;
        const [result] = await db.execute(
            'INSERT INTO users (name, email, password, verification_code, code_expires_at) VALUES (?, ?, ?, ?, ?)',
            [name, email, password, verification_code, code_expires_at]
        );
        return result.insertId;
    },

    updateCode: async (email, verification_code, code_expires_at) => {
        await db.execute(
            'UPDATE users SET verification_code = ?, code_expires_at = ? WHERE email = ?',
            [verification_code, code_expires_at, email]
        );
    },

    verifyUser: async (email) => {
        await db.execute(
            'UPDATE users SET is_verified = 1, verification_code = NULL, code_expires_at = NULL WHERE email = ?',
            [email]
        );
    }
};

module.exports = User;