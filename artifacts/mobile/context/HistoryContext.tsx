import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ScanResult } from "./ScanContext";

interface HistoryContextValue {
  history: ScanResult[];
  addScan: (result: ScanResult) => Promise<void>;
  removeScan: (scannedAt: number) => Promise<void>;
  clearHistory: () => Promise<void>;
}

const HistoryContext = createContext<HistoryContextValue | null>(null);

const STORAGE_KEY = "@cleanlabel/history";
const MAX_HISTORY = 50;

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<ScanResult[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) setHistory(JSON.parse(raw));
    });
  }, []);

  const save = useCallback(async (items: ScanResult[]) => {
    setHistory(items);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, []);

  const addScan = useCallback(
    async (result: ScanResult) => {
      const updated = [result, ...history].slice(0, MAX_HISTORY);
      await save(updated);
    },
    [history, save]
  );

  const removeScan = useCallback(
    async (scannedAt: number) => {
      const updated = history.filter((h) => h.scannedAt !== scannedAt);
      await save(updated);
    },
    [history, save]
  );

  const clearHistory = useCallback(async () => {
    await save([]);
  }, [save]);

  return (
    <HistoryContext.Provider value={{ history, addScan, removeScan, clearHistory }}>
      {children}
    </HistoryContext.Provider>
  );
}

export function useHistory() {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error("useHistory must be used within HistoryProvider");
  return ctx;
}
