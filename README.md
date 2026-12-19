# Autenticador Drilo 🐊

Autenticador TOTP **100 % local** para Android: tus claves nunca salen del dispositivo. Cofre cifrado con respaldos `.drilotp`, desbloqueo biométrico, bloqueo de capturas de pantalla, iconos de marcas oficiales y escáner QR con la cámara del dispositivo (`expo-camera`).

- **Paquete Android:** `studio.zendtay.authenticator.drilo`
- **Paquete npm:** `@drilo/authenticator`
- **Licencia:** MIT (ver `LICENSE`)
- **Repositorio:** https://github.com/zendtay-studio/authenticator-drilo

---

## Funciones

- Códigos TOTP (SHA1/SHA256/SHA512, 6–10 dígitos, periodo configurable) con anillo de cuenta atrás y código siguiente.
- Añadir cuentas por **QR** (cámara del dispositivo), **pegar enlace `otpauth://`** o entrada manual.
- **Google Authenticator**: importa su QR de migración (`otpauth-migration://`) y genera el QR de exportación que su app acepta.
- **Copiar** un toque; **mantener pulsada** una cuenta abre Editar / Copiar código / Eliminar.
- **Respaldos `.drilotp`**: exportación e importación cifradas (PBKDF2-HMAC-SHA256 + AES), con validación de archivo y nombres únicos `backup-drilo-AAAA-MM-DD_HH-mm-ss-SSS.drilotp`.
- **Desbloqueo biométrico** (huella/rostro) para abrir y para acciones sensibles.
- **Bloqueo de capturas** y grabación de pantalla (activo por defecto).
- **Privacidad**: ocultar cuentas en la lista (solo emisor).
- **Avisos de actualización** desde GitHub Releases, con cartel debajo del toolbar.
- Temas: paleta **Cocodrilo** por defecto + otras seis; modo claro/oscuro/sistema.
- **Idiomas**: español e inglés (o el del dispositivo), con toda la interfaz traducida.
- 156 iconos de marcas empaquetados (incluidos **Roblox**, **Kick**, **Pearly Cloud** 🦪 y más servicios con 2FA).

## Stack técnico

| Capa | Tecnología |
| --- | --- |
| Framework | Expo 58 + React Native 0.88 (Fabric), Hermes |
| Lenguaje | TypeScript (JS nativo) + Kotlin (módulos nativos) |
| Guardado | `expo-file-system` + Storage Access Framework nativo |
| QR | `expo-camera` (`CameraView` + barcode scanner) |
| Cifrado | `crypto-js` (AES) + PBKDF2 nativo con fallback JS |
| Biometría | `expo-local-authentication` |
| Capturas | `expo-screen-capture` (FLAG_SECURE) |

> **Expo Go no sirve** para probar la app: usa un módulo nativo propio (`SaveFile`). Necesitas un build de desarrollo o el APK.

## Requisitos

- Node.js 20+ y npm
- JDK 17 (`java -version`)
- Android SDK (con `ANDROID_HOME` configurado) y `adb`
- En Linux: `libappindicator`/dependencias estándar de Android Studio no son necesarias; basta el SDK de command-line tools.

## Puesta en marcha

```bash
git clone https://github.com/zendtay-studio/authenticator-drilo.git
cd authenticator-drilo
npm install          # instala dependencias JS
```

### Desarrollo (con Metro)

```bash
npm start            # expo start (requiere un device/emulador con un dev build instalado)
npm run android      # expo run:android → compila e instala un dev build
```

### Compilar el APK de release

El proyecto **no** depende de `expo prebuild` en cada compilación: la carpeta `android/` está versionada. Los pasos completos (también necesarios si cambias plugins nativos o dependencias) son:

```bash
npm run prebuild     # expo prebuild --platform android --no-install
npm run apk          # cd android && ./gradlew assembleRelease
```

El APK queda en:

```
android/app/build/outputs/apk/release/app-release.apk
```

Instalarlo en un dispositivo conectado:

```bash
npm run apk:install  # adb install -r ...app-release.apk
npm run uninstall    # adb uninstall studio.zendtay.authenticator.drilo
```

`npm run apk:deploy` hace la cadena build + install (compila y despliega). Los scripts ya no usan nombres reservados de npm (`install`/`preinstall`), así que `npm install` solo instala dependencias.

### Scripts npm

