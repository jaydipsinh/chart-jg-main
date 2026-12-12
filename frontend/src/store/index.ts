import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { PriorityPreset, SortCriterion, UniverseType } from '../types/stock';

const DEFAULT_SORTS: SortCriterion[] = [
  { field: 'priority_score', dir: 'desc' },
  { field: 'technical_score', dir: 'desc' },
  { field: 'fundamental_score', dir: 'desc' },
];

const loadSavedSorts = (): SortCriterion[] => {
  try {
    const raw = localStorage.getItem('PRIORITY_SORTS');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SORTS;
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    themeMode: (localStorage.getItem('theme') as 'dark' | 'light') || 'dark',
    universe: ((localStorage.getItem('PREFERRED_UNIVERSE') as UniverseType) || 'futures') as UniverseType,
    preset: ((localStorage.getItem('PRIORITY_PRESET') as PriorityPreset) || 'balanced') as PriorityPreset,
    sortStack: loadSavedSorts(),
  },
  reducers: {
    toggleTheme: (state) => {
      state.themeMode = state.themeMode === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', state.themeMode);
    },
    setUniverse: (state, action: PayloadAction<UniverseType>) => {
      state.universe = action.payload;
      localStorage.setItem('PREFERRED_UNIVERSE', action.payload);
    },
    setPreset: (state, action: PayloadAction<PriorityPreset>) => {
      state.preset = action.payload;
      localStorage.setItem('PRIORITY_PRESET', action.payload);
    },
    setSortStack: (state, action: PayloadAction<SortCriterion[]>) => {
      const next = action.payload.length > 0 ? action.payload.slice(0, 4) : DEFAULT_SORTS;
      state.sortStack = next;
      localStorage.setItem('PRIORITY_SORTS', JSON.stringify(next));
    },
  },
});

export const store = configureStore({
  reducer: {
    ui: uiSlice.reducer,
  },
});

export const { toggleTheme, setUniverse, setPreset, setSortStack } = uiSlice.actions;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
