'use client';

import { useState } from 'react';

export function useSignOut(destination: '/' | '/login' = '/') {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Sign-out failed');
      // Start a fresh session view without cached account or staff screens.
      window.location.replace(destination);
    } catch {
      setSignOutError('Could not sign out. Please try again.');
      setSigningOut(false);
    }
  };

  return { signingOut, signOutError, handleSignOut };
}
