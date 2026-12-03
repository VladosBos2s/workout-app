import { useEffect, useState } from "react";
import { Routes, Route, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ResultsDisplay } from "./Features/Calculator/components/ResultsDisplay/ResultsDisplay";
import { UserForm } from "./Features/Calculator/components/UserForm/UserForm";
import { useCalculator } from "./Features/Calculator/hooks/useCalculator";
import { ExercisesPage } from "./pages/Exercises/ExercisesPage";
import { PlansPage } from "./pages/Plans/PlansPage";
import { MainPage } from "./pages/Main/MainPage";
import { AuthPage } from "./pages/Auth/AuthPage";
import { ProfilePage } from "./pages/Profile/ProfilePage";
import { AdminPage } from "./pages/Admin/AdminPage/AdminPage";
import type { ActivityLevel, Goal, SplitType } from "./shared/types";
import {
  apiFetch,
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  saveAuthSession,
} from "./api";
import "./i18n/i18n";
import styles from "./App.module.scss";

const SUPPORTED_LANGUAGES = ["pl", "en", "ru"] as const;

export const App = () => {
  const { stats, setStats, result, handleCalculate } = useCalculator();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const initialUser = getAuthToken() ? getStoredUser() : null;
  const [currentUserEmail, setCurrentUserEmail] = useState<string>(initialUser?.email ?? "");
  const [selectedSplit, setSelectedSplit] = useState<SplitType | null>(() => {
    const saved = localStorage.getItem("user_selected_split");
    return (saved as SplitType) || null;
  });
  const [currentUserRole, setCurrentUserRole] = useState<string>(initialUser?.role ?? "user");

  const isAuth = Boolean(currentUserEmail && getAuthToken());
  const isAdmin = isAuth && currentUserRole === "admin";
  const activeLang = (i18n.resolvedLanguage ?? i18n.language ?? "ru").split("-")[0];

  useEffect(() => {
    const handleUnauthorized = () => {
      setCurrentUserEmail("");
      setCurrentUserRole("user");
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);

    const token = getAuthToken();
    if (!token) {
      handleUnauthorized();
      return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
    }

    let isMounted = true;
    (async () => {
      try {
        const res = await apiFetch("/api/auth/me");
        if (!res.ok) {
          clearAuthSession();
          if (isMounted) handleUnauthorized();
          return;
        }
        const data = await res.json();
        if (!isMounted) return;

        const verifiedEmail = data.email || "";
        const verifiedRole = data.role || "user";
        saveAuthSession(token, verifiedEmail, verifiedRole);
        setCurrentUserEmail(verifiedEmail);
        setCurrentUserRole(verifiedRole);

        if (data.parameters) {
          const p = data.parameters;
          setStats((prev) => ({
            ...prev,
            weight: p.weight ? Number(p.weight) : prev.weight,
            height: p.height ? Number(p.height) : prev.height,
            age: p.age ? Number(p.age) : prev.age,
            activitylevel: p.activityLevel ? (Number(p.activityLevel) as ActivityLevel) : prev.activitylevel,
            goal: p.goal ? (p.goal as Goal) : prev.goal,
          }));
        }
      } catch {
        // Сохраняем локальную сессию при временной сетевой ошибке
      }
    })();

    return () => {
      isMounted = false;
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [setStats]);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen]);

  const handleSubmit = () => {
    handleCalculate();
    setIsModalOpen(true);
  };

  const handleLoginSuccess = (token: string, email: string, role: string) => {
    const resolvedRole = role || "user";
    saveAuthSession(token, email, resolvedRole);
    setCurrentUserEmail(email);
    setCurrentUserRole(resolvedRole);
    navigate("/profile");
  };

  const handleLogout = () => {
    clearAuthSession();
    setCurrentUserEmail("");
    setCurrentUserRole("user");
    navigate("/");
  };

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navLink} ${isActive ? styles.active : ""}`;

  return (
    <div className={styles.appShell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <NavLink to="/" end className={styles.brand}>
            <span className={styles.brandDot} aria-hidden="true" />
            <span>IRON COACH</span>
          </NavLink>

          <nav className={styles.navLinks} aria-label="Main navigation">
            <NavLink to="/" end className={getNavLinkClass}>
              {t("nav.home")}
            </NavLink>
            <NavLink to="/calculator" className={getNavLinkClass}>
              {t("nav.calculator")}
            </NavLink>
            <NavLink to="/exercises" className={getNavLinkClass}>
              {t("nav.exercises")}
            </NavLink>
            <NavLink to="/plans" className={getNavLinkClass}>
              {t("nav.plans")}
            </NavLink>
            <NavLink to="/profile" className={getNavLinkClass}>
              {t("nav.profile")}
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `${styles.navLink} ${styles.adminLink} ${isActive ? styles.active : ""}`
                }
              >
                {t("nav.admin")}
              </NavLink>
            )}
          </nav>

          <div className={styles.actions}>
            <div className={styles.switcherContainer} role="group" aria-label="Language switcher">
              {SUPPORTED_LANGUAGES.map((lng) => (
                <button
                  key={lng}
                  type="button"
                  className={`${styles.langBtn} ${activeLang === lng ? styles.active : ""}`}
                  onClick={() => i18n.changeLanguage(lng)}
                >
                  {lng.toUpperCase()}
                </button>
              ))}
            </div>

            {isAuth ? (
              <button type="button" onClick={handleLogout} className={styles.authBtn}>
                {t("nav.logout")}
              </button>
            ) : (
              <NavLink
                to="/auth"
                className={({ isActive }) => `${styles.authBtn} ${isActive ? styles.active : ""}`}
              >
                {t("nav.login")}
              </NavLink>
            )}
          </div>
        </div>
      </header>

      <main className={styles.mainContent}>
        <Routes>
          <Route path="/" element={<MainPage onStart={() => navigate("/calculator")} />} />

          <Route path="/auth" element={<AuthPage onLoginSuccess={handleLoginSuccess} />} />

          <Route
            path="/calculator"
            element={
              <div className={styles.pageSection}>
                <UserForm
                  stats={stats}
                  userEmail={currentUserEmail}
                  onChange={setStats}
                  onSubmit={handleSubmit}
                />
                {isModalOpen && result && (
                  <div
                    className={styles.overlay}
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setIsModalOpen(false)}
                  >
                    <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                      <ResultsDisplay
                        calories={result.calories}
                        protein={result.protein}
                        carbs={result.carbs}
                        fats={result.fats}
                        splits={result.splits}
                        selectedSplit={selectedSplit}
                        onSplitSelect={(split) => {
                          setSelectedSplit(split);
                          localStorage.setItem("user_selected_split", split);
                        }}
                      />
                      <button
                        type="button"
                        className={styles.closeBtn}
                        onClick={() => setIsModalOpen(false)}
                      >
                        {t("common.close", { defaultValue: "Закрыть" })}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            }
          />

          <Route
            path="/exercises"
            element={
              <ExercisesPage
                userLevel={stats.experienceLevel}
                userSplit={result?.splits[0] ?? "full-body"}
              />
            }
          />

          <Route
            path="/plans"
            element={
              <PlansPage
                userEmail={currentUserEmail}
                userSplit={selectedSplit ?? result?.splits[0] ?? "full-body"}
                trainingsPerWeek={stats.trainingsPerWeek}
                userLevel={stats.experienceLevel}
              />
            }
          />

          <Route
            path="/profile"
            element={
              <ProfilePage
                userEmail={currentUserEmail}
                stats={stats}
                result={result}
                onLogout={handleLogout}
              />
            }
          />

          <Route
            path="/admin"
            element={
              isAdmin ? (
                <AdminPage adminEmail={currentUserEmail} />
              ) : (
                <div className={styles.forbiddenBox}>
                  <h2>{t("admin.accessDeniedTitle", { defaultValue: "Доступ запрещён" })}</h2>
                  <p>
                    {t("admin.accessDeniedText", {
                      defaultValue: "У вас нет прав тренера для просмотра этой страницы.",
                    })}
                  </p>
                </div>
              )
            }
          />
        </Routes>
      </main>
    </div>
  );
};
