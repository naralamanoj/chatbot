import React, { createContext, useContext, useState, useEffect } from 'react';
import confetti from 'canvas-confetti';

export interface User {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string;
  settings?: {
    theme?: 'dark' | 'light';
    language?: string;
    systemPrompt?: string;
    customApiKey?: string;
  };
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  theme: 'dark' | 'light';
  language: string;
  systemPrompt: string;
  customApiKey: string;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signup: (username: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateProfile: (data: { username?: string; password?: string; avatarUrl?: string; settings?: any }) => Promise<{ success: boolean; error?: string }>;
  setTheme: (theme: 'dark' | 'light') => void;
  setLanguage: (lang: string) => void;
  setSystemPrompt: (prompt: string) => void;
  setCustomApiKey: (key: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // User preferences states
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark');
  const [language, setLanguageState] = useState<string>('en');
  const [systemPrompt, setSystemPromptState] = useState<string>('');
  const [customApiKey, setCustomApiKeyState] = useState<string>('');

  // Load user from localStorage on init
  useEffect(() => {
    const storedToken = localStorage.getItem('manoj_ai_token');
    const storedUser = localStorage.getItem('manoj_ai_user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      
      // Load user preferences
      const settings = parsedUser.settings || {};
      setThemeState(settings.theme || 'dark');
      setLanguageState(settings.language || 'en');
      setSystemPromptState(settings.systemPrompt || '');
      setCustomApiKeyState(settings.customApiKey || '');
    } else {
      // System default theme is dark
      setThemeState('dark');
    }
    setLoading(false);
  }, []);

  // Sync theme class with HTML element
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const login = async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to login' };
      }

      localStorage.setItem('manoj_ai_token', data.token);
      localStorage.setItem('manoj_ai_user', JSON.stringify(data.user));
      
      setToken(data.token);
      setUser(data.user);
      
      const settings = data.user.settings || {};
      setThemeState(settings.theme || 'dark');
      setLanguageState(settings.language || 'en');
      setSystemPromptState(settings.systemPrompt || '');
      setCustomApiKeyState(settings.customApiKey || '');

      return { success: true };
    } catch (err) {
      console.error(err);
      return { success: false, error: 'Network error. Could not connect to backend server.' };
    }
  };

  const signup = async (username: string, email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to sign up' };
      }

      localStorage.setItem('manoj_ai_token', data.token);
      localStorage.setItem('manoj_ai_user', JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);

      const settings = data.user.settings || {};
      setThemeState(settings.theme || 'dark');
      setLanguageState(settings.language || 'en');
      setSystemPromptState(settings.systemPrompt || '');
      setCustomApiKeyState(settings.customApiKey || '');

      // Success celebration!
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });

      return { success: true };
    } catch (err) {
      console.error(err);
      return { success: false, error: 'Network error. Could not connect to backend server.' };
    }
  };

  const logout = () => {
    localStorage.removeItem('manoj_ai_token');
    localStorage.removeItem('manoj_ai_user');
    setToken(null);
    setUser(null);
  };

  const updateProfile = async (updates: { username?: string; password?: string; avatarUrl?: string; settings?: any }) => {
    if (!token) return { success: false, error: 'No active session' };

    try {
      // Merge active settings to avoid overriding with undefined
      const currentSettings = user?.settings || {};
      const mergedSettings = updates.settings 
        ? { ...currentSettings, ...updates.settings }
        : currentSettings;

      const bodyData = {
        ...updates,
        settings: mergedSettings
      };

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(bodyData)
      });
      
      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to update profile' };
      }

      localStorage.setItem('manoj_ai_user', JSON.stringify(data.user));
      setUser(data.user);

      if (data.user.settings) {
        setThemeState(data.user.settings.theme || 'dark');
        setLanguageState(data.user.settings.language || 'en');
        setSystemPromptState(data.user.settings.systemPrompt || '');
        setCustomApiKeyState(data.user.settings.customApiKey || '');
      }

      return { success: true };
    } catch (err) {
      console.error(err);
      return { success: false, error: 'Failed to update. Server connection lost.' };
    }
  };

  const setTheme = (newTheme: 'dark' | 'light') => {
    setThemeState(newTheme);
    updateProfile({ settings: { theme: newTheme } });
  };

  const setLanguage = (newLang: string) => {
    setLanguageState(newLang);
    updateProfile({ settings: { language: newLang } });
  };

  const setSystemPrompt = (newPrompt: string) => {
    setSystemPromptState(newPrompt);
    updateProfile({ settings: { systemPrompt: newPrompt } });
  };

  const setCustomApiKey = (newKey: string) => {
    setCustomApiKeyState(newKey);
    updateProfile({ settings: { customApiKey: newKey } });
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated: !!token,
      loading,
      theme,
      language,
      systemPrompt,
      customApiKey,
      login,
      signup,
      logout,
      updateProfile,
      setTheme,
      setLanguage,
      setSystemPrompt,
      setCustomApiKey
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
