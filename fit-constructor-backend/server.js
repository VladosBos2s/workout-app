require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcrypt');
const pool = require('./db');
const { signAuthToken, authenticateToken, requireAdmin } = require('./middleware/auth');
const {
  normalizeEmail,
  validatePassword,
  sanitizeOptionalText,
  validateExercisePayload,
  validateUserParameters,
  validatePlanDays,
} = require('./middleware/validators');

const app = express();

// Доверяем первому прокси (Render / Nginx), чтобы rate-limit считал реальный IP клиента
app.set('trust proxy', 1);

// Защитные HTTP-заголовки (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, скрытие X-Powered-By)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Настройка CORS по белому списку доменов из CORS_ORIGINS
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
  console.warn('[SECURITY WARNING] Переменная CORS_ORIGINS не задана — укажите разрешённые домены фронтенда.');
}

app.use(
  cors({
    origin(origin, callback) {
      // Разрешаем запросы без Origin (healthcheck / серверные вызовы) или если список пока не задан
      if (!origin || configuredOrigins.length === 0 || configuredOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS_NOT_ALLOWED'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept-Language'],
    maxAge: 86400,
  })
);

// Ограничение размера JSON-тела для защиты от переполнения памяти
app.use(express.json({ limit: '100kb' }));

// Общий лимит запросов к API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'TOO_MANY_REQUESTS' },
});

// Строгий лимит против перебора паролей и массовой регистрации
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'TOO_MANY_AUTH_ATTEMPTS' },
});

app.use('/api', apiLimiter);

const BCRYPT_ROUNDS = 12;
// Фиктивный хеш для защиты /api/login от перебора существующих email по времени ответа
const DUMMY_BCRYPT_HASH = '$2b$12$CwTycUXWue0Thq9StjUM0uJ8p3R6V7Y6z2W8m9j7k5Q4n1L0v3a2e';

function getSafeLang(req) {
  const header = String(req.headers['accept-language'] || '').toLowerCase();
  if (header.startsWith('pl')) return 'pl';
  if (header.startsWith('ru')) return 'ru';
  return 'en';
}

function getLocalizedExerciseExpr(lang, alias = '') {
  const p = alias ? `${alias}.` : '';
  if (lang === 'pl') {
    return {
      titleExpr: `COALESCE(NULLIF(${p}title_pl, ''), NULLIF(${p}title_en, ''), ${p}title_ru)`,
      descExpr: `COALESCE(NULLIF(${p}description_pl, ''), NULLIF(${p}description_en, ''), ${p}description_ru)`,
    };
  }
  if (lang === 'en') {
    return {
      titleExpr: `COALESCE(NULLIF(${p}title_en, ''), ${p}title_ru)`,
      descExpr: `COALESCE(NULLIF(${p}description_en, ''), ${p}description_ru)`,
    };
  }
  return {
    titleExpr: `${p}title_ru`,
    descExpr: `${p}description_ru`,
  };
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('Healthcheck DB error:', err.message);
    return res.status(503).json({ status: 'degraded', db: 'disconnected' });
  }
});

// 1. РЕГИСТРАЦИЯ
app.post('/api/register', authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const pwdCheck = validatePassword(req.body?.password, { isRegistration: true });

    if (!email) {
      return res.status(400).json({ error: 'INVALID_EMAIL' });
    }
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.error });
    }

    const userCheck = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (userCheck.rows.length > 0) {
      return res.status(409).json({ error: 'USER_ALREADY_EXISTS' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);

    const newUser = await pool.query(
      "INSERT INTO users(email, password_hash, role) VALUES($1, $2, 'user') RETURNING id, email, role",
      [email, passwordHash]
    );

    const created = newUser.rows[0];
    const token = signAuthToken(created);

    return res.status(201).json({
      message: 'Registration successful!',
      token,
      email: created.email,
      role: created.role || 'user',
      userId: created.id,
    });
  } catch (err) {
    console.error('Registration error:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_REGISTRATION' });
  }
});

// 2. ВХОД
app.post('/api/login', authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const pwdCheck = validatePassword(req.body?.password, { isRegistration: false });

    if (!email || !pwdCheck.valid) {
      return res.status(400).json({ error: 'INVALID_CREDENTIALS' });
    }

    const userResult = await pool.query(
      'SELECT id, email, password_hash, role FROM users WHERE LOWER(email) = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      await bcrypt.compare(req.body.password, DUMMY_BCRYPT_HASH);
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }

    const user = userResult.rows[0];
    if (!user.password_hash) {
      return res.status(400).json({ error: 'OLD_ACCOUNT_RE_REGISTER' });
    }

    const validPassword = await bcrypt.compare(req.body.password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }

    const token = signAuthToken(user);

    return res.json({
      message: 'Login successful!',
      token,
      email: user.email,
      role: user.role || 'user',
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_LOGIN' });
  }
});

