import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTranslations } from '../lib/i18n';

interface ThemeToggleProps {
  labelBreakpoint?: 'sm' | 'md';
}

export function ThemeToggle({ labelBreakpoint = 'md' }: ThemeToggleProps) {
  const { theme, toggleTheme, language } = useApp();
  const t = getTranslations(language);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={t.theme.toggleLabel}
      title={t.theme.toggleLabel}
      className="group inline-flex items-center gap-2 pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/90 hover:bg-slate-200/70 dark:hover:bg-slate-700/90 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors duration-300 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
    >
      <span
        className={`relative w-9 h-5 rounded-full transition-colors duration-300 flex items-center ${
          isDark ? 'bg-emerald-700/80' : 'bg-slate-300/90'
        }`}
        aria-hidden="true"
      >
        <span
          className={`theme-toggle-thumb absolute left-0.5 w-4 h-4 rounded-full bg-white dark:bg-slate-950 shadow-xs flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            isDark ? 'translate-x-4' : 'translate-x-0'
          }`}
        >
          <Sun
            className={`theme-toggle-icon absolute w-2.5 h-2.5 text-amber-500 transition-all duration-300 ease-out ${
              isDark
                ? 'opacity-0 rotate-90 scale-50'
                : 'opacity-100 rotate-0 scale-100'
            }`}
          />
          <Moon
            className={`theme-toggle-icon absolute w-2.5 h-2.5 text-emerald-300 transition-all duration-300 ease-out ${
              isDark
                ? 'opacity-100 rotate-0 scale-100'
                : 'opacity-0 -rotate-90 scale-50'
            }`}
          />
        </span>
      </span>

      <span
        className={`${
          labelBreakpoint === 'sm' ? 'hidden sm:inline' : 'hidden md:inline'
        } select-none transition-colors duration-300`}
      >
        {isDark ? t.theme.dark : t.theme.light}
      </span>
    </button>
  );
}
