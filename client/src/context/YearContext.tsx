import React, { createContext, useContext, useState } from 'react';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = 2024;
const MAX_YEAR = Math.max(CURRENT_YEAR + 3, 2029);

export const AVAILABLE_YEARS = Array.from(
    { length: MAX_YEAR - MIN_YEAR + 1 },
    (_, i) => MIN_YEAR + i
);

interface YearContextType {
    year: number;
    setYear: (year: number) => void;
}

const YearContext = createContext<YearContextType | undefined>(undefined);

const STORAGE_KEY = 'tfbe_selected_year';

export const YearProvider = ({ children }: { children: React.ReactNode }) => {
    const [year, setYearState] = useState<number>(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = parseInt(saved, 10);
                if (!isNaN(parsed) && parsed >= MIN_YEAR && parsed <= MAX_YEAR) {
                    return parsed;
                }
            }
        } catch {
            // ignore storage errors
        }
        return CURRENT_YEAR;
    });

    const setYear = (newYear: number) => {
        if (!Number.isInteger(newYear) || newYear < MIN_YEAR || newYear > MAX_YEAR) return;
        setYearState(newYear);
        try {
            localStorage.setItem(STORAGE_KEY, String(newYear));
        } catch {
            // ignore storage errors
        }
    };

    return (
        <YearContext.Provider value={{ year, setYear }}>
            {children}
        </YearContext.Provider>
    );
};

export const useYear = () => {
    const context = useContext(YearContext);
    if (context === undefined) {
        throw new Error('useYear must be used within a YearProvider');
    }
    return context;
};