// 2.1. ПРОВЕРКА ТЕКУЩЕЙ СЕССИИ И ПРОФИЛЯ ПО ТОКЕНУ
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, role, weight, height, age, activity_level AS "activityLevel", goal FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'USER_NOT_FOUND' });
    }
    const u = result.rows[0];
    return res.json({
      id: u.id,
      email: u.email,
      role: u.role || 'user',
      parameters: {
        weight: u.weight,
        height: u.height,
        age: u.age,
        activityLevel: u.activityLevel,
        goal: u.goal,
      },
    });
  } catch (err) {
    console.error('Auth me error:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
});

// 3. СПИСОК УПРАЖНЕНИЙ (публичное чтение)
app.get('/api/exercises', async (req, res) => {
  try {
    const lang = getSafeLang(req);
    const { titleExpr, descExpr } = getLocalizedExerciseExpr(lang);

    const query = `
      SELECT
        id,
        ${titleExpr} AS title,
        muscle_group,
        ${descExpr} AS description,
        default_weight,
        default_sets,
        default_reps,
        weight_beginner,
        weight_intermediate,
        weight_advanced,
        video
      FROM exercises
      ORDER BY id ASC
    `;

    const result = await pool.query(query);

    const formattedExercises = result.rows.map((ex) => ({
      id: ex.id,
      title: ex.title,
      muscleGroup: ex.muscle_group,
      description: ex.description,
      unit: 'kg',
      loads: {
        beginner: Number(ex.weight_beginner || 0),
        intermediate: Number(ex.weight_intermediate || 0),
        advanced: Number(ex.weight_advanced || 0),
      },
      sets: ex.default_sets || 3,
      reps: ex.default_reps || '8-12',
      videoUrl: ex.video,
    }));

    return res.json(formattedExercises);
  } catch (err) {
    console.error('Error fetching exercises:', err.message);
    return res.status(500).json({ error: 'FAILED_TO_FETCH_EXERCISES' });
  }
});

// 4. ПОЛУЧЕНИЕ ПОЛНОГО ПЕРСОНАЛЬНОГО ПЛАНА ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ
app.get('/api/user-full-workouts', authenticateToken, async (req, res) => {
  try {
    const lang = getSafeLang(req);
    const { titleExpr, descExpr } = getLocalizedExerciseExpr(lang, 'e');

    // Обычный пользователь всегда получает только свои тренировки из проверенного JWT
    const userId = req.user.id;

    const rowsResult = await pool.query(
      `SELECT
          w.id AS workout_id,
          w.title AS "dayName",
          e.id AS exercise_id,
          ${titleExpr} AS title,
          e.muscle_group AS "muscleGroup",
          ${descExpr} AS description,
          e.video,
          we.sets,
          we.reps,
          we.weight
       FROM workouts w
       LEFT JOIN workout_exercises we ON we.workout_id = w.id
       LEFT JOIN exercises e ON we.exercise_id = e.id
       WHERE w.user_id = $1
       ORDER BY w.id ASC`,
      [userId]
    );

    const byWorkout = new Map();
    for (const row of rowsResult.rows) {
      if (!byWorkout.has(row.workout_id)) {
        byWorkout.set(row.workout_id, {
          dayName: row.dayName,
          exercises: [],
        });
      }
      if (row.exercise_id !== null) {
        byWorkout.get(row.workout_id).exercises.push({
          id: row.exercise_id,
          title: row.title,
          muscleGroup: row.muscleGroup,
          description: row.description,
          video: row.video,
          sets: row.sets,
          reps: row.reps,
          weight: row.weight,
        });
      }
    }

    return res.json(Array.from(byWorkout.values()));
  } catch (err) {
    console.error('Error fetching full plan:', err.message);
    return res.status(500).json({ error: 'FAILED_TO_FETCH_WORKOUT_PLAN' });
  }
});

