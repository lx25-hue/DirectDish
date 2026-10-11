import { create } from 'zustand';
import { ConnectionStatus } from '@/components/ui-kit/ConnectionIndicator';

interface UIState {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (enabled: boolean) => void;
  connectionStatus: ConnectionStatus;
  setConnectionStatus: (status: ConnectionStatus) => void;
  audioUnlocked: boolean;
  setAudioUnlocked: (unlocked: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isDarkMode: false,
  toggleDarkMode: () =>
    set((state) => {
      const next = !state.isDarkMode;
      if (typeof document !== 'undefined') {
        if (next) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
      return { isDarkMode: next };
    }),
  setDarkMode: (enabled) => {
    if (typeof document !== 'undefined') {
      if (enabled) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
    set({ isDarkMode: enabled });
  },
  connectionStatus: 'online',
  setConnectionStatus: (status) => set({ connectionStatus: status }),
  audioUnlocked: false,
  setAudioUnlocked: (unlocked) => set({ audioUnlocked: unlocked }),
}));
