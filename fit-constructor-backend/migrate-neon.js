require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('./db');

const TRANSLATIONS_EN_PL = {
  1: {
    en: ['Barbell Bench Press', 'Compound barbell press on a flat bench targeting chest, front delts, and triceps.'],
    pl: ['Wyciskanie sztangi leżąc', 'Podstawowe ćwiczenie wielostawowe na ławce płaskiej angażujące klatkę piersiową, przedni akton barków i triceps.'],
  },
  2: {
    en: ['Hammer Strength Chest Press', 'Machine chest press for safe, isolated pectoral contraction at the end of a workout.'],
    pl: ['Wyciskanie na maszynie Hammer', 'Bezpieczne ćwiczenie na maszynie pozwalające mocno dopompować klatkę piersiową pod koniec treningu.'],
  },
  3: {
    en: ['Incline Dumbbell Press', '30-degree incline dumbbell press focusing on upper chest with full range of motion.'],
    pl: ['Wyciskanie hantli na ławce skośnej', 'Wyciskanie hantli pod kątem 30° z akcentem na górną część klatki piersiowej i pełny zakres ruchu.'],
  },
  4: {
    en: ['Incline Barbell Bench Press', 'Incline barbell press targeting the upper and inner pectoral fibers.'],
    pl: ['Wyciskanie sztangi na skosie dodatnim', 'Wyciskanie sztangi na ławce skośnej rozwijające górną część mięśni piersiowych.'],
  },
  5: {
    en: ['Wide-Grip Lat Pulldown', 'Upper cable pulldown to the chest building lat width and a V-taper back.'],
    pl: ['Ściąganie drążka wyciągu górnego', 'Ściąganie drążka szerokim chwytem do klatki rozwijające najszerszy grzbietu i sylwetkę V.'],
  },
  6: {
    en: ['Seated Cable Row', 'Seated horizontal cable row targeting mid-back, traps, and rhomboids.'],
    pl: ['Przyciąganie linki wyciągu dolnego siedząc', 'Wiosłowanie na wyciągu dolnym budujące grubość środkowej części pleców i mięśnie równoległoboczne.'],
  },
  7: {
    en: ['One-Arm Dumbbell Row', 'Bench-supported unilateral row correcting muscular imbalances and working the lats deeply.'],
    pl: ['Wiosłowanie hantlem w oparciu o ławkę', 'Ćwiczenie jednostronne wyrównujące dysproporcje siłowe i głęboko angażujące mięsień najszerszy grzbietu.'],
  },
  8: {
    en: ['Weighted Pull-Ups', 'Classic pull-ups with added weight developing lats, upper back, and biceps.'],
    pl: ['Podciąganie na drążku z obciążeniem', 'Bazowe ćwiczenie na drążku budujące szerokość pleców oraz siłę ramion.'],
  },
  9: {
    en: ['T-Bar Row', 'Heavy bent-over T-bar row focused on overall back thickness.'],
    pl: ['Wiosłowanie półsztangą (T-Bar)', 'Ciężkie ćwiczenie bazowe budujące gęstość i grubość mięśni grzbietu.'],
  },
  10: {
    en: ['Smith Machine Squat', 'Guided barbell squat in the Smith machine offering high stability for quads and glutes.'],
    pl: ['Przysiad na suwnicy Smitha', 'Stabilny wariant przysiadu ze sztangą prowadzoną, bezpieczny dla odcinka lędźwiowego.'],
  },
  11: {
    en: ['Hack Squat', 'Machine hack squat placing strong mechanical tension on the quadriceps.'],
    pl: ['Przysiad na maszynie Hack (Hack Squat)', 'Przysiad w maszynie z silnym akcentem na mięśnie czworogłowe ud.'],
  },
  12: {
    en: ['Romanian Deadlift (RDL)', 'Hip-hinge barbell movement targeting hamstrings and glutes.'],
    pl: ['Martwy ciąg rumuński (RDL)', 'Ćwiczenie z ruchem zawiasowym w biodrze mocno angażujące dwugłowe ud oraz pośladki.'],
  },
  13: {
    en: ['Leg Press', 'Heavy sled leg press developing quadriceps and glute strength.'],
    pl: ['Wypychanie ciężaru na suwnicy (Leg Press)', 'Ćwiczenie w maszynie pozwalające bezpiecznie wygenerować dużą objętość na uda i pośladki.'],
  },
  14: {
    en: ['Bulgarian Split Squat', 'Rear-foot-elevated split squat building unilateral leg strength and glutes.'],
    pl: ['Przysiady bułgarskie', 'Wykroki z tylną nogą na ławce intensywnie rozwijające czworogłowe ud, pośladki i stabilizację.'],
  },
  15: {
    en: ['Standing Overhead Barbell Press', 'Compound overhead press building front/side delts, triceps, and core stability.'],
    pl: ['Wyciskanie sztangi nad głowę stojąc (OHP)', 'Bazowe ćwiczenie siłowe rozwijające całą obręcz barkową, triceps oraz stabilizację tułowia.'],
  },
  16: {
    en: ['Dumbbell Lateral Raises', 'Isolation movement for medial delts creating broader shoulders.'],
    pl: ['Wznosy hantli bokiem', 'Ćwiczenie izolowane na boczny akton barków nadające sylwetce szerokości.'],
  },
  17: {
    en: ['Arnold Dumbbell Press', 'Rotational overhead dumbbell press hitting all three deltoid heads.'],
    pl: ['Wyciskanie hantli sposobem Arnolda', 'Wyciskanie z rotacją nadgarstków angażujące wszystkie trzy aktony mięśni naramiennych.'],
  },
  18: {
    en: ['Reverse Pec Deck Fly', 'Machine rear-delt fly improving posture and shoulder balance.'],
    pl: ['Odwrotne rozpiętki na maszynie (Butterfly)', 'Izolowane ćwiczenie na tylny akton barków poprawiające postawę i stabilność stawu ramiennego.'],
  },
  19: {
    en: ['Barbell Upright Row', 'Compound pull toward the upper chest targeting side delts and traps.'],
    pl: ['Podciąganie sztangi wzdłuż tułowia', 'Ćwiczenie złożone angażujące boczne aktony barków oraz mięśnie czworoboczne.'],
  },
  20: {
    en: ['One-Arm Preacher Dumbbell Curl', 'Strict preacher bench dumbbell curl isolating the lower biceps without momentum.'],
    pl: ['Uginanie ramienia z hantlem na modlitewniku', 'Ścisła izolacja bicepsa na modlitewniku eliminująca bujanie tułowiem.'],
  },
  21: {
    en: ['EZ-Bar Preacher Curl', 'Classic barbell preacher curl for biceps peak and strict overload.'],
    pl: ['Uginanie ramion ze sztangą na modlitewniku', 'Klasyczne ćwiczenie ze sztangą łamaną budujące masę i szczyt bicepsa.'],
  },
  22: {
    en: ['Cable Rope Hammer Curl', 'Low-pulley rope curl maintaining constant tension across the biceps and brachialis.'],
    pl: ['Uginanie ramion z linką wyciągu dolnego', 'Stałe napięcie linki w całym zakresie ruchu świetnie rozwija biceps oraz mięsień ramienny.'],
  },
  23: {
    en: ['Cable Triceps Pushdown', 'Upper-cable triceps extension evenly working all three heads of the triceps.'],
    pl: ['Prostowanie ramion na wyciągu górnym', 'Podstawowe ćwiczenie izolowane równomiernie rozwijające wszystkie głowy tricepsa.'],
  },
  24: {
    en: ['Overhead Cable Rope Triceps Extension', 'Overhead rope extension stretching the long head of the triceps for maximum hypertrophy.'],
    pl: ['Prostowanie ramion z linką znad głowy', 'Ćwiczenie w pełnym rozciągnięciu długiej głowy tricepsa dające silny bodziec wzrostowy.'],
  },
  25: {
    en: ['Dumbbell Skull Crushers', 'Lying dumbbell triceps extension emphasizing the long head with joint-friendly grip.'],
    pl: ['Wyciskanie francuskie hantli leżąc', 'Izolowane ćwiczenie na ławce mocno rozciągające długą głowę tricepsa (ciężar dla jednego hantla).'],
  },
  26: {
    en: ['Standing Machine Calf Raise', 'Full-range standing calf raise targeting the gastrocnemius muscle.'],
    pl: ['Wspięcia na palce stojąc na maszynie', 'Pełnozakresowe ćwiczenie rozwijające mięsień brzuchaty łydki.'],
  },
  27: {
    en: ['Seated Calf Raise', 'Bent-knee calf raise isolating the deep soleus muscle.'],
    pl: ['Wspięcia na palce siedząc na maszynie', 'Izolacja mięśnia płaszczkowatego łydki w pozycji siedzącej.'],
  },
  28: {
    en: ['Leg Press Calf Raise', 'Heavy toe press on the leg press sled with deep ankle stretch.'],
    pl: ['Wspięcia na palce na suwnicy', 'Wspięcia na platformie suwnicy pozwalające pracować z dużym obciążeniem.'],
  },
  29: {
    en: ['Treadmill Jogging', 'Steady-state zone-2 treadmill run at 120-140 BPM for fat oxidation and endurance.'],
    pl: ['Bieżnia — bieg w tempie umiarkowanym', 'Bieg w strefie tlenowej 120–140 ud./min wspierający spalanie tkanki tłuszczowej i wydolność.'],
  },
  30: {
    en: ['Incline / Brisk Walking', 'Low-impact steady walking ideal for active recovery and joint-friendly fat loss.'],
    pl: ['Marsz na bieżni', 'Najbezpieczniejsza dla stawów forma cardio idealna na redukcję i dni regeneracyjne.'],
  },
  31: {
    en: ['StairMaster Climber', 'Continuous stair climbing combining high calorie burn with glute and leg conditioning.'],
    pl: ['Schody treningowe (StairMaster)', 'Intensywne cardio łączące wysokie spalanie kalorii z pracą pośladków i ud.'],
  },
  32: {
    en: ['Stationary Bike', 'Knee-friendly stationary cycling at 120-140 BPM.'],
    pl: ['Rower stacjonarny', 'Bezpieczne dla kolan i kręgosłupa cardio w równym tempie 120–140 ud./min.'],
  },
  33: {
    en: ['Elliptical Trainer', 'Full-body low-impact cardio engaging arms and legs simultaneously.'],
    pl: ['Orbitrek (Trenażer eliptyczny)', 'Płynne cardio angażujące górę i dół ciała bez obciążania stawów.'],
  },
};

