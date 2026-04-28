import { create } from 'zustand';

export const useModalStore = create((set) => ({
  isOpen: false,
  type: 'alert', // 'alert' | 'confirm'
  message: '',
  onConfirm: null,
  
  showAlert: (message) => set({ isOpen: true, type: 'alert', message, onConfirm: null }),
  showConfirm: (message, onConfirm) => set({ isOpen: true, type: 'confirm', message, onConfirm }),
  close: () => set({ isOpen: false })
}));

export const customAlert = (message) => {
  useModalStore.getState().showAlert(message);
};

export const customConfirm = (message, onConfirm) => {
  useModalStore.getState().showConfirm(message, onConfirm);
};
