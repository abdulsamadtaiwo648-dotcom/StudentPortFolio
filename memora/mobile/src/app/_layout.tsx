import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { MemoryProvider } from '../state/MemoryProvider';
import { colors } from '../theme/tokens';

export default function RootLayout() {
  return (
    <MemoryProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade',
        }}
      />
    </MemoryProvider>
  );
}
