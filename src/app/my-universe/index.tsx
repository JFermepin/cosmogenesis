import { Stack } from 'expo-router/stack';
import { MyUniverseScreen } from '@/screens/my-universe';

export default function MyUniverseRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false, animation: 'fade' }} />
      <MyUniverseScreen />
    </>
  );
}
