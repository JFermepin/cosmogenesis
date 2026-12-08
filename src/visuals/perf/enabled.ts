/** Solo el perfil `perf` de EAS define la variable; Expo la reemplaza al armar el bundle. */
export const PERF_ENABLED = process.env.EXPO_PUBLIC_PERF === '1';
