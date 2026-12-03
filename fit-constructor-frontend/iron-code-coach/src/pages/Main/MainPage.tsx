import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import styles from "./MainPage.module.scss";

interface MainPageProps {
  onStart: () => void;
}

const METRIC_ITEMS = [
  { valueKey: "home.metric1Value", labelKey: "home.metric1Label" },
  { valueKey: "home.metric2Value", labelKey: "home.metric2Label" },
  { valueKey: "home.metric3Value", labelKey: "home.metric3Label" },
] as const;

const STEP_ITEMS = [
  { step: "01", titleKey: "home.step1Title", textKey: "home.step1Text" },
  { step: "02", titleKey: "home.step2Title", textKey: "home.step2Text" },
  { step: "03", titleKey: "home.step3Title", textKey: "home.step3Text" },
] as const;

const FEATURE_ITEMS = [
  { titleKey: "home.card1Title", textKey: "home.card1Text" },
  { titleKey: "home.card2Title", textKey: "home.card2Text" },
  { titleKey: "home.card3Title", textKey: "home.card3Text" },
] as const;

export const MainPage = ({ onStart }: MainPageProps) => {
  const { t } = useTranslation();

  const macroRows = [
    { label: t("home.previewProtein"), fillClass: styles.fillProtein },
    { label: t("home.previewCarbs"), fillClass: styles.fillCarbs },
    { label: t("home.previewFats"), fillClass: styles.fillFats },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.heroGrid}>
        <div className={styles.heroContent}>
          <div className={styles.badge}>
            <span className={styles.badgeDot} aria-hidden="true" />
            <span>{t("home.badge")}</span>
          </div>

          <h1 className={styles.title}>
            {t("home.titleMain")} <span>{t("home.titleHighlight")}</span>
          </h1>

          <p className={styles.subtitle}>{t("home.subtitle")}</p>

          <div className={styles.ctaRow}>
            <button type="button" className={styles.primaryBtn} onClick={onStart}>
              {t("home.startButton")}
            </button>
            <Link to="/plans" className={styles.secondaryBtn}>
              {t("home.secondaryButton")}
            </Link>
          </div>

          <div className={styles.metricsRow}>
            {METRIC_ITEMS.map((item) => (
              <div key={item.valueKey} className={styles.metricItem}>
                <span className={styles.metricValue}>{t(item.valueKey)}</span>
                <span className={styles.metricLabel}>{t(item.labelKey)}</span>
              </div>
            ))}
          </div>
        </div>

        <aside className={styles.previewCard} aria-label={t("home.previewTag")}>
          <div className={styles.previewHeader}>
            <span className={styles.previewTag}>{t("home.previewTag")}</span>
            <span className={styles.previewGoal}>{t("home.previewGoal")}</span>
          </div>

          <div className={styles.kcalValue}>{t("home.previewKcal")}</div>

          <div className={styles.macroList}>
            {macroRows.map((row) => (
              <div key={row.label} className={styles.macroRow}>
                <div className={styles.macroLabel}>
                  <span>{row.label}</span>
                </div>
                <div className={styles.macroTrack}>
                  <div className={`${styles.macroFill} ${row.fillClass}`} />
                </div>
              </div>
            ))}
          </div>

          <div className={styles.progressionBox}>
            <div className={styles.progressionTitle}>{t("home.previewProgTitle")}</div>
            <div className={styles.progressionPills}>
              <span className={styles.progressionPill}>{t("home.previewWeek1")}</span>
              <span className={styles.progressionPill}>{t("home.previewWeek4")}</span>
              <span className={`${styles.progressionPill} ${styles.progressionHighlight}`}>
                {t("home.previewWeek8")}
              </span>
            </div>
          </div>

          <p className={styles.coachNote}>{t("home.previewCoachNote")}</p>
        </aside>
      </section>

      <section className={styles.sectionBlock}>
        <h2 className={styles.sectionTitle}>{t("home.stepsTitle")}</h2>
        <div className={styles.stepsGrid}>
          {STEP_ITEMS.map((item) => (
            <article key={item.step} className={styles.stepCard}>
              <span className={styles.stepNumber}>{item.step}</span>
              <h3 className={styles.cardHeading}>{t(item.titleKey)}</h3>
              <p className={styles.cardBody}>{t(item.textKey)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.featuresGrid}>
        {FEATURE_ITEMS.map((item) => (
          <article key={item.titleKey} className={styles.featureCard}>
            <h3 className={styles.cardHeading}>{t(item.titleKey)}</h3>
            <p className={styles.cardBody}>{t(item.textKey)}</p>
          </article>
        ))}
      </section>
    </div>
  );
};
