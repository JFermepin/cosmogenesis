# Fase 6 — Publicación en Google Play: checklist

> Checklist operativa, no plan de código. Casi todo es ⚠️ **acción del usuario** en cuentas externas; Claude prepara configuración, textos y assets. Para la parte técnica usar la skill `expo:eas-app-stores`.

## Antes de empezar (se puede adelantar durante las Fases 4–5)
- [ ] ⚠️ Crear cuenta de desarrollador de Google Play (USD 25, pago único) y completar la verificación de identidad. Puede tardar días.
- [ ] ⚠️ Conseguir **12 testers** con cuenta de Google y Android, dispuestos a tener la app instalada **14 días seguidos** (requisito de Google para cuentas personales nuevas).
- [ ] Decidir nombre final del juego (el spec marca "Cosmogenesis" como provisorio) y verificar que no choque con apps existentes en Play.
- [ ] Confirmar `android.package` definitivo (ya fijado en la Fase 4; no cambia nunca más).

## Build de producción
- [ ] `eas.json`: perfil `production` que genera **AAB**, con `autoIncrement` del `versionCode`.
- [ ] `app.json`: `version` 1.0.0, nombre final, ícono y splash finales.
- [ ] Firma: dejar que EAS genere y guarde el keystore; activar **Play App Signing**.
- [ ] Verificar que el target API level cumpla el mínimo vigente de Google Play.
- [ ] EAS Update: canal `production` configurado (skill `expo:eas-update`) para ajustes de balance OTA.
- [ ] `runtimeVersion` que refleje `CURRENT_SAVE_VERSION` (hoy 2): un cambio de formato de guardado no debe llegar por OTA a binarios viejos.
- [ ] `npx expo install --check` (8 paquetes con parches de SDK al 2026-12-13).
- [ ] Sentry: release y source maps subidos en el build de producción.
- [ ] `eas build --profile production --platform android` y prueba del AAB vía test interno.

## Ficha de Play Console
- [ ] Textos en ES y EN: título (≤ 30 caracteres), descripción corta (≤ 80), descripción completa (≤ 4000).
- [ ] Ícono 512×512, gráfico destacado 1024×500, al menos 2 capturas de teléfono por idioma.
- [ ] Categoría: Juegos → Simulación (o Casual); etiquetas.
- [ ] **Política de privacidad** publicada en una URL pública (necesaria: Sentry recolecta datos de crashes).
- [ ] Formulario de **Seguridad de los datos**: declarar diagnóstico/crash logs vía Sentry; sin anuncios en el MVP.
- [ ] Cuestionario de **clasificación de contenido** (IARC).
- [ ] **Público objetivo**: 13+ o adultos (evitar entrar en la política de Familias sin necesidad).
- [ ] Declaraciones de anuncios ("no contiene anuncios") y de acceso a la app.

## Tracks de prueba
- [ ] **Test interno**: subir el AAB (manual o `eas submit` con service account JSON) y probar en el propio celular.
- [ ] **Test cerrado**: invitar a los 12+ testers; arranca el reloj de 14 días con instalaciones continuas.
- [ ] Durante esos 14 días: revisar Sentry, recoger feedback, publicar fixes (OTA con EAS Update cuando sea solo JS).
- [ ] Solicitar **acceso a producción** en Play Console (responder el cuestionario sobre el test cerrado).

## Lanzamiento
- [ ] Lanzamiento en producción con **rollout escalonado** (p. ej. 20 % → 50 % → 100 %).
- [ ] Monitorear Sentry y reseñas los primeros días.
- [ ] Etiquetar el commit de release (`v1.0.0`).

## Después (Fase 7, fuera de esta checklist)
v1.1 con monetización (rewarded ads + supporter pack), iOS (USD 99/año), post en r/incremental_games.