// 5. ТРЕНИРОВКИ КОНКРЕТНОГО КЛИЕНТА (ТОЛЬКО ДЛЯ АДМИНА)
app.get('/api/admin/user-workouts', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const email = normalizeEmail(req.query?.email);
    if (!email) {
      return res.status(400).json({ error: 'INVALID_EMAIL' });
    }

    const userResult = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'USER_NOT_FOUND' });
    }
    const userId = userResult.rows[0].id;

    const workouts = await pool.query(
      'SELECT id, title AS "dayName", created_at AS date FROM workouts WHERE user_id = $1 ORDER BY id ASC',
      [userId]
    );

    return res.json(workouts.rows);
  } catch (err) {
    console.error('Admin panel error:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
});

// 6. ПРОВЕРКА СУЩЕСТВОВАНИЯ КЛИЕНТА (ТОЛЬКО ДЛЯ АДМИНА)
app.post('/api/admin/check-user', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const targetEmail = normalizeEmail(req.body?.targetEmail);
    if (!targetEmail) {
      return res.status(400).json({ error: 'INVALID_EMAIL' });
    }

    const userResult = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [targetEmail]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'USER_NOT_FOUND' });
    }

    return res.status(200).json({ exists: true });
  } catch (err) {
    console.error('Error checking user:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_CHECKING_USER' });
  }
});

// 7. НАЗНАЧЕНИЕ ПЕРСОНАЛЬНОГО ПЛАНА КЛИЕНТУ В ТРАНЗАКЦИИ (ТОЛЬКО ДЛЯ АДМИНА)
app.post('/api/admin/set-user-plan', authenticateToken, requireAdmin, async (req, res) => {
  const targetEmail = normalizeEmail(req.body?.targetEmail);
  if (!targetEmail) {
    return res.status(400).json({ error: 'INVALID_EMAIL' });
  }

  const planCheck = validatePlanDays(req.body?.days);
  if (!planCheck.valid) {
    return res.status(400).json({ error: planCheck.error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userResult = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [targetEmail]);
    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'USER_NOT_FOUND' });
    }
    const userId = userResult.rows[0].id;

    await client.query(
      'DELETE FROM workout_exercises WHERE workout_id IN (SELECT id FROM workouts WHERE user_id = $1)',
      [userId]
    );
    await client.query('DELETE FROM workouts WHERE user_id = $1', [userId]);

    for (const day of planCheck.value) {
      const newWorkout = await client.query(
        'INSERT INTO workouts (user_id, title) VALUES ($1, $2) RETURNING id',
        [userId, day.title]
      );
      const workoutId = newWorkout.rows[0].id;

      for (const ex of day.exercises) {
        await client.query(
          `INSERT INTO workout_exercises (workout_id, exercise_id, sets, reps, weight)
           VALUES ($1, $2, $3, $4, $5)`,
          [workoutId, ex.exerciseId, ex.sets, ex.reps, ex.weight]
        );
      }
    }

    await client.query('COMMIT');
    return res.status(201).json({
      message: `Plan for user ${targetEmail} successfully created and saved!`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error saving trainer plan:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_ASSIGNING_PLAN' });
  } finally {
    client.release();
  }
});

