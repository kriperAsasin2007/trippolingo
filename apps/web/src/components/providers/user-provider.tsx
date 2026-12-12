'use client';

import { createContext, use, useMemo } from 'react';
import type { PreferencesDto, UserDto } from '@/lib/dto';

type UserContextValue = {
  userPromise: Promise<UserDto>;
  preferencesPromise: Promise<PreferencesDto>;
};

const UserContext = createContext<UserContextValue | null>(null);

function useUserContext() {
  const value = use(UserContext);
  if (!value) {
    throw new Error(
      'useCurrentUser/usePreferences must be used inside <UserProvider>',
    );
  }
  return value;
}

export function useCurrentUser(): UserDto {
  return use(useUserContext().userPromise);
}

export function usePreferences(): PreferencesDto {
  return use(useUserContext().preferencesPromise);
}

export function UserProvider({
  userPromise,
  preferencesPromise,
  children,
}: UserContextValue & { children: React.ReactNode }) {
  const value = useMemo(
    () => ({ userPromise, preferencesPromise }),
    [userPromise, preferencesPromise],
  );
  return <UserContext value={value}>{children}</UserContext>;
}
