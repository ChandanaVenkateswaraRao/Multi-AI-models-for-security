import { Stack } from 'expo-router';
import { C } from '../../constants/Colors';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }} />
  );
}
