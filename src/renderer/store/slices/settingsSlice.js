import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  currency: 'USD',
  theme: 'dark',
  pinEnabled: false,
  openaiKey: ''
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setSettings(state, action) {
      state.currency = action.payload.currency || 'USD';
      state.theme = action.payload.theme || 'dark';
      state.pinEnabled = action.payload.pin_enabled === 1;
      state.openaiKey = action.payload.openai_key || '';
      
      // Update HTML theme attribute instantly
      document.documentElement.setAttribute('data-theme', state.theme);
      document.documentElement.setAttribute('data-bs-theme', state.theme.includes('light') ? 'light' : 'dark');
    },
    updateTheme(state, action) {
      state.theme = action.payload;
      document.documentElement.setAttribute('data-theme', action.payload);
      document.documentElement.setAttribute('data-bs-theme', action.payload.includes('light') ? 'light' : 'dark');
    },
    updateCurrency(state, action) {
      state.currency = action.payload;
    }
  }
});

export const { setSettings, updateTheme, updateCurrency } = settingsSlice.actions;
export default settingsSlice.reducer;