async function migrate() {
  if (!process.env.DATABASE_URL) {
    console.error('ОШИБКА: В .env не задан DATABASE_URL (вставь строку подключения из Neon).');
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    console.log('1/3 Создание таблиц и индексов в PostgreSQL (Neon)...');
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(32) NOT NULL DEFAULT 'user',
        weight NUMERIC(6,2),
        height NUMERIC(6,2),
        age INTEGER,
        activity_level NUMERIC(5,3),
        goal VARCHAR(32),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (LOWER(email));

      CREATE TABLE IF NOT EXISTS exercises (
        id SERIAL PRIMARY KEY,
        title_ru VARCHAR(255) NOT NULL,
        title_en VARCHAR(255) NOT NULL,
        title_pl VARCHAR(255),
        muscle_group VARCHAR(64) NOT NULL,
        description_ru TEXT,
        description_en TEXT,
        description_pl TEXT,
        default_weight NUMERIC(6,2) NOT NULL DEFAULT 0,
        default_sets INTEGER NOT NULL DEFAULT 3,
        default_reps VARCHAR(64) NOT NULL DEFAULT '8-12',
        weight_beginner NUMERIC(6,2) NOT NULL DEFAULT 0,
        weight_intermediate NUMERIC(6,2) NOT NULL DEFAULT 0,
        weight_advanced NUMERIC(6,2) NOT NULL DEFAULT 0,
        video TEXT
      );

      ALTER TABLE exercises ADD COLUMN IF NOT EXISTS title_pl VARCHAR(255);
      ALTER TABLE exercises ADD COLUMN IF NOT EXISTS description_pl TEXT;

      CREATE TABLE IF NOT EXISTS workouts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS workouts_user_id_idx ON workouts (user_id);

      CREATE TABLE IF NOT EXISTS workout_exercises (
        id SERIAL PRIMARY KEY,
        workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
        exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
        sets INTEGER NOT NULL DEFAULT 3,
        reps VARCHAR(64) NOT NULL DEFAULT '8-12',
        weight NUMERIC(6,2) NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS workout_exercises_workout_id_idx ON workout_exercises (workout_id);
    `);

    console.log('2/3 Загрузка базовых 33 упражнений (RU / EN / PL)...');
    const rawJson = fs.readFileSync(path.join(__dirname, 'exercises.json'), 'utf8');
    const exercises = JSON.parse(rawJson);

    for (const ex of exercises) {
      const tr = TRANSLATIONS_EN_PL[ex.id];
      const titleRu = ex.title;
      const descRu = ex.description || '';
      const titleEn = tr ? tr[ 'en' ][0] : ex.title;
      const descEn = tr ? tr[ 'en' ][1] : descRu;
      const titlePl = tr ? tr[ 'pl' ][0] : titleEn;
      const descPl = tr ? tr[ 'pl' ][1] : descEn;

      const wBeg = Number(ex.loads?.beginner ?? 0) || 0;
      const wInt = Number(ex.loads?.intermediate ?? 0) || 0;
      const wAdv = Number(ex.loads?.advanced ?? 0) || 0;
      const defSets =
        typeof ex.sets === 'object' && ex.sets !== null
          ? Number(ex.sets['full-body'] || 3)
          : Number(ex.sets || 3);
      const defReps = String(ex.reps || '8-12');

      await client.query(
        `INSERT INTO exercises (
          id,
          title_ru, title_en, title_pl,
          muscle_group,
          description_ru, description_en, description_pl,
          default_weight, default_sets, default_reps,
          weight_beginner, weight_intermediate, weight_advanced,
          video
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (id) DO UPDATE SET
          title_ru = EXCLUDED.title_ru,
          title_en = EXCLUDED.title_en,
          title_pl = EXCLUDED.title_pl,
          muscle_group = EXCLUDED.muscle_group,
          description_ru = EXCLUDED.description_ru,
          description_en = EXCLUDED.description_en,
          description_pl = EXCLUDED.description_pl,
          default_weight = EXCLUDED.default_weight,
          default_sets = EXCLUDED.default_sets,
          default_reps = EXCLUDED.default_reps,
          weight_beginner = EXCLUDED.weight_beginner,
          weight_intermediate = EXCLUDED.weight_intermediate,
          weight_advanced = EXCLUDED.weight_advanced`,
        [
          ex.id,
          titleRu,
          titleEn,
          titlePl,
          ex.muscleGroup,
          descRu,
          descEn,
          descPl,
          wInt,
          defSets,
          defReps,
          wBeg,
          wInt,
          wAdv,
          null,
        ]
      );
    }

    await client.query(`
      SELECT setval(
        pg_get_serial_sequence('exercises', 'id'),
        COALESCE((SELECT MAX(id) FROM exercises), 1),
        true
      );
    `);

    await client.query('COMMIT');
    console.log(`3/3 Готово! Загружено ${exercises.length} упражнений (RU + EN + PL), база Neon полностью настроена.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Ошибка миграции:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
