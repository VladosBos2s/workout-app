import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AdminExerciseForm.module.scss';
import { MUSCLE_GROUPS } from '../../../../shared/constants';
import { apiFetch, isSafeHttpUrl } from '../../../../api';

interface AdminFormProps {
  userEmail: string;
  onExerciseAdded: () => void;
}

export const AdminExerciseForm = ({ onExerciseAdded }: AdminFormProps) => {
  const { t, i18n } = useTranslation();
  const [titleRu, setTitleRu] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('');
  const [descriptionRu, setDescriptionRu] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [defaultWeight, setDefaultWeight] = useState<number | ''>('');
  const [defaultSets, setDefaultSets] = useState<number | ''>('');
  const [defaultReps, setDefaultReps] = useState('');
  const [video, setVideo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      (typeof defaultWeight === 'number' && defaultWeight < 0) ||
      (typeof defaultSets === 'number' && defaultSets < 0)
    ) {
      alert(t('adminForm.negativeValuesError'));
      return;
    }

    if (video.trim() && !isSafeHttpUrl(video.trim())) {
      alert(t('errors.INVALID_VIDEO_URL'));
      return;
    }

    try {
      const response = await apiFetch('/api/exercises', {
        method: 'POST',
        headers: {
          'Accept-Language': i18n.language
        },
        body: JSON.stringify({
          title_ru: titleRu.trim(),
          title_en: titleEn.trim(),
          muscleGroup,
          description_ru: descriptionRu.trim(),
          description_en: descriptionEn.trim(),
          default_weight: Number(defaultWeight) || 0,
          default_sets: Number(defaultSets) || 3,
          default_reps: defaultReps.trim() || '8-12',
          video: video.trim()
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      alert(data.message);
      // Очистка полей формы
      setTitleRu('');
      setTitleEn('');
      setMuscleGroup('');
      setDescriptionRu('');
      setDescriptionEn('');
      setDefaultWeight('');
      setDefaultSets('');
      setDefaultReps('');
      setVideo('');
      onExerciseAdded();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <h3>{t('adminForm.title')}</h3>
      
      <input 
        type="text" 
        placeholder={`${t('adminForm.titlePlaceholder')} (RU)`}
        value={titleRu} 
        onChange={e => setTitleRu(e.target.value)} 
        required 
      />

      <input 
        type="text" 
        placeholder={`${t('adminForm.titlePlaceholder')} (EN)`}
        value={titleEn} 
        onChange={e => setTitleEn(e.target.value)} 
        required 
      />
      
      <div className={styles.field}>
        <select 
          className={`${styles.select} ${!muscleGroup ? styles.placeholderActive : ''}`}
          value={muscleGroup} 
          onChange={e => setMuscleGroup(e.target.value)} 
          required 
        >
          <option value="" disabled>{t('adminForm.selectMusclePlaceholder')}</option>
          {MUSCLE_GROUPS.map((group) => {
            const muscleKeyMap: Record<string, string> = {
              'Грудные': 'constants.muscles.chest',
              'Спина': 'constants.muscles.back',
              'Ноги': 'constants.muscles.legs',
              'Плечи': 'constants.muscles.shoulders',
              'Бицепс': 'constants.muscles.biceps',
              'Трицепс': 'constants.muscles.triceps',
              'Кардио': 'constants.muscles.cardio',
            };
            const translationKey = muscleKeyMap[group] || group;

            return (
              <option key={group} value={group}>
                {t(translationKey, { defaultValue: group })}
              </option>
            );
          })}
        </select>
      </div>
      
      <textarea 
        placeholder={`${t('adminForm.descriptionPlaceholder')} (RU)`}
        value={descriptionRu} 
        onChange={e => setDescriptionRu(e.target.value)} 
        className={styles.textarea}
      />

      <textarea 
        placeholder={`${t('adminForm.descriptionPlaceholder')} (EN)`}
        value={descriptionEn} 
        onChange={e => setDescriptionEn(e.target.value)} 
        className={styles.textarea}
      />
      
      <input 
        type="number" 
        placeholder={t('adminForm.weightPlaceholder')}
        value={defaultWeight} 
        onChange={e => setDefaultWeight(e.target.value === '' ? '' : Number(e.target.value))} 
        required
      />

      <input 
        type="number" 
        placeholder={t('adminForm.setsPlaceholder')}
        value={defaultSets} 
        onChange={e => setDefaultSets(e.target.value === '' ? '' : Number(e.target.value))} 
        required
      />

      <input
        type="text"
        placeholder={t('adminForm.repsPlaceholder')}
        value={defaultReps}
        onChange={e => setDefaultReps(String(e.target.value))}
        required
      />

      <input 
        type="text" 
        placeholder={t('adminForm.videoPlaceholder')}
        value={video} 
        onChange={e => setVideo(e.target.value)}
      />

      <button type="submit">{t('adminForm.submitBtn')}</button>
    </form>
  );
};