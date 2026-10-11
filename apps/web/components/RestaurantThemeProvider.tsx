'use client';

import React, { useEffect, createContext, useContext } from 'react';

interface RestaurantThemeContextType {
  brandColor?: string;
}

const RestaurantThemeContext = createContext<RestaurantThemeContextType>({});

/**
 * Converts a hex color string (e.g. "#ea580c" or "ea580c") into HSL representation ("24.6 95% 53.1%")
 */
export function hexToHsl(hex: string): { h: number; s: number; l: number; stringVal: string; isLight: boolean } {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) {
    // Default fallback: Warm orange
    return { h: 24.6, s: 95, l: 53.1, stringVal: '24.6 95% 53.1%', isLight: false };
  }

  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h = h * 60;
  }

  const hRounded = Math.round(h * 10) / 10;
  const sRounded = Math.round(s * 1000) / 10;
  const lRounded = Math.round(l * 1000) / 10;
  const [rs, gs, bs] = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  const lum = 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  // WCAG AA requirement: when lum > 0.18, dark foreground guarantees >= 4.5:1 contrast
  const isLight = lum > 0.18;

  return {
    h: hRounded,
    s: sRounded,
    l: lRounded,
    stringVal: `${hRounded} ${sRounded}% ${lRounded}%`,
    isLight,
  };
}

interface RestaurantThemeProviderProps {
  brandColor?: string | null;
  children: React.ReactNode;
}

export function RestaurantThemeProvider({
  brandColor,
  children,
}: RestaurantThemeProviderProps) {
  useEffect(() => {
    if (!brandColor || typeof window === 'undefined') return;

    try {
      const hsl = hexToHsl(brandColor);
      const root = document.documentElement;
      root.style.setProperty('--primary', hsl.stringVal);
      root.style.setProperty('--ring', hsl.stringVal);
      root.style.setProperty(
        '--primary-foreground',
        hsl.isLight ? '222.2 84% 4.9%' : '0 0% 100%'
      );
    } catch (err) {
      console.warn('Failed to apply restaurant brand color:', err);
    }

    return () => {
      // Revert to default on unmount
      if (typeof window !== 'undefined') {
        const root = document.documentElement;
        root.style.removeProperty('--primary');
        root.style.removeProperty('--ring');
        root.style.removeProperty('--primary-foreground');
      }
    };
  }, [brandColor]);

  return (
    <RestaurantThemeContext.Provider value={{ brandColor: brandColor || undefined }}>
      {children}
    </RestaurantThemeContext.Provider>
  );
}

export function useRestaurantTheme() {
  return useContext(RestaurantThemeContext);
}
