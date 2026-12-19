import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, AppState, FlatList, Image, Keyboard, Linking, Modal, NativeModules, Pressable, ScrollView, Share, StyleSheet, Text as RNText,
  PixelRatio, TextInput, useColorScheme, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Markdown from 'react-native-markdown-display';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File as FsFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import * as ScreenCapture from 'expo-screen-capture';
import CryptoJS from 'crypto-js';
import { brandTint, platformIcon } from './src/platformIcons';
import { BRAND_IMAGES, BRAND_IS_DARK } from './src/brandImages';

/** Nombre único del respaldo: backup-drilo-AAAA-MM-DD_HH-mm-ss-SSS.drilotp */
const backupFileName = () => {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `backup-drilo-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}-${p(d.getMilliseconds(), 3)}.drilotp`;
};

/** Versión mostrada en «Acerca de». */
const APP_VERSION: string = (() => {
  try { return require('./app.json').expo.version || '0.1.0'; } catch { return '0.1.0'; }
})();

/** Repositorio del código fuente mostrado en «Acerca de». */
const SOURCE_REPO = 'https://github.com/zendtay-studio/authenticator-drilo';
const SOURCE_REPO_NAME = 'zendtay-studio/authenticator-drilo';

type ExportFolder = { uri: string; name: string };

/** Módulo nativo de guardado (SAF); si no está, se recurre a compartir. */
const SaveFile = (NativeModules as any).SaveFile as
  | {
      saveFile: (name: string, dataBase64: string) => Promise<string>;
      pickFolder?: () => Promise<ExportFolder>;
      saveToFolder?: (folderUri: string, name: string, dataBase64: string) => Promise<string>;
    }
  | undefined;

// La cámara es un módulo nativo: si el APK instalado no la incluye, la app no
// debe cerrarse al arrancar. Se carga de forma tolerante.
declare const require: (moduleName: string) => any;
let CameraView: any = null;
let useCameraPermissions: any = () => [null, async () => ({ granted: false })] as any;
try {
  const cam = require('expo-camera');
  CameraView = cam.CameraView;
  useCameraPermissions = cam.useCameraPermissions;
} catch { /* sin cámara: el escáner muestra un aviso */ }

import { paletteFor, PALETTE_OPTIONS, type Palette, type PaletteKey, type ColorScheme } from './src/theme';
import { totpCode, totpRemaining, parseOtpauth, normalizeSecret, base32Decode, type OtpAccount, type Algo } from './src/totp';
import { saveAccounts, loadAccounts } from './src/vault';
import { encryptOtpPayload, decryptOtpPayload, isOtpEnvelope } from './src/otpfile';
import { biometricState, authenticate } from './src/biometric';
import { qrPng } from './src/qrImage';
import { isMigrationUri, parseMigrationUri, buildMigrationUri } from './src/migration';

const FONT = { regular: 'Outfit_400Regular', medium: 'Outfit_500Medium', semibold: 'Outfit_600SemiBold', bold: 'Outfit_700Bold' } as const;

const ThemeCtx = createContext<{ c: Palette }>({ c: paletteFor('light', 'cocodrilo') });
const useTheme = () => useContext(ThemeCtx);

type Lang = 'es' | 'en';

/** Idioma del sistema: español si el dispositivo está en español; si no, inglés. */
function deviceLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale || '';
    if (locale) return locale.toLowerCase().startsWith('es') ? 'es' : 'en';
  } catch { /* sin Intl: español */ }
  return 'es';
}

/** Nombres de las paletas en inglés. */
const PALETTE_EN: Record<string, string> = { Cocodrilo: 'Crocodile', Perla: 'Pearl', Bosque: 'Forest', Zapote: 'Sapote', Lavanda: 'Lavender', Océano: 'Ocean', Durazno: 'Peach' };

function Text({ style, children, ...p }: React.ComponentProps<typeof RNText> & { raw?: boolean }) {
  const { c } = useTheme();
  return <RNText style={[{ fontFamily: FONT.regular, color: c.ink }, style]} {...p}>{children}</RNText>;
}

/** Fila de ajustes con icono, título y detalle. */
function SettingsRow({ icon, title, detail, onPress, right, danger, last }: {
  icon: keyof typeof Ionicons.glyphMap; title: string; detail?: string; onPress?: () => void; right?: React.ReactNode; danger?: boolean; last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [
      st.row,
      !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
      pressed && { opacity: 0.7 },
    ]}>
      <View style={[st.rowIcon, { backgroundColor: danger ? c.dangerSoft : c.accentSoft }]}>
        <Ionicons name={icon} size={17} color={danger ? c.danger : c.accentInk} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={st.rowTitle} numberOfLines={1}>{title}</Text>
        {!!detail && <Text style={[st.rowDetail, { color: c.muted }]} numberOfLines={2}>{detail}</Text>}
      </View>
      {right ?? (!!onPress && <Ionicons name="chevron-forward" size={16} color={c.faint} />)}
    </Pressable>
  );
}

function Toggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => onValueChange(!value)} style={[st.toggle, { backgroundColor: value ? c.accent : c.surfaceSunken }]} accessibilityRole="switch">
      <View style={[st.knob, { backgroundColor: value ? '#fff' : c.muted, transform: [{ translateX: value ? 18 : 0 }] }]} />
    </Pressable>
  );
}

/** Campo de texto con etiqueta. */
function Field({ label, value, onChangeText, placeholder, secure, keyboardType }: {
  label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; secure?: boolean; keyboardType?: 'default' | 'url' | 'number-pad';
}) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[st.label, { color: c.muted }]}>{label}</Text>
      <TextInput
        value={value} onChangeText={onChangeText} placeholder={placeholder} secureTextEntry={secure} keyboardType={keyboardType}
        style={[st.input, { backgroundColor: c.surfaceSunken, color: c.ink, borderColor: c.line }]} placeholderTextColor={c.faint}
      />
    </View>
  );
}

const groupCode = (v: string) => v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** API de releases del repo, para comprobar actualizaciones. */
const RELEASES_API = 'https://api.github.com/repos/zendtay-studio/authenticator-drilo/releases/latest';

/** True si `a` es una versión mayor que `b` (comparación numérica por segmentos). */
function isNewerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(n => parseInt(n, 10) || 0);
  const pb = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

/** Anillo segmentado de cuenta atrás: cada barrita se apaga con el tiempo. */
function CountdownRing({ period, now }: { period: number; now: number }) {
  const { c } = useTheme();
  const size = 38;
  const left = totpRemaining(period, now);
  const segments = Math.max(10, Math.min(36, Math.round(period)));
  const active = Math.ceil((left / Math.max(1, period)) * segments);
  const color = left <= 5 ? c.danger : c.accent;
  const tickW = 2.2;
  const tickH = 5;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: segments }, (_, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: `${(i / segments) * 360}deg` }] }}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: size / 2 - tickW / 2,
              width: tickW,
              height: tickH,
              borderRadius: tickW / 2,
              backgroundColor: i < active ? color : c.surfaceSunken,
            }}
          />
        </View>
      ))}
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: left <= 5 ? c.danger : c.ink2, fontVariant: ['tabular-nums'] }}>{left}</Text>
    </View>
  );
}

