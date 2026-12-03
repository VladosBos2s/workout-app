const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_GOALS = new Set(['bulk', 'cut', 'maintain']);
const ALLOWED_MUSCLE_GROUPS = new Set([
  'Грудные',
  'Спина',
  'Ноги',
  'Плечи',
  'Бицепс',
  'Трицепс',
  'Кардио',
]);

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return null;
  }
  return email;
}

function validatePassword(raw, { isRegistration = false } = {}) {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { valid: false, error: 'EMAIL_PASSWORD_REQUIRED' };
  }
  // Защита от усечения bcrypt (72 байта) и CPU DoS длинными строками
  if (Buffer.byteLength(raw, 'utf8') > 72) {
    return { valid: false, error: 'PASSWORD_TOO_LONG' };
  }
  if (isRegistration && raw.length < 8) {
    return { valid: false, error: 'WEAK_PASSWORD' };
  }
  return { valid: true };
}

function sanitizeOptionalText(raw, maxLen = 1000) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function validateVideoUrl(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { valid: true, value: null };
  }
  if (typeof raw !== 'string' || raw.length > 500) {
    return { valid: false, error: 'INVALID_VIDEO_URL' };
  }
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'INVALID_VIDEO_URL' };
    }
    return { valid: true, value: parsed.toString() };
  } catch (_e) {
    return { valid: false, error: 'INVALID_VIDEO_URL' };
  }
}

function validateExercisePayload(body) {
  const titleRu = sanitizeOptionalText(body?.title_ru, 150);
  const titleEn = sanitizeOptionalText(body?.title_en, 150);
  const muscleGroup = typeof body?.muscleGroup === 'string' ? body.muscleGroup.trim() : '';

  if (!titleRu || !titleEn) {
    return { valid: false, error: 'INVALID_EXERCISE_TITLE' };
  }
  if (!ALLOWED_MUSCLE_GROUPS.has(muscleGroup)) {
    return { valid: false, error: 'INVALID_MUSCLE_GROUP' };
  }

  const videoCheck = validateVideoUrl(body?.video);
  if (!videoCheck.valid) {
    return videoCheck;
  }

  const defaultWeight = Number(body?.default_weight ?? 0);
  const defaultSets = Number(body?.default_sets ?? 3);
  if (!Number.isFinite(defaultWeight) || defaultWeight < 0 || defaultWeight > 1000) {
    return { valid: false, error: 'INVALID_EXERCISE_NUMBERS' };
  }
  if (!Number.isInteger(defaultSets) || defaultSets < 1 || defaultSets > 20) {
    return { valid: false, error: 'INVALID_EXERCISE_NUMBERS' };
  }

  const defaultReps = sanitizeOptionalText(String(body?.default_reps ?? '8-12'), 30) || '8-12';

  const wBeginner =
    body?.weight_beginner !== undefined ? Number(body.weight_beginner) : Math.round(defaultWeight * 0.7);
  const wIntermediate =
    body?.weight_intermediate !== undefined ? Number(body.weight_intermediate) : defaultWeight;
  const wAdvanced =
    body?.weight_advanced !== undefined ? Number(body.weight_advanced) : Math.round(defaultWeight * 1.3);

  return {
    valid: true,
    value: {
      title_ru: titleRu,
      title_en: titleEn,
      muscleGroup,
      description_ru: sanitizeOptionalText(body?.description_ru, 2000),
      description_en: sanitizeOptionalText(body?.description_en, 2000),
      default_weight: defaultWeight,
      default_sets: defaultSets,
      default_reps: defaultReps,
      weight_beginner: Math.max(0, wBeginner),
      weight_intermediate: Math.max(0, wIntermediate),
      weight_advanced: Math.max(0, wAdvanced),
      video: videoCheck.value,
    },
  };
}

function validateUserParameters(body) {
  const weight = body?.weight !== undefined && body?.weight !== null && body?.weight !== '' ? Number(body.weight) : null;
  const height = body?.height !== undefined && body?.height !== null && body?.height !== '' ? Number(body.height) : null;
  const age = body?.age !== undefined && body?.age !== null && body?.age !== '' ? Number(body.age) : null;
  const activityLevel =
    body?.activityLevel !== undefined && body?.activityLevel !== null && body?.activityLevel !== ''
      ? Number(body.activityLevel)
      : null;
  const goal = typeof body?.goal === 'string' && body.goal.trim() ? body.goal.trim() : null;

  if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 350)) {
    return { valid: false, error: 'INVALID_USER_PARAMETERS' };
  }
  if (height !== null && (!Number.isFinite(height) || height < 80 || height > 260)) {
    return { valid: false, error: 'INVALID_USER_PARAMETERS' };
  }
  if (age !== null && (!Number.isInteger(age) || age < 10 || age > 120)) {
    return { valid: false, error: 'INVALID_USER_PARAMETERS' };
  }
  if (activityLevel !== null && (!Number.isFinite(activityLevel) || activityLevel < 1 || activityLevel > 2.5)) {
    return { valid: false, error: 'INVALID_USER_PARAMETERS' };
  }
  if (goal !== null && !ALLOWED_GOALS.has(goal)) {
    return { valid: false, error: 'INVALID_USER_PARAMETERS' };
  }

  return {
    valid: true,
    value: { weight, height, age, activityLevel, goal },
  };
}

function validatePlanDays(days) {
  if (!Array.isArray(days) || days.length === 0 || days.length > 14) {
    return { valid: false, error: 'INVALID_PLAN_DAYS' };
  }

  const cleanedDays = [];
  for (const day of days) {
    const rawTitle = day?.dayName || day?.name || day?.title;
    const title = sanitizeOptionalText(typeof rawTitle === 'string' ? rawTitle : '', 120) || 'Trainer Workout Plan';

    if (!Array.isArray(day?.exercises) || day.exercises.length > 30) {
      return { valid: false, error: 'INVALID_PLAN_EXERCISES' };
    }

    const cleanedExercises = [];
    for (const ex of day.exercises) {
      const exerciseId = Number(ex?.exerciseId ?? ex?.id);
      const sets = Number(ex?.sets ?? 3);
      const weight = Number(ex?.weight ?? ex?.baseLoad ?? 0);
      const reps = sanitizeOptionalText(String(ex?.reps ?? '10'), 30) || '10';

      if (!Number.isInteger(exerciseId) || exerciseId <= 0) {
        return { valid: false, error: 'INVALID_PLAN_EXERCISES' };
      }
      if (!Number.isInteger(sets) || sets < 1 || sets > 20) {
        return { valid: false, error: 'INVALID_PLAN_EXERCISES' };
      }
      if (!Number.isFinite(weight) || weight < 0 || weight > 1000) {
        return { valid: false, error: 'INVALID_PLAN_EXERCISES' };
      }

      cleanedExercises.push({ exerciseId, sets, reps, weight });
    }

    cleanedDays.push({ title, exercises: cleanedExercises });
  }

  return { valid: true, value: cleanedDays };
}

module.exports = {
  normalizeEmail,
  validatePassword,
  sanitizeOptionalText,
  validateVideoUrl,
  validateExercisePayload,
  validateUserParameters,
  validatePlanDays,
};
