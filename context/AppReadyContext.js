import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const AppReadyContext = createContext({
  contentReady: false,
  introComplete: false,
  markContentReady: () => {},
  markIntroComplete: () => {},
});

export const useAppReady = () => useContext(AppReadyContext);

// Module-level: the intro plays once per launch. Signing out remounts this tree,
// and the logo shouldn't flash up again when that happens.
let introPlayed = false;

export const AppReadyProvider = ({ children }) => {
  // contentReady: there is something to show under the intro (the app or the age gate)
  const [contentReady, setContentReady] = useState(false);
  const [introComplete, setIntroComplete] = useState(introPlayed);
  const markContentReady = useCallback(() => setContentReady(true), []);
  const markIntroComplete = useCallback(() => {
    introPlayed = true;
    setIntroComplete(true);
  }, []);
  const value = useMemo(
    () => ({ contentReady, introComplete, markContentReady, markIntroComplete }),
    [contentReady, introComplete, markContentReady, markIntroComplete]
  );
  return <AppReadyContext.Provider value={value}>{children}</AppReadyContext.Provider>;
};

// Render inside NavigationContainer: it only mounts its children once the initial
// (deep) link is resolved, so this fires when the first screen is really there.
export const AppReadySignal = () => {
  const { markContentReady } = useAppReady();
  useEffect(() => {
    markContentReady();
  }, [markContentReady]);
  return null;
};
