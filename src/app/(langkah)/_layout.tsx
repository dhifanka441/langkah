import { Stack } from 'expo-router/stack'

import { palette } from '@/features/langkah/ui/langkah-ui'

export default function LangkahLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.deep },
        headerTintColor: palette.white,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Langkah' }} />
      <Stack.Screen name="race" options={{ title: 'Race' }} />
      <Stack.Screen name="create" options={{ title: 'Create a race' }} />
      <Stack.Screen name="join" options={{ title: 'Join a race' }} />
    </Stack>
  )
}
