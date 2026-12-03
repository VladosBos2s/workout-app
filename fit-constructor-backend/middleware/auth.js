const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../db');

// Никогда не используем предсказуемый статический ключ в коде:
// если JWT_SECRET не задан в окружении, генерируем криптостойкий случайный ключ на время жизни процесса.
let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.trim().length < 32) {
  JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn(
    '[SECURITY WARNING] JWT_SECRET не задан или короче 32 символов. ' +
      'Сгенерирован временный ключ в памяти (сессии сбросятся при перезапуске сервера). ' +
      'Задайте надёжный JWT_SECRET в переменных окружения!'
  );
}

const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '7d';

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      role: user.role || 'user',
    },
    JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: TOKEN_TTL,
    }
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'AUTHORIZATION_REQUIRED' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'AUTHORIZATION_REQUIRED' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role || 'user',
    };
    return next();
  } catch (_err) {
    return res.status(401).json({ error: 'INVALID_OR_EXPIRED_TOKEN' });
  }
}

async function requireAdmin(req, res, next) {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'AUTHORIZATION_REQUIRED' });
    }

    // Проверяем актуальную роль пользователя в БД на случай отзыва прав до истечения токена
    const result = await pool.query('SELECT id, email, role FROM users WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0 || result.rows[0].role !== 'admin') {
      return res.status(403).json({ error: 'ACCESS_DENIED_ADMIN_REQUIRED' });
    }

    req.user.role = result.rows[0].role;
    req.user.email = result.rows[0].email;
    return next();
  } catch (err) {
    console.error('Admin verification error:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
}

module.exports = {
  signAuthToken,
  authenticateToken,
  requireAdmin,
};