/** Fila de una cuenta con su código TOTP; tocar la tarjeta copia el código. */
function AccountRow({ acc, hideAccount, onCopied, onMenu, lang }: { acc: OtpAccount; hideAccount?: boolean; onCopied: () => void; onMenu: () => void; lang: Lang }) {
  const { c } = useTheme();
  const tr = (es: string, en: string) => (lang === 'en' ? en : es);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, []);
  const bucket = Math.floor(now / 1000);
  const code = useMemo(() => totpCode(acc.secret, acc.algo, acc.digits, acc.period, now), [acc, bucket]);
  const nextCode = useMemo(() => {
    const period = Math.max(1, acc.period);
    const nextTime = (Math.floor(bucket / period) + 1) * period * 1000;
    return totpCode(acc.secret, acc.algo, acc.digits, period, nextTime);
  }, [acc, bucket]);
  const issuer = (acc.issuer || '').trim();
  const account = (acc.account || '').trim();
  // Privacidad: con «ocultar cuentas» solo se ve el emisor.
  const title = issuer || (hideAccount && account ? tr('Cuenta oculta', 'Hidden account') : account) || tr('Cuenta sin nombre', 'Unnamed account');
  const subtitle = hideAccount || !account || account === title ? '' : account;
  const initial = (issuer || account).trim().charAt(0).toUpperCase();
  const brand = useMemo(() => platformIcon(issuer, account), [issuer, account]);
  const brandColors = useMemo(() => (brand ? brandTint(brand.color, c.scheme) : null), [brand, c.scheme]);
  const brandImage = brand ? BRAND_IMAGES[brand.id] : undefined;
  // Si el logo es oscuro, en tema oscuro el recuadro se mantiene claro para
  // que el icono no se pierda; si no, el recuadro es blanco u oscuro según el tema.
  const brandIsDark = brand ? !!BRAND_IS_DARK[brand.id] : false;
  // Fondo del recuadro = el mismo de la píldora del tab activo (accentSoft).
  // Solo se aclara en tema oscuro si el logo es oscuro, para no perderlo.
  const tileBg = c.scheme === 'dark' && brandImage && brandIsDark ? '#F2F4F8' : c.accentSoft;
  const copy = async () => {
    await Clipboard.setStringAsync(code);
    onCopied();
  };
  return (
    <Pressable
      onPress={() => { void copy(); }}
      onLongPress={onMenu}
      delayLongPress={350}
      style={({ pressed }) => [st.card, { backgroundColor: c.surface, borderColor: c.line, shadowColor: c.shadow }, pressed && { opacity: 0.86 }]}
      accessibilityRole="button"
      accessibilityLabel={tr(`Copiar código de ${title}`, `Copy code for ${title}`)}
      accessibilityHint={tr('Mantén pulsado para editar o copiar', 'Long press to edit or copy')}
    >
      <View style={st.accTop}>
        <View style={[st.accountAvatar, { backgroundColor: tileBg }]}>
          {brandImage
            ? <Image source={brandImage} style={{ width: 22, height: 22 }} resizeMode="contain" />
            : brand && brandColors
              ? (brand.family === 'mci'
                ? <MaterialCommunityIcons name={brand.name} size={21} color={brandColors.fg} />
                : <Ionicons name={brand.name} size={20} color={brandColors.fg} />)
              : initial
                ? <Text style={{ color: c.accentInk, fontWeight: '700', fontSize: 16 }}>{initial}</Text>
                : <Ionicons name="key-outline" size={17} color={c.accentInk} />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[st.accountTitle, !issuer && !account && { color: c.muted }]} numberOfLines={1} raw>{title}</Text>
          {!!subtitle && <Text style={[st.accountSub, { color: c.muted }]} numberOfLines={1} raw>{subtitle}</Text>}
        </View>
        <CountdownRing period={acc.period} now={now} />
      </View>
      <View style={[st.accDivider, { backgroundColor: c.line }]} />
      <View style={st.accCodeRow}>
        <Text style={[st.bigCode, { color: c.ink }]}>{groupCode(code)}</Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[st.nextLabel, { color: c.muted }]}>{tr('Siguiente', 'Next')}</Text>
          <Text style={[st.nextCode, { color: c.ink2 }]}>{groupCode(nextCode)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function Button({ label, onPress, variant = 'primary', icon, style, disabled, loading }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: keyof typeof Ionicons.glyphMap; style?: StyleProp<ViewStyle>; disabled?: boolean; loading?: boolean;
}) {
  const { c } = useTheme();
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.dangerSoft : variant === 'secondary' ? c.surfaceSunken : 'transparent';
  const fg = variant === 'primary' ? (c.scheme === 'dark' ? '#080A0E' : '#fff') : variant === 'danger' ? c.danger : c.ink;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [{ backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, st.btn, style]}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : !!icon && <Ionicons name={icon} size={16} color={fg} />}
      <Text style={{ color: fg, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Diálogo de confirmación propio (sin el Alert del sistema). */
function ConfirmDialog({ visible, title, message, confirmLabel, danger, onCancel, onConfirm, lang }: {
  visible: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean; onCancel: () => void; onConfirm: () => void; lang: Lang;
}) {
  const { c } = useTheme();
  const tr = (es: string, en: string) => (lang === 'en' ? en : es);
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onCancel}>
      <View style={[st.dialogBackdrop, { backgroundColor: c.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={tr('Cerrar diálogo', 'Close dialog')} />
        <View style={[st.dialogCard, { backgroundColor: c.surface, borderColor: c.line, shadowColor: c.shadow }]}>
          <Text style={st.dialogTitle}>{title}</Text>
          <Text style={[st.dialogMsg, { color: c.muted }]}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Button label={tr('Cancelar', 'Cancel')} variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <Button label={confirmLabel ?? tr('Aceptar', 'OK')} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Escáner de QR con la cámara del dispositivo (expo-camera). */
function QrScanner({ visible, onClose, onScanned, lang }: { visible: boolean; onClose: () => void; onScanned: (data: string) => void; lang: Lang }) {
  const insets = useSafeAreaInsets();
  const tr = (es: string, en: string) => (lang === 'en' ? en : es);
  const [permission, requestPermission] = useCameraPermissions();
  const [handled, setHandled] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setHandled(false);
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, permission?.granted]);
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {CameraView && permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handled ? undefined : ({ data }: { data: string }) => { setHandled(true); onScanned(data); }}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 12 }}>
            <Ionicons name="camera-outline" size={34} color="#fff" />
            <Text style={{ color: '#fff', textAlign: 'center' }}>
              {!CameraView ? tr('La cámara no está disponible en esta instalación.', 'The camera is not available in this build.') : permission ? tr('Concede acceso a la cámara para escanear el QR.', 'Grant camera access to scan the QR.') : tr('Comprobando la cámara…', 'Checking the camera…')}
            </Text>
            {CameraView && permission && !permission.granted && permission.canAskAgain && (
              <Button label={tr('Permitir cámara', 'Allow camera')} variant="secondary" onPress={() => { void requestPermission(); }} />
            )}
          </View>
        )}
        <Text style={{ position: 'absolute', top: insets.top + 18, left: 20, right: 20, textAlign: 'center', color: '#fff', fontWeight: '600', fontSize: 14 }}>
          {tr('Escanea el QR de tu cuenta', 'Scan your account QR')}
        </Text>
        <View pointerEvents="none" style={{ position: 'absolute', left: 40, right: 40, top: '36%', height: 220, borderWidth: 2, borderColor: 'rgba(255,255,255,0.75)', borderRadius: 22 }} />
        <View style={{ position: 'absolute', bottom: insets.bottom + 24, alignSelf: 'center' }}>
          <Button label={tr('Cerrar', 'Close')} variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/** Hoja inferior común: fondo atenuado, tirador y esquinas redondeadas. */
