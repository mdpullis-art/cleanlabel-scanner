import React, { createContext, useContext, useState } from "react";

export interface IngredientItem {
  name: string;
  risk: "low" | "moderate" | "high";
  reason?: string | null;
}

export interface SeedOils {
  present: boolean;
  items: string[];
}

export interface ProcessingProfile {
  level: "Low" | "Moderate" | "High";
  score: number;
}

export interface Additives {
  present: boolean;
  items: string[];
}

export interface AlternativeResult {
  productName: string;
  brand: string;
  score: number;
  rating: "Excellent" | "Good" | "Poor" | "Bad";
  aiSays: string;
  seedOils: SeedOils;
  processingProfile: ProcessingProfile;
  additives: Additives;
  rawIngredients: string;
}

export interface ScanResult {
  score: number;
  rating: "Excellent" | "Good" | "Poor" | "Bad";
  productName: string;
  brand?: string;
  aiSays?: string;
  ingredients: IngredientItem[];
  flagged: IngredientItem[];
  summary: string;
  personalizedNotes?: string | null;
  seedOils?: SeedOils;
  processingProfile?: ProcessingProfile;
  additives?: Additives;
  rawIngredients?: string;
  alternative?: AlternativeResult;
  scannedAt: number;
}

interface ScanContextValue {
  currentResult: ScanResult | null;
  setCurrentResult: (result: ScanResult) => void;
}

const ScanContext = createContext<ScanContextValue | null>(null);

export function ScanProvider({ children }: { children: React.ReactNode }) {
  const [currentResult, setCurrentResult] = useState<ScanResult | null>(null);
  return (
    <ScanContext.Provider value={{ currentResult, setCurrentResult }}>
      {children}
    </ScanContext.Provider>
  );
}

export function useScan() {
  const ctx = useContext(ScanContext);
  if (!ctx) throw new Error("useScan must be used within ScanProvider");
  return ctx;
}
