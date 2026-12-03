import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AuthPage.module.scss';
import { API_URL } from '../../api';

interface AuthPageProps {
    onLoginSuccess: (token: string, email: string, role: string) => void;
}

export const AuthPage = ({ onLoginSuccess }: AuthPageProps) => {
    const { t } = useTranslation();
    const [isRegisterMode, setIsRegisterMode] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setEmail(e.target.value);
        if (error) setError(null);
    };

    const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPassword(e.target.value);
        if (error) setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const endPoint = isRegisterMode ? '/api/register' : '/api/login';

        try {
            const response = await fetch(`${API_URL}${endPoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), password })
            });

            const data = await response.json();
            if (!response.ok || !data.token) {
                throw new Error(data.error || 'DEFAULT_ERROR');
            }

            onLoginSuccess(data.token, data.email, data.role || 'user');
        } catch (err: unknown) {
            const errorCode = err instanceof Error && err.message ? err.message : 'DEFAULT_ERROR';
            setError(t(`errors.${errorCode}`, { defaultValue: t('auth.defaultError') }));
        }
    };

    return (
        <div className={styles.authContainer}>
            <div className={styles.authCard}>
                <h2 className={styles.header}>
                    {isRegisterMode ? t('auth.registerTitle') : t('auth.loginTitle')}
                </h2>

                <form onSubmit={handleSubmit}>
                    <div className={styles.inputGroup}>
                        <label>{t('auth.emailLabel')}</label>
                        <input
                            type="email"
                            value={email}
                            required
                            maxLength={254}
                            autoComplete="email"
                            onChange={handleEmailChange}
                            placeholder={t('auth.emailPlaceholder')}
                        />
                    </div>

                    <div className={styles.inputGroup}>
                        <label>{t('auth.passwordLabel')}</label>
                        <input
                            type="password"
                            value={password}
                            required
                            minLength={isRegisterMode ? 8 : 1}
                            maxLength={72}
                            autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                            onChange={handlePasswordChange}
                            placeholder={t('auth.passwordPlaceholder')}
                        />
                    </div>

                    {error && (
                        <div className={styles.errorMessage}>
                            {error}
                        </div>
                    )}

                    <button type="submit" className={styles.submitBtn}>
                        {isRegisterMode ? t('auth.registerBtn') : t('auth.loginBtn')}
                    </button>
                </form>

                <p className={styles.switchMode}>
                    {isRegisterMode ? t('auth.hasAccount') : t('auth.noAccount')}
                    <span onClick={() => { setIsRegisterMode(!isRegisterMode); setError(null); }}>
                        {isRegisterMode ? t('auth.toLogin') : t('auth.toRegister')}
                    </span>
                </p>
            </div>
        </div>
    );
};
