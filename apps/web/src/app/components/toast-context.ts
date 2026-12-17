import { createContext, useContext } from 'react';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface ToastContextValue {
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