function Sheet({ visible, onClose, children, bottomInset = 0, maxHeight, dismissable = true }: {
  visible: boolean; onClose: () => void; children: React.ReactNode; bottomInset?: number; maxHeight?: number; dismissable?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Con el teclado abierto ya se levanta con marginBottom; si no, deja un
  // margen claro sobre la barra de gestos o de tres botones. En algunos
  // dispositivos el inset dentro del Modal llega como 0, por eso el mínimo.
  const bottomPad = bottomInset > 0 ? 16 : Math.max(insets.bottom, 24) + 14;
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={[st.backdrop, { backgroundColor: c.overlay }]}>
        {/* El fondo es un hermano absoluto, no un padre: así el ScrollView de la
            hoja recibe el gesto de arrastre en cualquier parte y no solo sobre
            elementos pulsables. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (dismissable) onClose(); }} accessibilityLabel="Cerrar hoja" accessibilityRole="button" />
        <View style={[st.sheet, { backgroundColor: c.surface, marginBottom: bottomInset, maxHeight, paddingBottom: bottomPad }]}>
          <View style={[st.grabber, { backgroundColor: c.lineStrong }]} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

function AppInner() {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<'system' | 'light' | 'dark'>('system');
  const [paletteKey, setPaletteKey] = useState<PaletteKey>('cocodrilo');
  const [langPref, setLangPref] = useState<'system' | Lang>('system');
  const [biometricOn, setBiometricOn] = useState(false);
  const [hideAccounts, setHideAccounts] = useState(false);
  const [blockCapture, setBlockCapture] = useState(true);
  const [bioState, setBioState] = useState<'enabled' | 'available' | 'unavailable' | 'not-enrolled'>('unavailable');
  const [unlocked, setUnlocked] = useState(false);
  const skipUnlockRef = useRef(false);
  const [booting, setBooting] = useState(true);
  const [accounts, setAccounts] = useState<OtpAccount[]>([]);
  const [tab, setTab] = useState<'codes' | 'settings'>('codes');
  const [addOpen, setAddOpen] = useState(false);
  const [addManual, setAddManual] = useState(false);
  const [manual, setManual] = useState({ issuer: '', account: '', secret: '', algo: 'SHA1' as Algo, digits: '6', period: '30' });
  const [exportPw, setExportPw] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFolder, setExportFolder] = useState<ExportFolder | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPw, setImportPw] = useState('');
  const [importFile, setImportFile] = useState<{ name: string; text: string } | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [googleExportOpen, setGoogleExportOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [update, setUpdate] = useState<{ version: string; url: string; body: string } | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState<string | null>(null);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [accMenu, setAccMenu] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [edit, setEdit] = useState({ issuer: '', account: '', secret: '', algo: 'SHA1' as Algo, digits: '6', period: '30' });
  // Altura del teclado para levantar las hojas por encima en Android.
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const [notice, setNotice] = useState<{ msg: string; tone: 'ok' | 'error' } | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  // El modo elegido manda; «system» sigue al teléfono.
  const scheme: ColorScheme = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const c = useMemo(() => paletteFor(scheme, paletteKey), [scheme, paletteKey]);
  const systemLang = useMemo(deviceLang, []);
  const lang: Lang = langPref === 'es' || langPref === 'en' ? langPref : systemLang;
  const tr = (es: string, en: string) => (lang === 'en' ? en : es);

  /** Estilos del Markdown de las notas de release, con la paleta y fuentes de la app. */
  const md = {
    body: { color: c.ink2, fontSize: 14, lineHeight: 22, fontFamily: FONT.regular },
    heading1: { color: c.ink, fontSize: 22, lineHeight: 28, fontFamily: FONT.bold, marginTop: 16, marginBottom: 8 },
    heading2: { color: c.ink, fontSize: 19, lineHeight: 25, fontFamily: FONT.bold, marginTop: 18, marginBottom: 6 },
    heading3: { color: c.ink, fontSize: 16.5, lineHeight: 22, fontFamily: FONT.semibold, marginTop: 14, marginBottom: 4 },
    heading4: { color: c.ink, fontSize: 15, fontFamily: FONT.semibold, marginTop: 10, marginBottom: 2 },
    heading5: { color: c.ink, fontSize: 14, fontFamily: FONT.semibold, marginTop: 10, marginBottom: 2 },
    heading6: { color: c.muted, fontSize: 13, fontFamily: FONT.semibold, marginTop: 10, marginBottom: 2 },
    strong: { color: c.ink, fontFamily: FONT.bold },
    em: { fontStyle: 'italic' as const },
    s: { textDecorationLine: 'line-through' as const, color: c.muted },
    link: { color: c.accentInk, textDecorationLine: 'underline' as const },
    hr: { backgroundColor: c.line, height: StyleSheet.hairlineWidth, marginVertical: 16 },
    blockquote: { backgroundColor: c.surfaceSunken, borderColor: c.line, borderLeftWidth: 3, marginLeft: 0, marginVertical: 10, paddingHorizontal: 12, paddingVertical: 2, borderRadius: 8 },
    code_inline: { backgroundColor: c.surfaceSunken, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, fontFamily: 'monospace', fontSize: 12.5, color: c.ink },
    code_block: { backgroundColor: c.surfaceSunken, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, marginVertical: 10, padding: 12, fontFamily: 'monospace', fontSize: 12.5, lineHeight: 19, color: c.ink2 },
    fence: { backgroundColor: c.surfaceSunken, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, marginVertical: 10, padding: 12, fontFamily: 'monospace', fontSize: 12.5, lineHeight: 19, color: c.ink2 },
    table: { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, borderRadius: 10, marginVertical: 10 },
    thead: {},
    tbody: {},
    th: { flex: 1, padding: 10, backgroundColor: c.surfaceSunken },
    tr: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line, flexDirection: 'row' as const },
    td: { flex: 1, padding: 10 },
    paragraph: { marginTop: 8, marginBottom: 8, flexWrap: 'wrap' as const, flexDirection: 'row' as const, alignItems: 'flex-start' as const, justifyContent: 'flex-start' as const, width: '100%' as const },
    bullet_list: { marginVertical: 6 },
    ordered_list: { marginVertical: 6 },
    list_item: { flexDirection: 'row' as const, justifyContent: 'flex-start' as const, marginBottom: 4 },
    bullet_list_icon: { marginLeft: 4, marginRight: 8, color: c.muted },
    ordered_list_icon: { marginLeft: 4, marginRight: 8, color: c.muted },
    bullet_list_content: { flex: 1 },
    ordered_list_content: { flex: 1 },
    hardbreak: { width: '100%' as const, height: 1 },
  };

  /** QR de migración para pasar las cuentas a Google Authenticator. */
  const migrationUri = useMemo(() => (accounts.length ? buildMigrationUri(accounts) : ''), [accounts]);
  const migrationQr = useMemo(() => {
    if (!migrationUri) return null;
    try { return qrPng(migrationUri, 240, Math.min(3, Math.max(1, PixelRatio.get())), 2); } catch { return null; }
  }, [migrationUri]);

  /** Aviso propio estilo Pearly Cloud: píldora oscura con icono y entrada animada. */
  const flash = useCallback((m: string, tone: 'ok' | 'error' = 'ok') => {
    setNotice({ msg: m, tone });
    toastAnim.setValue(0);
    Animated.timing(toastAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    setTimeout(() => setNotice(n => (n && n.msg === m && n.tone === tone ? null : n)), 2600);
  }, [toastAnim]);

  /** Comprueba GitHub Releases; si hay versión nueva, muestra el aviso. */
  const checkForUpdates = useCallback(async (silent: boolean) => {
    try {
      const r = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error('http');
      const j: any = await r.json();
      const tag = String(j.tag_name || '').replace(/^v/, '');
      const url = String(j.html_url || SOURCE_REPO);
      const body = String(j.body || '');
      if (tag && isNewerVersion(tag, APP_VERSION)) {
        setUpdate({ version: tag, url, body });
        if (!silent) {
          flash(tr(`Nueva versión ${tag} disponible`, `Version ${tag} available`));
          setReleaseOpen(true); // al buscar manualmente, las notas se abren directamente
        }
      } else if (!silent) {
        flash(tr('Ya tienes la última versión', 'You already have the latest version'));
      }
    } catch {
      if (!silent) flash(tr('No se pudo comprobar (¿sin internet?)', 'Could not check (no internet?)'), 'error');
    }
  }, [flash, lang]);

  // Comprobación silenciosa al arrancar.
  useEffect(() => { void checkForUpdates(true); }, [checkForUpdates]);

  // Seguridad: bloquea capturas y grabación de video salvo que se desactive.
  useEffect(() => {
    if (blockCapture) void ScreenCapture.preventScreenCaptureAsync().catch(() => undefined);
    else void ScreenCapture.allowScreenCaptureAsync().catch(() => undefined);
  }, [blockCapture]);

  // Carga de ajustes + cofre al arrancar.
  useEffect(() => {
    (async () => {
      try {
        const raw = await require('@react-native-async-storage/async-storage').default?.getItem?.('driloauth.settings');
        if (raw) {
          const s = JSON.parse(raw);
          setMode(s.mode || 'system'); setPaletteKey(s.palette || 'cocodrilo');
          if (s.lang === 'system' || s.lang === 'es' || s.lang === 'en') setLangPref(s.lang);
          const bio = !!s.bio;
          setBiometricOn(bio);
          setHideAccounts(!!s.hideAccounts);
          // Sin biométrico el bloqueo de capturas queda siempre activo.
          setBlockCapture(!bio ? true : s.blockCapture !== false);
          if (s.exportFolder?.uri) setExportFolder(s.exportFolder);
        }
      } catch { /* sin ajustes */ }
      setBioState(await biometricState());
      setAccounts(await loadAccounts());
      setBooting(false);
    })();
  }, []);

  const persistSettings = useCallback(async (patch: Partial<{ mode: 'system' | 'light' | 'dark'; palette: PaletteKey; lang: 'system' | Lang; bio: boolean; hideAccounts: boolean; blockCapture: boolean; exportFolder: ExportFolder | null }>) => {
    const cur = { mode, palette: paletteKey, lang: langPref, bio: biometricOn, hideAccounts, blockCapture, exportFolder, ...patch } as any;
    try { await require('@react-native-async-storage/async-storage').default?.setItem?.('driloauth.settings', JSON.stringify(cur)); } catch { }
    if (patch.mode) setMode(patch.mode);
    if (patch.palette) setPaletteKey(patch.palette);
    if (patch.lang) setLangPref(patch.lang);
    if (patch.bio !== undefined) setBiometricOn(patch.bio);
    if (patch.hideAccounts !== undefined) setHideAccounts(patch.hideAccounts);
    if (patch.blockCapture !== undefined) setBlockCapture(patch.blockCapture);
    if (patch.exportFolder !== undefined) setExportFolder(patch.exportFolder);
  }, [mode, paletteKey, langPref, biometricOn, hideAccounts, blockCapture, exportFolder]);

  /** Abre el selector de carpeta del sistema y la recuerda para próximas exportaciones. */
  const chooseFolder = useCallback(async (): Promise<ExportFolder | null> => {
    if (!SaveFile?.pickFolder) { flash(tr('Actualiza el APK para elegir carpeta', 'Update the APK to choose a folder'), 'error'); return null; }
    try {
      const folder = await SaveFile.pickFolder();
      setExportFolder(folder);
      await persistSettings({ exportFolder: folder });
      return folder;
    } catch (e: any) {
      if (!/CANCELLED/i.test(String(e?.code || e?.message))) flash(tr('No se pudo elegir la carpeta', 'Could not choose the folder'), 'error');
      return null;
    }
  }, [flash, persistSettings, lang]);

  // Bloqueo biométrico al arrancar y al volver de fondo.
  useEffect(() => {
    if (!biometricOn) { setUnlocked(true); return; }
    const tryUnlock = async () => {
      if (await biometricState() === 'available' || await biometricState() === 'enabled') {
        const ok = await authenticate(tr('Desbloquea Autenticador Drilo', 'Unlock Autenticador Drilo'));
        setUnlocked(ok);
      } else setUnlocked(true);
    };
    // Al activar el biométrico ya se confirmó la identidad justo antes.
    if (skipUnlockRef.current) skipUnlockRef.current = false;
    else void tryUnlock();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void tryUnlock(); });
    return () => sub.remove();
  }, [biometricOn]);

  const persist = useCallback(async (next: OtpAccount[]) => { setAccounts(next); await saveAccounts(next); }, []);

  const addAccount = useCallback(async (acc: OtpAccount) => {
    // Sin duplicados: la misma clave no se añade dos veces.
    const key = (a: OtpAccount) => `${a.issuer}|${a.account}|${a.secret}`;
    if (accounts.some(a => key(a) === key(acc))) {
      flash(tr('Esa cuenta ya está añadida', 'That account is already added'), 'error');
      return;
    }
    // Lo más reciente primero.
    const next = [acc, ...accounts];
    await persist(next);
    setAddOpen(false); setAddManual(false);
    // Limpia el formulario para que la próxima cuenta empiece en blanco.
    setManual({ issuer: '', account: '', secret: '', algo: 'SHA1', digits: '6', period: '30' });
    flash(tr('Cuenta añadida', 'Account added'));
  }, [accounts, persist, flash, lang]);

  /** Añade varias cuentas de golpe (importación de Google Authenticator). */
  const addAccounts = useCallback(async (list: OtpAccount[]) => {
    const key = (a: OtpAccount) => `${a.issuer}|${a.account}|${a.secret}`;
    const have = new Set(accounts.map(key));
    const fresh = list.filter(a => { const k = key(a); if (have.has(k)) return false; have.add(k); return true; });
    const dup = list.length - fresh.length;
    if (!fresh.length) { flash(tr('Esas cuentas ya están añadidas', 'Those accounts are already added'), 'error'); return; }
    await persist([...fresh, ...accounts]);
    setAddOpen(false); setAddManual(false);
    flash(tr(`${fresh.length} cuenta(s) importada(s)`, `${fresh.length} account(s) imported`) + (dup ? tr(`, ${dup} duplicada(s)`, `, ${dup} duplicate(s)`) : ''));
  }, [accounts, persist, flash, lang]);

  /** Rellena el formulario con un enlace otpauth o una clave suelta pegada. */
  const fillFromText = useCallback((text: string): boolean => {
    const value = text.trim();
    if (!value) return false;
    const parsed = parseOtpauth(value);
    if (parsed) {
      setManual({
        issuer: parsed.issuer,
        account: parsed.account,
        secret: parsed.secret,
        algo: parsed.algo,
        digits: String(parsed.digits),
        period: String(parsed.period),
      });
      return true;
    }
    // Clave suelta (base32): solo se rellena la clave, respetando lo demás.
    const secret = normalizeSecret(value);
    if (/^[A-Z2-7]+$/.test(secret) && secret.length >= 8 && base32Decode(secret).length > 0) {
      setManual(m => ({ ...m, secret }));
      return true;
    }
    return false;
  }, []);

  const pasteFromClipboard = useCallback(async () => {
    const text = await Clipboard.getStringAsync().catch(() => '');
    if (!text || !text.trim()) { flash(tr('El portapapeles está vacío', 'The clipboard is empty'), 'error'); return; }
    if (isMigrationUri(text)) {
      const { accounts: imported } = parseMigrationUri(text);
      if (imported.length) { await addAccounts(imported); return; }
    }
    if (!fillFromText(text)) { flash(tr('No se reconoce lo pegado', 'Pasted content not recognized'), 'error'); return; }
    setAddManual(true);
  }, [addAccounts, fillFromText, flash, lang]);

  const deleteAccount = useCallback(async (i: number) => {
    const next = accounts.filter((_, j) => j !== i);
    await persist(next);
  }, [accounts, persist]);

  const openEdit = useCallback((i: number) => {
    const a = accounts[i];
    if (!a) return;
    setEdit({
      issuer: a.issuer || '',
      account: a.account || '',
      secret: a.secret || '',
      algo: a.algo || 'SHA1',
      digits: String(a.digits || 6),
      period: String(a.period || 30),
    });
    setAccMenu(null);
    // Deja cerrarse la hoja de opciones antes de abrir la de edición.
    setTimeout(() => setEditIndex(i), 240);
  }, [accounts]);

  const saveEdit = useCallback(async () => {
    if (editIndex === null) return;
    const secret = normalizeSecret(edit.secret);
    if (!secret) { flash(tr('Falta la clave', 'The key is missing'), 'error'); return; }
    if (!/^[A-Z2-7]+$/.test(secret) || secret.length < 8) { flash(tr('La clave no es válida', 'The key is not valid'), 'error'); return; }
    const next = accounts.map((a, j) => j === editIndex ? {
      ...a,
      issuer: edit.issuer.trim(),
      account: edit.account.trim(),
      secret,
      algo: edit.algo,
      digits: Math.max(1, Math.min(10, parseInt(edit.digits, 10) || 6)),
      period: Math.max(1, Math.min(300, parseInt(edit.period, 10) || 30)),
    } : a);
    await persist(next);
    setEditIndex(null);
    flash(tr('Cuenta actualizada', 'Account updated'));
  }, [editIndex, edit, accounts, persist, flash, lang]);

  const requestDelete = useCallback((i: number) => {
    if (!accounts[i]) return;
    setAccMenu(null);
    // Deja cerrarse la hoja de opciones antes de mostrar el diálogo.
    setTimeout(() => setConfirmDelete(i), 220);
  }, [accounts]);

  const confirmDeleteAccount = useCallback(async () => {
    if (confirmDelete === null) return;
    const i = confirmDelete;
    setConfirmDelete(null);
    if (biometricOn && bioState === 'available') {
      const ok = await authenticate(tr('Confirma que eres tú para eliminar la cuenta', 'Confirm it\'s you to delete the account'));
      if (!ok) { flash(tr('No se eliminó la cuenta', 'The account was not deleted'), 'error'); return; }
    }
    await deleteAccount(i);
    flash(tr('Cuenta eliminada', 'Account deleted'));
  }, [confirmDelete, biometricOn, bioState, deleteAccount, flash, lang]);

  const onScanned = useCallback(async (data: string) => {
    if (isMigrationUri(data)) {
      const { accounts: imported, skipped } = parseMigrationUri(data);
      if (!imported.length) { flash(tr('El QR no tiene cuentas compatibles', 'The QR has no compatible accounts'), 'error'); return; }
      await addAccounts(imported);
      if (skipped) flash(tr(`${imported.length} importadas · ${skipped} omitidas`, `${imported.length} imported · ${skipped} skipped`));
      return;
    }
    const acc = parseOtpauth(data);
    if (!acc) { flash(tr('QR no reconocido', 'QR not recognized'), 'error'); return; }
    await addAccount(acc);
  }, [addAccount, addAccounts, flash, lang]);

  /** Abre el escáner QR (expo-camera) y añade lo decodificado. */
  const startQrScan = useCallback(() => {
    // Deja cerrarse la hoja de añadir antes de abrir la cámara.
    setAddOpen(false);
    setTimeout(() => setQrScanOpen(true), 280);
  }, []);

  const doExport = useCallback(async (password: string) => {
    if (password.length < 8) { flash(tr('La contraseña debe tener al menos 8 caracteres', 'The password must be at least 8 characters'), 'error'); return; }
    // Primero la carpeta: si no hay una elegida, se pide antes de generar nada.
    let folder = exportFolder;
    if (!folder) {
      folder = await chooseFolder();
      if (!folder) return;
    }
    setExportBusy(true);
    // Deja pintar el indicador antes del cifrado (que es síncrono y pesa).
    await new Promise(r => setTimeout(r, 80));
    try {
      const payload = await encryptOtpPayload(password, accounts);
      const fileName = backupFileName();
      const f = new FsFile(Paths.cache, fileName);
      f.create({ overwrite: true });
      f.write(payload);
      const b64 = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(payload));
      if (SaveFile?.saveToFolder) {
        await SaveFile.saveToFolder(folder.uri, fileName, b64);
        flash(tr(`Guardado en ${folder.name}`, `Saved to ${folder.name}`));
      } else if (SaveFile) {
        await SaveFile.saveFile(fileName, b64);
        flash(tr('Claves guardadas', 'Keys saved'));
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(f.uri, { mimeType: 'application/octet-stream', dialogTitle: tr('Exportar claves (.drilotp)', 'Export keys (.drilotp)') });
      } else {
        flash(tr('Archivo generado', 'File generated'));
      }
      setExportPw(''); setExportOpen(false);
    } catch (e: any) {
      if (!/CANCELLED/i.test(String(e?.code || e?.message))) flash(tr('No se pudo exportar: ', 'Could not export: ') + (e?.message || e), 'error');
    } finally {
      setExportBusy(false);
    }
  }, [accounts, flash, exportFolder, chooseFolder, lang]);

  /** Paso 1: elegir el archivo y validar que sea un respaldo. */
  const pickImportFile = useCallback(async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'application/octet-stream', copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.length) return;
      const text = await new FsFile(res.assets[0].uri).text();
      if (!isOtpEnvelope(text)) { flash(tr('Ese archivo no es un respaldo válido', 'That file is not a valid backup'), 'error'); return; }
      setImportFile({ name: res.assets[0].name || 'respaldo.drilotp', text });
    } catch {
      flash(tr('No se pudo leer el archivo', 'Could not read the file'), 'error');
    }
  }, [flash, lang]);

  /** Paso 2: con la contraseña, descifrar e importar el archivo elegido. */
  const doImport = useCallback(async () => {
    if (!importFile) return;
    try {
      const entries = await decryptOtpPayload(importPw, importFile.text);
      // Fusionar sin duplicar por issuer+account+secret; lo importado queda primero.
      const seen = new Set(accounts.map(a => `${a.issuer}|${a.account}|${a.secret}`));
      const imported = entries.filter(e => !seen.has(`${e.issuer}|${e.account}|${e.secret}`));
      const next = [...imported, ...accounts];
      await persist(next);
      setImportOpen(false); setImportPw(''); setImportFile(null);
      flash(tr(`${entries.length} cuenta(s) importada(s)`, `${entries.length} account(s) imported`));
    } catch (e: any) {
      flash(/incorrecta|corrupto|formato/i.test(String(e?.message)) ? tr('Contraseña incorrecta o archivo inválido', 'Wrong password or invalid file') : tr('No se pudo importar', 'Could not import'));
    }
  }, [accounts, importPw, importFile, persist, flash, lang]);

  if (booting) {
    return (
      <View style={[st.center, { backgroundColor: c.bg }]}>
        <Image source={require('./assets/croc.png')} style={st.logo} resizeMode="contain" />
        <ActivityIndicator color={c.accent} style={{ marginTop: 16 }} />
      </View>
    );
  }

  if (biometricOn && !unlocked) {
    return (
      <ThemeCtx.Provider value={{ c }}>
        <View style={[st.center, { backgroundColor: c.bg }]}>
          <Image source={require('./assets/croc.png')} style={st.logo} resizeMode="contain" />
          <Text style={[st.h1, { marginTop: 16 }]}>Autenticador Drilo</Text>
          <Text style={[st.hint, { color: c.muted, marginTop: 6 }]}>{tr('Desbloquea con tu huella o rostro.', 'Unlock with your fingerprint or face.')}</Text>
          <Button label={tr('Desbloquear', 'Unlock')} icon="finger-print-outline" onPress={() => { void authenticate(tr('Desbloquea Autenticador Drilo', 'Unlock Autenticador Drilo')).then(setUnlocked); }} style={{ marginTop: 18 }} />
        </View>
      </ThemeCtx.Provider>
    );
  }

  return (
    <ThemeCtx.Provider value={{ c }}>
      <View style={[st.root, { backgroundColor: c.bg }]}>
        <StatusBar style={c.scheme === 'dark' ? 'light' : 'dark'} />
        <NavigationBar style={scheme === 'dark' ? 'dark' : 'light'} />
        {/* El inset del status bar vive dentro del header para que su color sea el mismo. */}
        <View style={[st.header, { backgroundColor: c.header, borderBottomColor: c.line, paddingTop: insets.top + 10, paddingBottom: 10 }]}>
          <View style={[st.headerLogoWrap, { backgroundColor: c.accentSoft, borderColor: c.line }]}>
            <Image source={require('./assets/croc.png')} style={st.headerLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.headerTitle}>Autenticador Drilo</Text>
            <Text style={[st.headerSub, { color: c.muted }]} numberOfLines={1}>
              {accounts.length === 0 ? tr('Sin cuentas todavía', 'No accounts yet') : lang === 'en' ? `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}` : `${accounts.length} ${accounts.length === 1 ? 'cuenta' : 'cuentas'}`}
            </Text>
          </View>
        </View>

        {/* Cartel de actualización debajo del toolbar (diseño de update-banner.svg) */}
        {!!update && dismissedUpdate !== update.version && (
          <View style={[st.updateBanner, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Pressable
              style={({ pressed }) => [{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0, opacity: pressed ? 0.8 : 1 }]}
              onPress={() => { setReleaseOpen(true); }}
              accessibilityRole="button"
              accessibilityLabel={tr(`Ver la actualización ${update.version}`, `View update ${update.version}`)}
            >
              <View style={[st.rowIcon, { backgroundColor: c.accentSoft }]}>
                <Ionicons name="arrow-down-circle-outline" size={17} color={c.accentInk} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.rowTitle} numberOfLines={1}>{tr('Nueva actualización disponible', 'New update available')}</Text>
                <Text style={[st.rowDetail, { color: c.muted }]} numberOfLines={1}>{tr(`Versión ${update.version} · toca para verla en GitHub`, `Version ${update.version} · tap to view it on GitHub`)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={c.faint} />
            </Pressable>
            <Pressable
              onPress={() => setDismissedUpdate(update.version)}
              hitSlop={10}
              style={({ pressed }) => ({ paddingLeft: 12, paddingRight: 6, opacity: pressed ? 0.6 : 1 })}
              accessibilityRole="button"
              accessibilityLabel={tr('Descartar aviso de actualización', 'Dismiss update notice')}
            >
              <Ionicons name="close" size={16} color={c.faint} />
            </Pressable>
          </View>
        )}

        <View style={{ flex: 1 }}>
          {tab === 'codes' ? (
            <FlatList
              contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
              data={accounts}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item, index }) => (
                <AccountRow acc={item} hideAccount={hideAccounts} lang={lang} onCopied={() => flash(tr('Código copiado', 'Code copied'))} onMenu={() => setAccMenu(index)} />
              )}
              ListEmptyComponent={
                <View style={[st.emptyCard, { backgroundColor: c.surface, borderColor: c.line }]}>
                  <View style={[st.emptyIcon, { backgroundColor: c.accentSoft }]}>
                    <Image source={require('./assets/croc.png')} style={{ width: 34, height: 34 }} resizeMode="contain" />
                  </View>
                  <Text style={st.emptyTitle}>{tr('Aún no hay cuentas', 'No accounts yet')}</Text>
                  <Text style={[st.hint, { color: c.muted, textAlign: 'center', marginTop: 4 }]}>{tr('Escanea un QR de configuración o añade la clave manualmente.', 'Scan a setup QR or add the key manually.')}</Text>
                  <Button label={tr('Añadir cuenta', 'Add account')} icon="add" onPress={() => { setAddOpen(true); setAddManual(false); }} style={{ marginTop: 14, alignSelf: 'stretch' }} />
                </View>
              }
            />
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
              <Text style={st.section}>{tr('Seguridad', 'Security')}</Text>
              <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line }]}>
                <SettingsRow icon="finger-print-outline" title={tr('Desbloqueo biométrico', 'Biometric unlock')} last detail={bioState === 'not-enrolled' ? tr('No hay huella/rostro registrado', 'No fingerprint/face enrolled') : bioState === 'unavailable' ? tr('Dispositivo sin sensor', 'Device without sensor') : tr('Pide huella o rostro al abrir', 'Asks for fingerprint or face on open')}
                  right={<Toggle value={biometricOn} onValueChange={v => {
                    if (v) {
                      // Activar también exige confirmar identidad.
                      if (bioState !== 'available') { flash(bioState === 'not-enrolled' ? tr('No hay huella/rostro registrado', 'No fingerprint/face enrolled') : tr('Dispositivo sin sensor biométrico', 'Device without biometric sensor'), 'error'); return; }
                      void (async () => {
                        const ok = await authenticate(tr('Confirma que eres tú para activar el desbloqueo biométrico', 'Confirm it\'s you to enable biometric unlock'));
                        if (!ok) { flash(tr('No se activó el biométrico', 'Biometrics were not enabled'), 'error'); return; }
                        skipUnlockRef.current = true;
                        await persistSettings({ bio: true });
                      })();
                      return;
                    }
                    // Desactivar también exige confirmar identidad.
                    void (async () => {
                      if (bioState === 'available') {
                        const ok = await authenticate(tr('Confirma que eres tú para desactivar el desbloqueo biométrico', 'Confirm it\'s you to disable biometric unlock'));
                        if (!ok) { flash(tr('No se desactivó el biométrico', 'Biometrics were not disabled'), 'error'); return; }
                      }
                      await persistSettings({ bio: false, blockCapture: true });
                    })();
                  }} />} />
                <SettingsRow icon="eye-off-outline" title={tr('Ocultar cuentas', 'Hide accounts')} detail={tr('En la lista de códigos solo se muestra el emisor', 'Only the issuer is shown in the code list')}
                  right={<Toggle value={hideAccounts} onValueChange={v => { void persistSettings({ hideAccounts: v }); }} />} />
                <View style={{ opacity: biometricOn ? 1 : 0.5 }}>
                  <SettingsRow icon="scan-outline" title={tr('Bloquear capturas', 'Block screenshots')} last detail={tr('Impide capturas y grabación de pantalla', 'Prevents screenshots and screen recording')}
                    right={<Toggle value={blockCapture} onValueChange={v => {
                      if (v) { void persistSettings({ blockCapture: true }); return; }
                      if (!biometricOn) { flash(tr('Activa el desbloqueo biométrico para poder desactivarlo', 'Enable biometric unlock to be able to disable it'), 'error'); return; }
                      void (async () => {
                        const ok = await authenticate(tr('Confirma que eres tú para desactivar el bloqueo de capturas', 'Confirm it\'s you to disable screenshot blocking'));
                        if (!ok) { flash(tr('No se desactivó el bloqueo', 'Blocking was not disabled'), 'error'); return; }
                        await persistSettings({ blockCapture: false });
                      })();
                    }} />} />
                </View>
              </View>
              <Text style={st.section}>{tr('Copia de seguridad', 'Backup')}</Text>
              <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line }]}>
                <SettingsRow icon="download-outline" title={tr('Exportar claves (.drilotp)', 'Export keys (.drilotp)')} detail={tr('Cifra el archivo y elige la carpeta', 'Encrypts the file and lets you choose the folder')} onPress={() => { setExportPw(''); setExportOpen(true); }} />
                <SettingsRow icon="folder-open-outline" title={tr('Carpeta de exportación', 'Export folder')} detail={exportFolder?.name || tr('Sin carpeta elegida', 'No folder chosen')} onPress={() => { void chooseFolder(); }} />
                <SettingsRow icon="logo-google" title={tr('Exportar para Google Authenticator', 'Export for Google Authenticator')} detail={tr('Muestra un QR que Google Authenticator puede escanear', 'Shows a QR Google Authenticator can scan')} onPress={() => setGoogleExportOpen(true)} />
                <SettingsRow icon="cloud-upload-outline" title={tr('Importar claves (.drilotp)', 'Import keys (.drilotp)')} detail={tr('Requiere la contraseña del archivo', 'Requires the file password')} last onPress={() => setImportOpen(true)} />
              </View>
              <Text style={st.section}>{tr('Apariencia', 'Appearance')}</Text>
              <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line }]}>
                <SettingsRow icon="contrast-outline" title={tr('Apariencia', 'Appearance')} detail={mode === 'system' ? tr('Seguir al sistema', 'Follow the system') : mode === 'dark' ? tr('Oscuro', 'Dark') : tr('Claro', 'Light')} onPress={() => setAppearanceOpen(true)} />
                <SettingsRow icon="language-outline" title={tr('Idioma', 'Language')} last detail={langPref === 'system' ? tr(`Sistema (${systemLang === 'es' ? 'Español' : 'English'})`, `System (${systemLang === 'es' ? 'Español' : 'English'})`) : langPref === 'en' ? 'English' : 'Español'} onPress={() => setLangOpen(true)} />
              </View>
              <Text style={st.section}>{tr('Acerca de', 'About')}</Text>
              <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line }]}>
                <SettingsRow icon="information-circle-outline" title={tr('Acerca de Autenticador Drilo', 'About Autenticador Drilo')} detail={tr(`Versión ${APP_VERSION} · privacidad y detalles`, `Version ${APP_VERSION} · privacy and details`)} onPress={() => setAboutOpen(true)} />
                <SettingsRow icon="refresh-outline" title={tr('Buscar actualizaciones', 'Check for updates')} last detail={update ? tr(`Versión ${update.version} pendiente`, `Version ${update.version} pending`) : tr(`Tienes la ${APP_VERSION}`, `You have ${APP_VERSION}`)} onPress={() => { void checkForUpdates(false); }} />
              </View>
              <Text style={[st.hint, { color: c.muted, marginTop: 16, textAlign: 'center' }]}>{tr('Autenticador Drilo · tus claves están cifradas y nunca salen del dispositivo.', 'Autenticador Drilo · your keys are encrypted and never leave the device.')}</Text>
            </ScrollView>
          )}
        </View>

        {/* Barra inferior */}
        <View style={[st.tabbar, { backgroundColor: c.tabbar, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, 8) }]}>
          <Pressable style={st.tab} onPress={() => setTab('codes')}>
            <View style={st.tabIcon}>
              <View pointerEvents="none" style={[st.tabPill, { backgroundColor: c.accentSoft, opacity: tab === 'codes' ? 1 : 0 }]} />
              <Ionicons name={tab === 'codes' ? 'keypad' : 'keypad-outline'} size={21} color={tab === 'codes' ? c.accentInk : c.muted} />
            </View>
            <Text style={[st.tabLabel, { color: tab === 'codes' ? c.ink : c.muted }]}>{tr('Códigos', 'Codes')}</Text>
          </Pressable>
          <Pressable style={st.fab} onPress={() => { setAddOpen(true); setAddManual(false); }}>
            <View style={[st.fabInner, { backgroundColor: c.accent, shadowColor: c.shadow }]}>
              <Ionicons name="add" size={26} color={c.scheme === 'dark' ? '#080A0E' : '#fff'} />
            </View>
          </Pressable>
          <Pressable style={st.tab} onPress={() => setTab('settings')}>
            <View style={st.tabIcon}>
              <View pointerEvents="none" style={[st.tabPill, { backgroundColor: c.accentSoft, opacity: tab === 'settings' ? 1 : 0 }]} />
              <Ionicons name={tab === 'settings' ? 'settings' : 'settings-outline'} size={21} color={tab === 'settings' ? c.accentInk : c.muted} />
            </View>
            <Text style={[st.tabLabel, { color: tab === 'settings' ? c.ink : c.muted }]}>{tr('Ajustes', 'Settings')}</Text>
          </Pressable>
        </View>

        {!!notice && (
          <Animated.View
            pointerEvents="none"
            style={[st.toast, {
              backgroundColor: c.ink,
              bottom: Math.max(insets.bottom, 8) + 74,
              shadowColor: c.shadow,
              opacity: toastAnim,
              transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
            }]}
          >
            <Ionicons name={notice.tone === 'error' ? 'alert-circle' : 'checkmark-circle'} size={17} color={notice.tone === 'error' ? '#FFB4AB' : c.bg} />
            <Text style={{ flex: 1, fontSize: 12.5, color: c.bg, fontWeight: '600' }}>{notice.msg}</Text>
          </Animated.View>
        )}

        {/* Hoja añadir cuenta */}
        <Sheet visible={addOpen} onClose={() => setAddOpen(false)} bottomInset={kbHeight} maxHeight={win.height * 0.85}>
          <Text style={st.sheetTitle}>{tr('Añadir cuenta', 'Add account')}</Text>
          {!addManual ? (
            <>
              <Button label={tr('Escanear QR', 'Scan QR')} icon="qr-code-outline" onPress={startQrScan} style={{ marginBottom: 10 }} />
              <Button label={tr('Pegar enlace otpauth', 'Paste otpauth link')} icon="clipboard-outline" variant="secondary" onPress={() => { void pasteFromClipboard(); }} style={{ marginBottom: 10 }} />
              <Button label={tr('Entrada manual', 'Manual entry')} icon="create-outline" variant="secondary" onPress={() => setAddManual(true)} />
            </>
          ) : (
            <ScrollView>
              <Field label={tr('Emitente', 'Issuer')} value={manual.issuer} onChangeText={t => setManual(m => ({ ...m, issuer: t }))} placeholder="GitHub, Google…" />
              <Field label={tr('Cuenta', 'Account')} value={manual.account} onChangeText={t => setManual(m => ({ ...m, account: t }))} placeholder={tr('Usuario o correo', 'User or email')} />
              <Field label={tr('Clave', 'Key')} value={manual.secret} onChangeText={t => setManual(m => ({ ...m, secret: normalizeSecret(t) }))} placeholder="JBSWY3DPEHPK3PXP" />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label={tr('Dígitos', 'Digits')} value={manual.digits} onChangeText={t => setManual(m => ({ ...m, digits: t }))} keyboardType="number-pad" /></View>
                <View style={{ flex: 1 }}><Field label={tr('Periodo', 'Period')} value={manual.period} onChangeText={t => setManual(m => ({ ...m, period: t }))} keyboardType="number-pad" /></View>
              </View>
              <Button label={tr('Pegar desde portapapeles', 'Paste from clipboard')} variant="ghost" icon="clipboard-outline" onPress={() => { void pasteFromClipboard(); }} style={{ marginBottom: 10 }} />
              <Button label={tr('Guardar', 'Save')} icon="checkmark" onPress={async () => {
                const secret = normalizeSecret(manual.secret);
                if (!secret) { flash(tr('Falta la clave', 'The key is missing'), 'error'); return; }
                if (!/^[A-Z2-7]+$/.test(secret) || secret.length < 8) { flash(tr('La clave no es válida', 'The key is not valid'), 'error'); return; }
                await addAccount({
                  issuer: manual.issuer.trim(),
                  account: manual.account.trim(),
                  secret,
                  algo: manual.algo,
                  digits: Math.max(1, Math.min(10, parseInt(manual.digits, 10) || 6)),
                  period: Math.max(1, Math.min(300, parseInt(manual.period, 10) || 30)),
                });
              }} />
              <Button label={tr('Volver', 'Back')} variant="ghost" onPress={() => setAddManual(false)} style={{ marginTop: 8 }} />
            </ScrollView>
          )}
        </Sheet>

        {/* Escáner QR con la cámara (expo-camera) */}
        <QrScanner
          visible={qrScanOpen}
          lang={lang}
          onClose={() => setQrScanOpen(false)}
          onScanned={data => { setQrScanOpen(false); void onScanned(data); }}
        />

        {/* Opciones de una cuenta (tres puntos) */}
        <Sheet visible={accMenu !== null} onClose={() => setAccMenu(null)} bottomInset={kbHeight}>
          {accMenu !== null && !!accounts[accMenu] && (
            <>
              <Text style={st.sheetTitle} numberOfLines={1}>
                {accounts[accMenu].issuer?.trim() || accounts[accMenu].account?.trim() || tr('Cuenta sin nombre', 'Unnamed account')}
              </Text>
              <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line, marginBottom: 12 }]}>
                <Pressable
                  onPress={() => openEdit(accMenu)}
                  style={({ pressed }) => [st.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                >
                  <View style={[st.rowIcon, { backgroundColor: c.accentSoft }]}>
                    <Ionicons name="create-outline" size={18} color={c.accentInk} />
                  </View>
                  <Text style={st.rowTitle}>{tr('Editar', 'Edit')}</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    const target = accMenu !== null ? accounts[accMenu] : undefined;
                    if (!target) return;
                    const codeNow = totpCode(target.secret, target.algo, target.digits, target.period, Date.now());
                    await Clipboard.setStringAsync(codeNow);
                    setAccMenu(null);
                    flash(tr('Código copiado', 'Code copied'));
                  }}
                  style={({ pressed }) => [st.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                >
                  <View style={[st.rowIcon, { backgroundColor: c.accentSoft }]}>
                    <Ionicons name="copy-outline" size={18} color={c.accentInk} />
                  </View>
                  <Text style={st.rowTitle}>{tr('Copiar código', 'Copy code')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => requestDelete(accMenu)}
                  style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                >
                  <View style={[st.rowIcon, { backgroundColor: c.dangerSoft }]}>
                    <Ionicons name="trash-outline" size={18} color={c.danger} />
                  </View>
                  <Text style={[st.rowTitle, { color: c.danger }]}>{tr('Eliminar', 'Delete')}</Text>
                </Pressable>
              </View>
              <Button label={tr('Cancelar', 'Cancel')} variant="ghost" onPress={() => setAccMenu(null)} />
            </>
          )}
        </Sheet>

        {/* Confirmar eliminación con diálogo propio */}
        <ConfirmDialog
          visible={confirmDelete !== null}
          lang={lang}
          title={tr('Eliminar cuenta', 'Delete account')}
          message={confirmDelete !== null && accounts[confirmDelete]
            ? tr(`¿Seguro que quieres eliminar «${accounts[confirmDelete].issuer?.trim() || accounts[confirmDelete].account?.trim() || 'Cuenta sin nombre'}»? Esta acción no se puede deshacer.`, `Are you sure you want to delete “${accounts[confirmDelete].issuer?.trim() || accounts[confirmDelete].account?.trim() || 'Unnamed account'}”? This action cannot be undone.`)
            : ''}
          confirmLabel={tr('Eliminar', 'Delete')}
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => { void confirmDeleteAccount(); }}
        />

        {/* Editar cuenta */}
        <Sheet visible={editIndex !== null} onClose={() => setEditIndex(null)} bottomInset={kbHeight} maxHeight={win.height * 0.88}>
          <Text style={st.sheetTitle}>{tr('Editar cuenta', 'Edit account')}</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Field label={tr('Emitente', 'Issuer')} value={edit.issuer} onChangeText={t => setEdit(e => ({ ...e, issuer: t }))} placeholder="GitHub, Google…" />
            <Field label={tr('Cuenta', 'Account')} value={edit.account} onChangeText={t => setEdit(e => ({ ...e, account: t }))} placeholder={tr('Usuario o correo', 'User or email')} />
            <Text style={[st.label, { color: c.muted }]}>{tr('Algoritmo', 'Algorithm')}</Text>
            <View style={[st.segmented, { backgroundColor: c.surfaceSunken, marginBottom: 12 }]}>
              {(['SHA1', 'SHA256', 'SHA512'] as Algo[]).map(a => (
                <Pressable key={a} style={[st.segment, edit.algo === a && [st.segmentActive, { backgroundColor: c.surface }]]} onPress={() => setEdit(e => ({ ...e, algo: a }))}>
                  <Text style={[st.segmentText, edit.algo === a && st.segmentTextActive]}>{a}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Field label={tr('Dígitos', 'Digits')} value={edit.digits} onChangeText={t => setEdit(e => ({ ...e, digits: t }))} keyboardType="number-pad" /></View>
              <View style={{ flex: 1 }}><Field label={tr('Periodo', 'Period')} value={edit.period} onChangeText={t => setEdit(e => ({ ...e, period: t }))} keyboardType="number-pad" /></View>
            </View>
            <Button label={tr('Guardar cambios', 'Save changes')} icon="checkmark" onPress={() => { void saveEdit(); }} />
            <Button label={tr('Cancelar', 'Cancel')} variant="ghost" onPress={() => setEditIndex(null)} style={{ marginTop: 8 }} />
          </ScrollView>
        </Sheet>

        {/* Exportar: misma hoja que importar, con carpeta destino */}
        <Sheet visible={exportOpen} onClose={() => { if (!exportBusy) setExportOpen(false); }} bottomInset={kbHeight} dismissable={!exportBusy}>
          <Text style={st.sheetTitle}>{tr('Exportar claves', 'Export keys')}</Text>
          <Text style={[st.hint, { color: c.muted, marginBottom: 12 }]}>{tr('El archivo .drilotp se cifra con tu contraseña. La carpeta elegida se recuerda para las próximas exportaciones.', 'The .drilotp file is encrypted with your password. The chosen folder is remembered for future exports.')}</Text>
          <Field label={tr('Contraseña del archivo', 'File password')} value={exportPw ?? ''} onChangeText={setExportPw} secure />
          {(exportPw ?? '').length > 0 && (exportPw ?? '').length < 8 && (
            <Text style={[st.hint, { color: c.danger, marginTop: -6, marginBottom: 8 }]}>{tr(`Mínimo 8 caracteres (llevas ${(exportPw ?? '').length}).`, `At least 8 characters (you have ${(exportPw ?? '').length}).`)}</Text>
          )}
          {!exportFolder && (
            <>
              <Text style={[st.label, { color: c.muted }]}>{tr('Carpeta de destino', 'Destination folder')}</Text>
              <Pressable
                onPress={() => { if (!exportBusy) void chooseFolder(); }}
                disabled={exportBusy}
                style={[st.folderRow, { backgroundColor: c.surfaceSunken, borderColor: c.line }]}
                accessibilityRole="button"
                accessibilityLabel={tr('Elegir carpeta de destino', 'Choose destination folder')}
              >
                <View style={[st.rowIcon, { backgroundColor: c.accentSoft }]}>
                  <Ionicons name="folder-open-outline" size={17} color={c.accentInk} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.rowTitle} numberOfLines={1}>{tr('Elegir carpeta', 'Choose folder')}</Text>
                  <Text style={[st.rowDetail, { color: c.muted }]} numberOfLines={1}>{tr('Se pedirá antes de generar el archivo', 'It will be asked before generating the file')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={c.faint} />
              </Pressable>
            </>
          )}
          {exportBusy && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 }}>
              <ActivityIndicator size="small" color={c.accent} />
              <Text style={[st.hint, { color: c.muted }]}>{tr('Cifrando y guardando…', 'Encrypting and saving…')}</Text>
            </View>
          )}
          <Button label={tr('Exportar', 'Export')} icon="download-outline" disabled={!exportPw || exportPw.length < 8 || exportBusy} loading={exportBusy} onPress={() => { void doExport(exportPw || ''); }} style={{ marginTop: 14 }} />
          <Button label={tr('Cancelar', 'Cancel')} variant="ghost" disabled={exportBusy} onPress={() => setExportOpen(false)} style={{ marginTop: 8 }} />
        </Sheet>

        {/* Importar */}
        <Sheet visible={importOpen} onClose={() => { setImportOpen(false); setImportFile(null); setImportPw(''); }} bottomInset={kbHeight}>
          <Text style={st.sheetTitle}>{tr('Importar .drilotp', 'Import .drilotp')}</Text>
          <Text style={[st.hint, { color: c.muted, marginBottom: 12 }]}>{tr('Elige el archivo y luego introduce la contraseña con la que se cifró.', 'Choose the file and then enter the password it was encrypted with.')}</Text>
          {!importFile ? (
            <Button label={tr('Elegir archivo', 'Choose file')} icon="document-outline" onPress={() => { void pickImportFile(); }} />
          ) : (
            <>
              <View style={[st.folderRow, { backgroundColor: c.surfaceSunken, borderColor: c.line }]}>
                <View style={[st.rowIcon, { backgroundColor: c.accentSoft }]}>
                  <Ionicons name="document-text-outline" size={17} color={c.accentInk} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.rowTitle} numberOfLines={1}>{importFile.name}</Text>
                  <Text style={[st.rowDetail, { color: c.muted }]}>{tr('Respaldo válido', 'Valid backup')}</Text>
                </View>
                <Pressable onPress={() => setImportFile(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Elegir otro archivo', 'Choose another file')}>
                  <Ionicons name="close-circle" size={19} color={c.faint} />
                </Pressable>
              </View>
              <Field label={tr('Contraseña del archivo', 'File password')} value={importPw} onChangeText={setImportPw} secure />
              <Button label={tr('Importar', 'Import')} icon="cloud-upload-outline" disabled={!importPw} onPress={() => { void doImport(); }} />
            </>
          )}
          <Button label={tr('Cancelar', 'Cancel')} variant="ghost" onPress={() => { setImportOpen(false); setImportFile(null); setImportPw(''); }} style={{ marginTop: 8 }} />
        </Sheet>

        {/* Exportar para Google Authenticator: QR de migración */}
        <Sheet visible={googleExportOpen} onClose={() => setGoogleExportOpen(false)} bottomInset={kbHeight} maxHeight={win.height * 0.9}>
          <Text style={st.sheetTitle}>{tr('Exportar para Google Authenticator', 'Export for Google Authenticator')}</Text>
          <Text style={[st.hint, { color: c.muted, marginBottom: 12 }]}>
            {tr('En Google Authenticator: Transferir cuentas → Importar. El QR lleva tus claves sin cifrar: no lo compartas.', 'In Google Authenticator: Transfer accounts → Import. The QR carries your keys unencrypted: do not share it.')}
          </Text>
          {migrationQr ? (
            <View style={{ alignItems: 'center' }}>
              <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 10 }}>
                <Image source={{ uri: migrationQr.uri }} style={{ width: migrationQr.display, height: migrationQr.display }} resizeMode="contain" />
              </View>
            </View>
          ) : (
            <Text style={[st.hint, { color: c.muted, textAlign: 'center' }]}>{tr('No hay cuentas para exportar.', 'There are no accounts to export.')}</Text>
          )}
          <Button label={tr('Copiar enlace', 'Copy link')} icon="copy-outline" variant="secondary" disabled={!migrationUri} onPress={() => { void Clipboard.setStringAsync(migrationUri).then(() => flash(tr('Enlace copiado', 'Link copied'))); }} style={{ marginTop: 14 }} />
          <Button label={tr('Cerrar', 'Close')} variant="ghost" onPress={() => setGoogleExportOpen(false)} style={{ marginTop: 8 }} />
        </Sheet>

        {/* Hoja de apariencia (tema + paleta) */}
        <Sheet visible={appearanceOpen} onClose={() => setAppearanceOpen(false)} bottomInset={kbHeight}>
          <Text style={st.sheetTitle}>{tr('Apariencia', 'Appearance')}</Text>
          <Text style={st.sectionLabel}>{tr('TEMA', 'THEME')}</Text>
          <View style={[st.rowBetween, { marginBottom: 10 }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={st.rowTitle}>{tr('Usa tema del dispositivo', 'Use device theme')}</Text>
              <Text style={[st.rowDetail, { color: c.muted }]}>{tr('Sigue la apariencia del sistema (claro u oscuro)', 'Follows the system appearance (light or dark)')}</Text>
            </View>
            <Toggle value={mode === 'system'} onValueChange={v => { void persistSettings({ mode: v ? 'system' : scheme }); }} />
          </View>
          <View style={[st.segmented, { backgroundColor: c.surfaceSunken }]}>
            {([['light', tr('Claro', 'Light'), 'sunny-outline'], ['dark', tr('Oscuro', 'Dark'), 'moon-outline']] as Array<['light' | 'dark', string, 'sunny-outline' | 'moon-outline']>).map(([m, label, icon]) => (
              <Pressable key={m} style={[st.segment, mode === m && [st.segmentActive, { backgroundColor: c.surface }]]} onPress={() => { void persistSettings({ mode: m }); }}>
                <Ionicons name={icon} size={14} color={mode === m ? c.ink : c.muted} />
                <Text style={[st.segmentText, mode === m && st.segmentTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[st.sectionLabel, { marginTop: 16 }]}>{tr('PALETA DE COLOR', 'COLOR PALETTE')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingVertical: 2 }}>
            {PALETTE_OPTIONS.map(o => {
              const selected = paletteKey === o.key;
              const swatch = scheme === 'dark' ? o.swatch.dark : o.swatch.light;
              return (
                <Pressable key={o.key} onPress={() => { void persistSettings({ palette: o.key }); }} style={{ alignItems: 'center', gap: 6 }} accessibilityRole="button" accessibilityLabel={tr(`Paleta ${o.label}`, `Palette ${PALETTE_EN[o.label] || o.label}`)}>
                  <View style={[st.paletteDot, { backgroundColor: swatch, borderColor: selected ? c.ink : 'transparent' }]}>
                    {selected && <Ionicons name="checkmark" size={17} color={scheme === 'dark' ? '#000' : '#fff'} />}
                  </View>
                  <Text style={[st.hint, selected && { color: c.ink, fontWeight: '600' }]}>{lang === 'en' ? (PALETTE_EN[o.label] || o.label) : o.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Button label={tr('Listo', 'Done')} variant="ghost" onPress={() => setAppearanceOpen(false)} style={{ marginTop: 14 }} />
        </Sheet>

        {/* Hoja de idioma */}
        <Sheet visible={langOpen} onClose={() => setLangOpen(false)} bottomInset={kbHeight}>
          <Text style={st.sheetTitle}>{tr('Idioma', 'Language')}</Text>
          <Text style={[st.hint, { color: c.muted, marginBottom: 12 }]}>{tr('La opción Sistema usa español si el dispositivo está en español; para cualquier otro idioma usa inglés.', 'The System option uses Spanish if the device is in Spanish; for any other language it uses English.')}</Text>
          <View style={[st.group, { backgroundColor: c.surface, borderColor: c.line }]}>
            {([['system', tr('Sistema (según el dispositivo)', 'System (device language)')], ['es', 'Español'], ['en', 'English']] as Array<['system' | Lang, string]>).map(([key, label], i) => {
              const selected = langPref === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => { void persistSettings({ lang: key }); }}
                  style={({ pressed }) => [st.row, i < 2 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, pressed && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={st.rowTitle}>{label}</Text>
                  </View>
                  {selected && <Ionicons name="checkmark-circle" size={19} color={c.accent} />}
                </Pressable>
              );
            })}
          </View>
          <Button label={tr('Listo', 'Done')} variant="ghost" onPress={() => setLangOpen(false)} style={{ marginTop: 14 }} />
        </Sheet>

        {/* Acerca de: cabecera + código fuente */}
        <Sheet visible={aboutOpen} onClose={() => setAboutOpen(false)} bottomInset={kbHeight} maxHeight={win.height * 0.9}>
          <View style={st.aboutHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={st.aboutTitle} numberOfLines={1}>{tr('Acerca de', 'About')}</Text>
              <Text style={[st.aboutSub, { color: c.muted }]} numberOfLines={1}>Autenticador Drilo</Text>
            </View>
            <Pressable onPress={() => setAboutOpen(false)} hitSlop={8} style={[st.closeBtn, { backgroundColor: c.surfaceSunken }]} accessibilityRole="button" accessibilityLabel={tr('Cerrar', 'Close')}>
              <Ionicons name="close" size={18} color={c.ink} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
            <View style={{ alignItems: 'center', marginTop: 4 }}>
              <Image source={require('./assets/croc.png')} style={{ width: 88, height: 88 }} resizeMode="contain" accessibilityIgnoresInvertColors />
              <Text style={[st.aboutAppName, { color: c.ink }]}>Autenticador Drilo</Text>
              <Text style={[st.hint, { color: c.muted, marginTop: 2 }]}>{tr(`Versión ${APP_VERSION}`, `Version ${APP_VERSION}`)}</Text>
            </View>
            <Text style={[st.aboutSection, { color: c.muted }]}>{tr('Código fuente', 'Source code')}</Text>
            <View style={[st.aboutSourceCard, { backgroundColor: c.surface, borderColor: c.line }]}>
              <View style={st.rowBetween}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.rowTitle} numberOfLines={1}>{SOURCE_REPO_NAME}</Text>
                  <Text style={[st.rowDetail, { color: c.muted }]}>{tr('Repositorio en GitHub', 'Repository on GitHub')}</Text>
                </View>
                <Ionicons name="logo-github" size={22} color={c.ink} />
              </View>
              <Button label={tr('Ver en GitHub', 'View on GitHub')} icon="open-outline" variant="secondary" onPress={() => { void Linking.openURL(SOURCE_REPO); }} style={{ marginTop: 12 }} />
              <Button label={tr('Danos una estrella', 'Give us a star')} icon="star-outline" onPress={() => { void Linking.openURL(SOURCE_REPO); }} style={{ marginTop: 8 }} />
              <Button label={tr('Compartir repositorio', 'Share repository')} icon="share-outline" variant="secondary" onPress={() => { void Share.share({ message: tr(`Autenticador Drilo · código fuente: ${SOURCE_REPO}`, `Autenticador Drilo · source code: ${SOURCE_REPO}`) }); }} style={{ marginTop: 8 }} />
            </View>
            <Text style={[st.hint, { color: c.muted, textAlign: 'center', marginTop: 16 }]}>{tr('Hecho con Expo y React Native · ZendTay Studio', 'Made with Expo and React Native · ZendTay Studio')}</Text>
            <Button label={tr('Cerrar', 'Close')} variant="ghost" onPress={() => setAboutOpen(false)} style={{ marginTop: 4 }} />
          </ScrollView>
        </Sheet>

        {/* Hoja: notas de la actualización (release de GitHub) */}
        <Sheet visible={releaseOpen && !!update} onClose={() => setReleaseOpen(false)} bottomInset={kbHeight} maxHeight={win.height * 0.85}>
          {!!update && (
            <>
              <Text style={st.sheetTitle}>{tr('Nueva actualización', 'New update')}</Text>
              <Text style={[st.hint, { color: c.muted, marginBottom: 12 }]}>{tr(`Versión ${update.version} disponible`, `Version ${update.version} available`)}</Text>
              <ScrollView style={st.sheetScroll} showsVerticalScrollIndicator={false}>
                <Markdown style={md}>
                  {update.body || tr('Esta release no tiene notas.', 'This release has no notes.')}
                </Markdown>
              </ScrollView>
              <Button label={tr('Ver en GitHub', 'View on GitHub')} icon="open-outline" onPress={() => { void Linking.openURL(update.url); }} style={{ marginTop: 8 }} />
              <Button label={tr('Cancelar', 'Cancel')} variant="ghost" onPress={() => { setReleaseOpen(false); }} style={{ marginTop: 8 }} />
            </>
          )}
        </Sheet>
      </View>
    </ThemeCtx.Provider>
  );
}

export default function App() {
  // No se bloquea la UI esperando las fuentes: si tardan (o fallan), se pinta
  // con la fuente del sistema y se actualiza cuando lleguen.
  useFonts(FONT);
  return (
    <ErrorBoundary>
      <SafeAreaProvider><AppInner /></SafeAreaProvider>
    </ErrorBoundary>
  );
}

/** Muestra el error en vez de dejar la pantalla en blanco si algo revienta. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { err: string | null }> {
  state: { err: string | null } = { err: null };
  static getDerivedStateFromError(err: Error) { return { err: err.message }; }
  render() {
    if (this.state.err) {
      return (
        <View style={st.center}>
          <Ionicons name="alert-circle-outline" size={40} color="#CF2E24" />
          <Text style={[st.h1, { marginTop: 12 }]}>{deviceLang() === 'en' ? 'Something went wrong' : 'Algo falló al abrir'}</Text>
          <Text style={[st.hint, { marginTop: 6, textAlign: 'center', paddingHorizontal: 24 }]}>{this.state.err}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const st = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 96, height: 96 },
  h1: { fontSize: 22, fontWeight: '700' },
  hint: { fontSize: 13 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  headerLogoWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  headerLogo: { width: 27, height: 27 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerSub: { fontSize: 12, marginTop: 1 },
  toast: { position: 'absolute', left: 24, right: 24, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 13, shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  updateBanner: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 10, paddingLeft: 12, paddingRight: 14 },
  section: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', marginTop: 16, marginBottom: 8, marginHorizontal: 4, opacity: 0.55 },
  group: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowDetail: { fontSize: 12.5, marginTop: 2 },
  card: { borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  accTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  accountAvatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  accountTitle: { fontSize: 15, fontWeight: '600' },
  accountSub: { fontSize: 12.5, marginTop: 1 },
  accDivider: { height: StyleSheet.hairlineWidth, marginTop: 12, marginBottom: 10 },
  accCodeRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  bigCode: { fontSize: 27, fontWeight: '700', letterSpacing: 1.5, fontVariant: ['tabular-nums'] },
  nextLabel: { fontSize: 10.5, fontWeight: '600' },
  nextCode: { fontSize: 14, fontWeight: '600', letterSpacing: 1.2, marginTop: 1, fontVariant: ['tabular-nums'] },
  emptyCard: { alignItems: 'center', borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 24, marginTop: 28 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  toggle: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, paddingVertical: 12, paddingHorizontal: 14 },
  tabbar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { width: 50, height: 30, alignItems: 'center', justifyContent: 'center' },
  tabPill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 15 },
  tabLabel: { fontSize: 11, fontWeight: '600' },
  fab: { marginHorizontal: 8 },
  fabInner: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', marginTop: -20, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  dialogBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialogCard: { width: '100%', maxWidth: 340, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 20, shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  dialogTitle: { fontSize: 17, fontWeight: '700' },
  dialogMsg: { fontSize: 13.5, lineHeight: 19, marginTop: 8 },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingTop: 10, gap: 4 },
  sheetScroll: { flexShrink: 1 },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginBottom: 12, opacity: 0.9 },
  sheetTitle: { fontSize: 19, fontWeight: '700', marginBottom: 12 },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, opacity: 0.6, marginBottom: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3 },
  segment: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 9, paddingVertical: 8 },
  segmentActive: {},
  segmentText: { fontSize: 13, fontWeight: '600', opacity: 0.7 },
  segmentTextActive: { opacity: 1 },
  paletteDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  folderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12, marginBottom: 4 },
  aboutHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  aboutTitle: { fontSize: 17.5, fontWeight: '600', letterSpacing: -0.4 },
  aboutSub: { fontSize: 11.5, marginTop: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  aboutAppName: { fontSize: 20, fontWeight: '700', marginTop: 10 },
  aboutSection: { fontSize: 12, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  aboutSourceCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
});