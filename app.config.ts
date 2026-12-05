import type { ConfigContext, ExpoConfig } from 'expo/config';

/** El development build se instala aparte de la versión de la tienda (otro package). */
const IS_DEV = process.env.APP_VARIANT === 'development';
const ID = IS_DEV ? 'com.jfgames.cosmogenesis.dev' : 'com.jfgames.cosmogenesis';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Cosmogenesis (dev)' : 'Cosmogenesis',
  slug: config.slug ?? 'cosmogenesis',
  ios: { ...config.ios, bundleIdentifier: ID },
  android: { ...config.android, package: ID },
});
