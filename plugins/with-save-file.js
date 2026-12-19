/**
 * Copia los .kt de native/android/ al proyecto Android, registra
 * SaveFilePackage en MainApplication y fija la versión/versionCode desde
 * app.json, además de la firma de release desde keystore.properties.
 */
const { withDangerousMod, withMainApplication, withAppBuildGradle } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PACKAGE_PATH = ['app', 'src', 'main', 'java', 'studio', 'zendtay', 'authenticator', 'drilo'];

const withKotlinSources = config =>
  withDangerousMod(config, ['android', async cfg => {
    const source = path.join(cfg.modRequest.projectRoot, 'native', 'android');
    const target = path.join(cfg.modRequest.platformProjectRoot, ...PACKAGE_PATH);
    fs.mkdirSync(target, { recursive: true });
    for (const file of fs.readdirSync(source).filter(f => f.endsWith('.kt'))) {
      fs.copyFileSync(path.join(source, file), path.join(target, file));
    }
    return cfg;
  }]);

const withSavePackage = config =>
  withMainApplication(config, cfg => {
    if (cfg.modResults.contents.includes('SaveFilePackage')) return cfg;
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /(\/\/ add\(MyReactNativePackage\(\)\))/,
      '$1\n          add(SaveFilePackage())',
    );
    return cfg;
  });

const withVersion = config =>
  withAppBuildGradle(config, cfg => {
    const raw = require('../app.json') || {};
    const v = String(raw.expo?.version || raw.version || '0.1.0');
    const code = String(raw.expo?.android?.versionCode || 1);
    cfg.modResults.contents = cfg.modResults.contents
      .replace(/versionCode \d+/, `versionCode ${code}`)
      .replace(/versionName "[^"]*"/, `versionName "${v}"`);
    return cfg;
  });

// Firma de release: lee ../keystore.properties (raíz del repo, ignorado por git).
// Si no existe, usa la clave debug. Si existe pero está incompleto o apunta a un
// keystore inexistente, el build falla con un error claro.
const RELEASE_SIGNING_MARK = 'DRILO_RELEASE_SIGNING';
const RELEASE_SIGNING_RESOLVE = `    // ${RELEASE_SIGNING_MARK}: firma release desde ../keystore.properties (raíz del repo, ignorado por git).
    // Si no existe el archivo, usa la clave debug para permitir builds locales.
    def signingPropsFile = rootProject.file('../keystore.properties')
    def signingProps = new Properties()
    if (signingPropsFile.exists()) {
        signingPropsFile.withInputStream { signingProps.load(it) }
    }
    def relStorePath = signingProps.getProperty('storeFile')
    def relStorePassword = signingProps.getProperty('storePassword')
    def relKeyAlias = signingProps.getProperty('keyAlias') ?: 'release'
    def relKeyPassword = signingProps.getProperty('keyPassword') ?: relStorePassword
    if (signingPropsFile.exists() && (!relStorePath || !relStorePassword)) {
        throw new GradleException("Drilo: keystore.properties está incompleto (faltan storeFile o storePassword)")
    }
    def hasReleaseSigning = relStorePath && relStorePassword
    if (hasReleaseSigning && !rootProject.file(relStorePath).exists()) {
        throw new GradleException("Drilo: no existe el keystore indicado en keystore.properties: \${relStorePath}")
    }
`;

const RELEASE_SIGNING_CONFIG = `        release {
            if (hasReleaseSigning) {
                storeFile rootProject.file(relStorePath)
                storePassword relStorePassword
                keyAlias relKeyAlias
                keyPassword relKeyPassword
            }
        }
`;

const withReleaseSigning = config =>
  withAppBuildGradle(config, cfg => {
    if (cfg.modResults.contents.includes(RELEASE_SIGNING_MARK)) return cfg;
    let contents = cfg.modResults.contents;
    contents = contents.replace(/(\n\s*signingConfigs\s*\{)/, `\n${RELEASE_SIGNING_RESOLVE}$1`);
    contents = contents.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1\n${RELEASE_SIGNING_CONFIG}`);
    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig hasReleaseSigning ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = contents;
    return cfg;
  });

module.exports = config => withReleaseSigning(withVersion(withSavePackage(withKotlinSources(config))));
