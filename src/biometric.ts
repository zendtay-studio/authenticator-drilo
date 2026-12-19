import * as LocalAuthentication from 'expo-local-authentication';

/** Envoltorio simple del biométrico del sistema (huella/rostro). */
export async function biometricState(): Promise<'enabled' | 'available' | 'unavailable' | 'not-enrolled'> {
  try {
    const hw = await LocalAuthentication.hasHardwareAsync();
    if (!hw) return 'unavailable';
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!enrolled) return 'not-enrolled';
    return 'available';
  } catch {
    return 'unavailable';
  }
}

export async function authenticate(prompt: string): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: prompt,
      disableDeviceFallback: false,
    });
    return !!r.success;
  } catch {
    return false;
  }
}