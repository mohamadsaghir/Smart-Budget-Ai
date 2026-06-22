import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  userId: null,
  username: null,
  isAuthenticated: false,
  pinRequired: false,
  pinVerified: false
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser(state, action) {
      state.userId = action.payload.userId;
      state.username = action.payload.username;
      state.isAuthenticated = true;
      state.pinRequired = action.payload.pinRequired || false;
      // If PIN lock is required, they start as unverified. Otherwise, they are auto-verified.
      state.pinVerified = !action.payload.pinRequired;
    },
    setPinVerified(state, action) {
      state.pinVerified = action.payload;
    },
    logout(state) {
      state.userId = null;
      state.username = null;
      state.isAuthenticated = false;
      state.pinRequired = false;
      state.pinVerified = false;
    }
  }
});

export const { setUser, setPinVerified, logout } = userSlice.actions;
export default userSlice.reducer;