// 8. ДОБАВЛЕНИЕ УПРАЖНЕНИЯ В БД (ТОЛЬКО ДЛЯ АДМИНА)
app.post('/api/exercises', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const check = validateExercisePayload(req.body);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    const v = check.value;

    const newExercise = await pool.query(
      `INSERT INTO exercises (
        title_ru,
        title_en,
        muscle_group,
        description_ru,
        description_en,
        default_weight,
        default_sets,
        default_reps,
        weight_beginner,
        weight_intermediate,
        weight_advanced,
        video
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        v.title_ru,
        v.title_en,
        v.muscleGroup,
        v.description_ru,
        v.description_en,
        v.default_weight,
        v.default_sets,
        v.default_reps,
        v.weight_beginner,
        v.weight_intermediate,
        v.weight_advanced,
        v.video,
      ]
    );

    return res.status(201).json({
      message: 'Exercise successfully added to database!',
      exercise: newExercise.rows[0],
    });
  } catch (err) {
    console.error('Error adding exercise:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_ADDING_EXERCISE' });
  }
});

// 9. СПИСОК СОХРАНЁННЫХ ТРЕНИРОВОК ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ
app.get('/api/saved-workouts', authenticateToken, async (req, res) => {
  try {
    const workoutsResult = await pool.query(
      'SELECT id, title AS "dayName", created_at AS date FROM workouts WHERE user_id = $1 ORDER BY id ASC',
      [req.user.id]
    );
    return res.json(workoutsResult.rows);
  } catch (err) {
    console.error('Error fetching saved workouts:', err.message);
    return res.status(500).json({ error: 'FAILED_TO_FETCH_SAVED_WORKOUTS' });
  }
});

// 10. СОХРАНЕНИЕ ТРЕНИРОВКИ ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ
app.post('/api/saved-workouts', authenticateToken, async (req, res) => {
  try {
    const dayName = sanitizeOptionalText(req.body?.dayName, 120);
    if (!dayName) {
      return res.status(400).json({ error: 'INVALID_WORKOUT_TITLE' });
    }

    const userId = req.user.id;
    const existingWorkout = await pool.query(
      'SELECT id FROM workouts WHERE user_id = $1 AND title = $2',
      [userId, dayName]
    );

    let workoutId;
    if (existingWorkout.rows.length > 0) {
      workoutId = existingWorkout.rows[0].id;
    } else {
      const newWorkout = await pool.query(
        'INSERT INTO workouts (user_id, title) VALUES ($1, $2) RETURNING id',
        [userId, dayName]
      );
      workoutId = newWorkout.rows[0].id;
    }

    return res.status(201).json({
      message: 'Workout successfully saved to database!',
      workout: { id: workoutId, dayName },
    });
  } catch (err) {
    console.error('Error saving workout:', err.message);
    return res.status(500).json({ error: 'FAILED_TO_SAVE_WORKOUT' });
  }
});

// 11. УДАЛЕНИЕ СВОЕЙ ТРЕНИРОВКИ (ЗАЩИТА ОТ IDOR + ТРАНЗАКЦИЯ)
app.delete('/api/saved-workouts/:id', authenticateToken, async (req, res) => {
  const workoutId = Number(req.params.id);
  if (!Number.isInteger(workoutId) || workoutId <= 0) {
    return res.status(400).json({ error: 'INVALID_WORKOUT_ID' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ownerCheck = await client.query(
      'SELECT id FROM workouts WHERE id = $1 AND user_id = $2',
      [workoutId, req.user.id]
    );
    if (ownerCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'WORKOUT_NOT_FOUND' });
    }

    await client.query('DELETE FROM workout_exercises WHERE workout_id = $1', [workoutId]);
    await client.query('DELETE FROM workouts WHERE id = $1 AND user_id = $2', [workoutId, req.user.id]);

    await client.query('COMMIT');
    return res.json({ message: 'Workout successfully deleted', id: String(workoutId) });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error deleting workout:', err.message);
    return res.status(500).json({ error: 'FAILED_TO_DELETE_WORKOUT' });
  } finally {
    client.release();
  }
});

// 12. ОБНОВЛЕНИЕ ПАРАМЕТРОВ ТЕЛА ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ
app.put('/api/user/parameters', authenticateToken, async (req, res) => {
  try {
    const check = validateUserParameters(req.body);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    const { weight, height, age, activityLevel, goal } = check.value;

    const updatedUser = await pool.query(
      `UPDATE users
       SET weight = $1, height = $2, age = $3, activity_level = $4, goal = $5
       WHERE id = $6
       RETURNING email, weight, height, age, activity_level AS "activityLevel", goal`,
      [weight, height, age, activityLevel, goal, req.user.id]
    );

    if (updatedUser.rows.length === 0) {
      return res.status(404).json({ error: 'USER_NOT_FOUND' });
    }

    return res.json({
      message: 'Parameters successfully updated in database!',
      user: updatedUser.rows[0],
    });
  } catch (err) {
    console.error('Error updating parameters:', err.message);
    return res.status(500).json({ error: 'SERVER_ERROR_UPDATING_PARAMETERS' });
  }
});

// Обработчик ошибок CORS и парсинга JSON без утечки стектрейсов клиенту
app.use((err, _req, res, _next) => {
  if (err && err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({ error: 'CORS_ORIGIN_DENIED' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'PAYLOAD_TOO_LARGE' });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'INVALID_JSON' });
  }
  console.error('Unhandled server error:', err?.message || err);
  return res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
});

// Гарантируем наличие польских колонок в любой подключённой БД (Neon / Supabase)
async function ensureSchema() {
  try {
    await pool.query(`
      ALTER TABLE exercises ADD COLUMN IF NOT EXISTS title_pl VARCHAR(255);
      ALTER TABLE exercises ADD COLUMN IF NOT EXISTS description_pl TEXT;
    `);
  } catch (err) {
    console.error('Schema check failed:', err.message);
  }
}

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  ensureSchema().finally(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
}

module.exports = app;