| Script | Qué hace |
| --- | --- |
| `npm start` | `expo start` (Metro) |
| `npm run android` / `npm run ios` | dev build con `expo run:*` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run prebuild` | regenera `android/` aplicando los config plugins |
| `npm run prebuild:clean` | idem con `--clean` (borra `android/` generado) |
| `npm run apk` | `assembleRelease` |
| `npm run apk:debug` | `assembleDebug` |
| `npm run apk:install` | instala el APK release por adb |
| `npm run uninstall` | desinstala el paquete |
| `npm run apk:deploy` | `apk` + `apk:install` |

## Plugins de Expo (`plugins/`)

La app usa un proyecto Android **bare** gestionado con `expo prebuild`. Los plugins personalizados viven en `plugins/` y se aplican en cada prebuild:

| Plugin | Qué hace |
| --- | --- |
| `with-save-file.js` | Copia los `.kt` de `native/android/` al paquete Android, registra `SaveFilePackage` en `MainApplication`, fija `versionCode`/`versionName` desde `app.json` y configura la firma de release desde `keystore.properties` |
| `with-keyboard.js` | Ajustes del teclado en Android |
| `with-gradle-speed.js` | Ajustes de velocidad/paralelismo de Gradle |

Además `app.json` usa `expo-build-properties` (minify, shrinkResources, solo `arm64-v8a`).

## Módulos nativos (`native/android/`)

| Archivo | Rol |
| --- | --- |
| `SaveFileModule.kt` | Guardado SAF (`saveFile`, `pickFolder`, `saveToFolder`) y **PBKDF2 nativo** (`pbkdf2`) para los respaldos |
| `SaveFilePackage.kt` | Registra `SaveFileModule` |

Al eliminar una dependencia nativa o añadir otra, vuelve a correr `npm run prebuild` antes de `npm run apk`.

## Estructura del proyecto

```
App.tsx                  UI completa (códigos, ajustes, hojas, toasts, escáner)
index.js                 Registro de la app
app.json                 Identidad, permisos, plugins
assets/
  croc.png, icon.png…    Branding 🐊 (Google Noto)
  brands/*.png           89 logos de marcas (144×144)
native/android/          Kotlin nativo (ver arriba)
plugins/                 Config plugins de Expo
src/
  totp.ts                TOTP, base32, parseo otpauth
  migration.ts           Importar/exportar el formato de Google Authenticator
  qrImage.ts             QR como imagen PNG (para el export de Google Authenticator)
  vault.ts               Cofre cifrado en AsyncStorage (driloauth.vault)
  otpfile.ts             Cifrado/descifrado .drilotp + validación de envelope
  pbkdf2.ts              PBKDF2 nativo con fallback JS
  biometric.ts           Envoltorio de expo-local-authentication
  theme.ts               Paletas (Cocodrilo por defecto)
  platformIcons.ts       Detección de emisor → icono/marca
  brandImages.ts         Mapa de logos empaquetados
```

## Seguridad y datos

- Las claves viven en `AsyncStorage` cifradas (`driloauth.vault`); la contraseña maestra y los ajustes también.
- Los `.drilotp` se cifran con **PBKDF2-HMAC-SHA256** (salt aleatorio) + **AES**, más MAC de integridad; la contraseña **no** se guarda.
- El biométrico pide identidad para activar/desactivar y para eliminar cuentas.
- `FLAG_SECURE` impide capturas y grabación (desactivable solo con biométrico activo).
- **Firma**: el keystore de release y sus contraseñas viven FUERA del repo. Copia `keystore.properties.example` a `keystore.properties` en la raíz con `storeFile`, `storePassword`, `keyAlias` y `keyPassword`. Sin ese archivo el APK se firma con la clave debug; si está incompleto o el keystore no existe, el build falla con un error claro. El keystore, `keystore.properties` y las contraseñas nunca se suben al repo.

## Actualizaciones

Al arrancar (y en Ajustes → «Buscar actualizaciones») la app consulta
`https://api.github.com/repos/zendtay-studio/authenticator-drilo/releases/latest`;
si la etiqueta `vX.Y.Z` es mayor que la versión instalada, muestra el cartel
debajo del toolbar y la hoja con las notas de la release en Markdown y enlace
a GitHub.

## Licencia

MIT. Véase [LICENSE](LICENSE).