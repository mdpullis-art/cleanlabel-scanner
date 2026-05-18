import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface UserLifestyle {
  ultraProcessed?: string;
  waterFilter?: string;
  cannedFoods?: string;
  heatsInPlastic?: string;
}

export interface UserProfile {
  conditions: string[];
  avoid: string[];
  allergies: string[];
  diet: string;
  symptoms?: string[];
  lifestyle?: UserLifestyle;
}

interface ProfileContextValue {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile) => Promise<void>;
  clearProfile: () => Promise<void>;
  isLoaded: boolean;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

const STORAGE_KEY = "@cleanlabel/profile";

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<UserProfile | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setProfileState(JSON.parse(raw));
      })
      .finally(() => setIsLoaded(true));
  }, []);

  const setProfile = useCallback(async (p: UserProfile) => {
    setProfileState(p);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  }, []);

  const clearProfile = useCallback(async () => {
    setProfileState(null);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <ProfileContext.Provider value={{ profile, setProfile, clearProfile, isLoaded }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used within ProfileProvider");
  return ctx;
}
