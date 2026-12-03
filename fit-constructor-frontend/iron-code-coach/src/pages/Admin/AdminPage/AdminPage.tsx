import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminExerciseForm } from '../components/AdminExerciseForm/AdminExerciseForm';
import { AssignPlanEditor } from '../components/AssignPlanEditor/AssignPlanEditor';
import type { Exercise } from '../../../Features/Exercises/types';
import styles from './AdminPage.module.scss';
import { API_URL } from '../../../api';
interface AdminPageProps {
  adminEmail: string;
}

export const AdminPage = ({ adminEmail }: AdminPageProps) => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<'exercises' | 'plans'>('exercises');
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Fetch exercises from backend in the active UI language
  useEffect(() => {
    let isMounted = true;
    const fetchExercises = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`${API_URL}/api/exercises`, {
          headers: {
            'Accept-Language': i18n.language,
          },
        });
        if (!response.ok) throw new Error(t('admin.fetchError'));
        const data = await response.json();
        if (isMounted) setAllExercises(data);
      } catch (err) {
        console.error(err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchExercises();
    return () => {
      isMounted = false;
    };
  }, [i18n.language, refreshTick, t]);

  return (
    <div className={styles.adminContainer}>
      <h2>{t('admin.title')}</h2>

      <div className={styles.adminTabs}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'exercises' ? styles.active : ''}`}
          onClick={() => setActiveTab('exercises')}
        >
          ➕ {t('admin.tabExercises')}
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'plans' ? styles.active : ''}`}
          onClick={() => setActiveTab('plans')}
        >
          📋 {t('admin.tabPlans')}
        </button>
      </div>

      <div className={styles.adminContent}>
        {activeTab === 'exercises' && (
          <AdminExerciseForm
            userEmail={adminEmail}
            onExerciseAdded={() => setRefreshTick((prev) => prev + 1)}
          />
        )}

        {activeTab === 'plans' && (
          /* Pass allExercises prop down to the editor */
          isLoading ? (
            <p>{t('admin.loadingExercises')}</p>
          ) : (
            <AssignPlanEditor adminEmail={adminEmail} allExercises={allExercises} />
          )
        )}
      </div>
    </div>
  );
};