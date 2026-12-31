import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';

import App from './App';
import { applyProgressRequest } from './src/progressHold';

// Debug builds can swap the save for a fresh one; that has to finish before
// the app reads anything.
function Root() {
  const [ready, setReady] = useState(!__DEV__);
  useEffect(() => {
    if (__DEV__) applyProgressRequest(AsyncStorage).catch(e => console.warn('progress hold', e)).finally(() => setReady(true));
  }, []);
  return ready ? <App /> : null;
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(Root);
