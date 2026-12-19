import type Ionicons from '@expo/vector-icons/Ionicons';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

/**
 * Detección de icono de plataforma a partir del emisor/cuenta de una clave.
 * Usa MaterialCommunityIcons para la mayoría de marcas e Ionicons para las
 * que no existen en el set principal.
 */

type IonGlyph = keyof typeof Ionicons.glyphMap;
type MciGlyph = keyof typeof MaterialCommunityIcons.glyphMap;

export type BrandIcon =
  | { family: 'ion'; name: IonGlyph }
  | { family: 'mci'; name: MciGlyph };

export interface PlatformDef {
  id: string;
  label: string;
  icon: BrandIcon;
  aliases: string[];
  domains?: string[];
}

export type PlatformMatch = BrandIcon & { id: string; color: string };

/** Color de marca representativo de cada plataforma (un solo tono). */
const BRAND_COLORS: Record<string, string> = {
  google: '#4285F4', gmail: '#EA4335', 'google-drive': '#1FA463', 'google-cloud': '#4285F4',
  'google-play': '#34A853', 'google-maps': '#EA4335', 'google-meet': '#00897B', youtube: '#FF0000',
  microsoft: '#00A4EF', outlook: '#0078D4', onedrive: '#0078D4', teams: '#6264A7', office: '#D83B01',
  excel: '#217346', word: '#2B579A', powerpoint: '#D24726', sharepoint: '#038387', azure: '#0078D4',
  edge: '#0078D4', xbox: '#107C10', windows: '#0078D4',
  apple: '#1D1D1F', icloud: '#3693F3', safari: '#0A84FF',
  github: '#24292F', gitlab: '#FC6D26', bitbucket: '#0052CC', docker: '#2496ED', kubernetes: '#326CE5',
  linux: '#F5C400', ubuntu: '#E95420', android: '#3DDC84', firefox: '#FF7139', chrome: '#4285F4',
  opera: '#FF1B2D', vercel: '#000000', npm: '#CB3837', firebase: '#FFCA28', git: '#F05032',
  stackoverflow: '#F58025', devto: '#0A0A0A', codepen: '#000000', jsfiddle: '#0084FF', python: '#3776AB',
  nodejs: '#339933', react: '#61DAFB', vue: '#42B883', angular: '#DD0031', laravel: '#FF2D20',
  tailwind: '#06B6D4', bootstrap: '#7952B3', sass: '#CC6699', graphql: '#E10098', jquery: '#0769AD',
  wordpress: '#21759B',
  facebook: '#1877F2', messenger: '#0084FF', instagram: '#E4405F', threads: '#000000', whatsapp: '#25D366',
  telegram: '#26A5E4', signal: '#3A76F0', discord: '#5865F2', slack: '#4A154B', skype: '#00AFF0',
  wechat: '#07C160', twitter: '#1DA1F2', x: '#000000', linkedin: '#0A66C2', reddit: '#FF4500',
  pinterest: '#E60023', snapchat: '#FFFC00', tiktok: '#FE2C55', twitch: '#9146FF', tumblr: '#36465D',
  flickr: '#0063DC', mastodon: '#6364FF', vk: '#0077FF', weibo: '#E6162D', medium: '#000000',
  spotify: '#1DB954', soundcloud: '#FF5500', vimeo: '#1AB7EA', netflix: '#E50914', hulu: '#1CE783',
  deviantart: '#05CC47', artstation: '#13AFF0', dribbble: '#EA4C89', behance: '#1769FF',
  steam: '#1B2838', playstation: '#0070D1', nintendo: '#E60012', ubisoft: '#000000', origin: '#F56C2D',
  gog: '#86328A', minecraft: '#62B47A', humble: '#CC2929', epicgames: '#313131', riotgames: '#EB0029',
  trello: '#0052CC', jira: '#2684FF', atlassian: '#0052CC', figma: '#F24E1E', notion: '#000000',
  evernote: '#00A82D', lastpass: '#D32D27', onepassword: '#1A8CFF', bitwarden: '#175DDC', proton: '#6D4AFF',
  dropbox: '#0061FF', box: '#0061D5', salesforce: '#00A1E0', hubspot: '#FF7A59', paypal: '#0070BA',
  venmo: '#3D95CE', square: '#000000', bitcoin: '#F7931A', ethereum: '#627EEA', litecoin: '#345D9D',
  amazon: '#FF9900', aws: '#FF9900', yahoo: '#6001D2', wikipedia: '#000000', patreon: '#FF424D',
  goodreads: '#75420E', plex: '#E5A00D', emby: '#52B54B', kodi: '#17B2E7',
  'pearly-cloud': '#E8A07A',
  roblox: '#000000',
  battlenet: '#4381C3',
  rockstar: '#FCAF17',
  supercell: '#1A1A1A',
  bungie: '#0075BB',
  itchio: '#FA5C5C',
  pubg: '#F4B942',
  bluesky: '#0285FF',
  line: '#00C300',
  viber: '#7360F2',
  kakaotalk: '#FFCD00',
  matrix: '#000000',
  zulip: '#6492FE',
  bereal: '#000000',
  clubhouse: '#FFE450',
  kick: '#53FC19',
  rumble: '#85C742',
  crunchyroll: '#FF5E00',
  hbomax: '#000000',
  paramountplus: '#0064FF',
  deezer: '#A238FF',
  tidal: '#000000',
  audible: '#F8991C',
  pocketcasts: '#F43E37',
  cloudflare: '#F38020',
  supabase: '#3FCF8E',
  anthropic: '#191919',
  huggingface: '#FFD21E',
  codeberg: '#2185D0',
  gitea: '#609926',
  keybase: '#33A0FF',
  namecheap: '#DE3723',
  binance: '#F0B90B',
  metamask: '#F6851B',
  revolut: '#191C1F',
  wise: '#9FE870',
  mercadopago: '#00B1EA',
  nubank: '#820AD1',
  stripe: '#635BFF',
  shopify: '#7AB55C',
  uber: '#000000',
  airbnb: '#FF5A5F',
  aliexpress: '#FF4747',
  booking: '#003A9A',
  duolingo: '#58CC02',
  tinder: '#FF6B6B',
  samsung: '#1428A0',
  xiaomi: '#FF6900',
  zoom: '#0B5CFF',
  onlyfans: '#00AFF0',
  digitalocean: '#0080FF',
  mongodb: '#47A248',
  coinbase: '#0052FF',
  cashapp: '#00C244',
  qq: '#1EBAFC',
  rocketchat: '#F5455C',
  pokemon: '#FFCB05',
  garena: '#FF5A00',
  trovo: '#23D95F',
  truthsocial: '#333333',
  disneyplus: '#113CCF',
  primevideo: '#00A8E1',
  openai: '#000000',
  fastmail: '#1B64CE',
  kraken: '#5741D9',
  temu: '#FB7701',
  shein: '#000000',
};

const FALLBACK_COLOR = '#6B7280';

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h.padEnd(6, '0');
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

const mix = (hex: string, target: string, amount: number) => {
  const a = parseHex(hex);
  const b = parseHex(target);
  return toHex(
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  );
};

const luminance = (hex: string) => {
  const [r, g, b] = parseHex(hex).map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const rgba = (hex: string, alpha: number) => {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

/** Ajusta el color de marca para que se lea bien sobre el tema activo. */
export function brandTint(hex: string, scheme: 'light' | 'dark'): { fg: string; bg: string } {
  const lum = luminance(hex);
  let fg = hex;
  if (scheme === 'dark') {
    if (lum < 0.16) fg = mix(hex, '#FFFFFF', 0.72);
    else if (lum < 0.32) fg = mix(hex, '#FFFFFF', 0.35);
    else if (lum < 0.42) fg = mix(hex, '#FFFFFF', 0.12);
  } else {
    if (lum > 0.7) fg = mix(hex, '#000000', 0.42);
    else if (lum > 0.55) fg = mix(hex, '#000000', 0.22);
    else if (lum < 0.025) fg = mix(hex, '#000000', 0.1);
  }
  return { fg, bg: rgba(fg, scheme === 'dark' ? 0.17 : 0.12) };
}

export const PLATFORMS: PlatformDef[] = [
  // ── Google ──────────────────────────────────────────────────────────────
  { id: 'google', label: 'Google', icon: { family: 'mci', name: 'google' }, aliases: ['google', 'google account', 'google workspace', 'google workspace admin', 'google one'], domains: ['google.com'] },
  { id: 'gmail', label: 'Gmail', icon: { family: 'mci', name: 'gmail' }, aliases: ['gmail', 'google mail', 'googlemail'], domains: ['gmail.com', 'googlemail.com'] },
  { id: 'google-drive', label: 'Google Drive', icon: { family: 'mci', name: 'google-drive' }, aliases: ['google drive', 'gdrive'] },
  { id: 'google-cloud', label: 'Google Cloud', icon: { family: 'mci', name: 'google-cloud' }, aliases: ['google cloud', 'google cloud platform', 'gcp'] },
  { id: 'google-play', label: 'Google Play', icon: { family: 'mci', name: 'google-play' }, aliases: ['google play', 'google play store', 'play store'] },
  { id: 'google-maps', label: 'Google Maps', icon: { family: 'mci', name: 'google-maps' }, aliases: ['google maps'] },
  { id: 'google-meet', label: 'Google Meet', icon: { family: 'mci', name: 'video-outline' }, aliases: ['google meet', 'google meet video'] },
  { id: 'youtube', label: 'YouTube', icon: { family: 'mci', name: 'youtube' }, aliases: ['youtube', 'youtube music', 'youtube tv', 'yt'], domains: ['youtube.com'] },

  // ── Microsoft ───────────────────────────────────────────────────────────
  { id: 'microsoft', label: 'Microsoft', icon: { family: 'mci', name: 'microsoft' }, aliases: ['microsoft', 'microsoft account', 'microsoft store'], domains: ['microsoft.com', 'microsoftonline.com'] },
  { id: 'outlook', label: 'Outlook', icon: { family: 'mci', name: 'microsoft-outlook' }, aliases: ['outlook', 'microsoft outlook', 'outlook.com', 'hotmail', 'msn', 'live mail'], domains: ['outlook.com', 'hotmail.com', 'msn.com', 'live.com'] },
  { id: 'onedrive', label: 'OneDrive', icon: { family: 'mci', name: 'microsoft-onedrive' }, aliases: ['onedrive', 'microsoft onedrive', 'skydrive'] },
  { id: 'teams', label: 'Microsoft Teams', icon: { family: 'mci', name: 'microsoft-teams' }, aliases: ['microsoft teams', 'microsoft teams free', 'teams'] },
  { id: 'office', label: 'Microsoft 365 / Office', icon: { family: 'mci', name: 'microsoft-office' }, aliases: ['microsoft office', 'microsoft office 365', 'microsoft 365', 'office 365', 'office'] },
  { id: 'excel', label: 'Microsoft Excel', icon: { family: 'mci', name: 'microsoft-excel' }, aliases: ['microsoft excel', 'excel'] },
  { id: 'word', label: 'Microsoft Word', icon: { family: 'mci', name: 'microsoft-word' }, aliases: ['microsoft word', 'word'] },
  { id: 'powerpoint', label: 'Microsoft PowerPoint', icon: { family: 'mci', name: 'microsoft-powerpoint' }, aliases: ['microsoft powerpoint', 'powerpoint', 'power point'] },
  { id: 'sharepoint', label: 'Microsoft SharePoint', icon: { family: 'mci', name: 'microsoft-sharepoint' }, aliases: ['sharepoint', 'microsoft sharepoint'] },
  { id: 'azure', label: 'Microsoft Azure', icon: { family: 'mci', name: 'microsoft-azure' }, aliases: ['microsoft azure', 'azure', 'azure ad', 'azure devops', 'entra', 'entra id', 'microsoft entra'] },
  { id: 'edge', label: 'Microsoft Edge', icon: { family: 'mci', name: 'microsoft-edge' }, aliases: ['microsoft edge', 'edge'] },
  { id: 'xbox', label: 'Xbox', icon: { family: 'mci', name: 'microsoft-xbox' }, aliases: ['xbox', 'microsoft xbox', 'xbox live', 'xbox game pass'] },
  { id: 'windows', label: 'Windows', icon: { family: 'mci', name: 'microsoft-windows' }, aliases: ['windows', 'microsoft windows'] },

  // ── Apple ───────────────────────────────────────────────────────────────
  { id: 'apple', label: 'Apple', icon: { family: 'mci', name: 'apple' }, aliases: ['apple', 'apple id', 'apple account'], domains: ['apple.com'] },
  { id: 'icloud', label: 'iCloud', icon: { family: 'mci', name: 'apple-icloud' }, aliases: ['icloud', 'apple icloud', 'icloud mail'], domains: ['icloud.com', 'me.com', 'mac.com'] },
  { id: 'safari', label: 'Safari', icon: { family: 'mci', name: 'apple-safari' }, aliases: ['safari', 'apple safari'] },

  // ── Desarrollo, nube y tecnología ───────────────────────────────────────
  { id: 'github', label: 'GitHub', icon: { family: 'mci', name: 'github' }, aliases: ['github', 'github enterprise', 'github copilot'], domains: ['github.com'] },
  { id: 'gitlab', label: 'GitLab', icon: { family: 'mci', name: 'gitlab' }, aliases: ['gitlab'], domains: ['gitlab.com'] },
  { id: 'bitbucket', label: 'Bitbucket', icon: { family: 'mci', name: 'bitbucket' }, aliases: ['bitbucket', 'stash'], domains: ['bitbucket.org'] },
  { id: 'docker', label: 'Docker', icon: { family: 'mci', name: 'docker' }, aliases: ['docker', 'docker hub'] },
  { id: 'kubernetes', label: 'Kubernetes', icon: { family: 'mci', name: 'kubernetes' }, aliases: ['kubernetes', 'k8s'] },
  { id: 'linux', label: 'Linux', icon: { family: 'mci', name: 'linux' }, aliases: ['linux', 'tux'] },
  { id: 'ubuntu', label: 'Ubuntu', icon: { family: 'mci', name: 'ubuntu' }, aliases: ['ubuntu'] },
  { id: 'android', label: 'Android', icon: { family: 'mci', name: 'android' }, aliases: ['android', 'google android'] },
  { id: 'firefox', label: 'Firefox', icon: { family: 'mci', name: 'firefox' }, aliases: ['firefox', 'mozilla firefox'] },
  { id: 'chrome', label: 'Google Chrome', icon: { family: 'mci', name: 'google-chrome' }, aliases: ['chrome', 'google chrome', 'chromium'] },
  { id: 'opera', label: 'Opera', icon: { family: 'mci', name: 'opera' }, aliases: ['opera', 'opera browser'] },
  { id: 'vercel', label: 'Vercel', icon: { family: 'ion', name: 'logo-vercel' }, aliases: ['vercel'], domains: ['vercel.com'] },
  { id: 'npm', label: 'npm', icon: { family: 'mci', name: 'npm' }, aliases: ['npm', 'npmjs'], domains: ['npmjs.com'] },
  { id: 'firebase', label: 'Firebase', icon: { family: 'mci', name: 'firebase' }, aliases: ['firebase', 'google firebase'] },
  { id: 'git', label: 'Git', icon: { family: 'mci', name: 'git' }, aliases: ['git', 'git scm'] },
  { id: 'stackoverflow', label: 'Stack Overflow', icon: { family: 'mci', name: 'stack-overflow' }, aliases: ['stack overflow', 'stackoverflow', 'stack exchange'] },
  { id: 'devto', label: 'DEV Community', icon: { family: 'mci', name: 'dev-to' }, aliases: ['dev.to', 'devto', 'dev community'] },
  { id: 'codepen', label: 'CodePen', icon: { family: 'mci', name: 'codepen' }, aliases: ['codepen'] },
  { id: 'jsfiddle', label: 'JSFiddle', icon: { family: 'mci', name: 'jsfiddle' }, aliases: ['jsfiddle'] },
  { id: 'python', label: 'Python', icon: { family: 'ion', name: 'logo-python' }, aliases: ['python', 'python.org'] },
  { id: 'nodejs', label: 'Node.js', icon: { family: 'mci', name: 'nodejs' }, aliases: ['node.js', 'nodejs', 'node'] },
  { id: 'react', label: 'React', icon: { family: 'mci', name: 'react' }, aliases: ['react', 'reactjs', 'react native'] },
  { id: 'vue', label: 'Vue.js', icon: { family: 'ion', name: 'logo-vue' }, aliases: ['vue', 'vuejs', 'vue.js'] },
  { id: 'angular', label: 'Angular', icon: { family: 'mci', name: 'angular' }, aliases: ['angular', 'angularjs'] },
  { id: 'laravel', label: 'Laravel', icon: { family: 'mci', name: 'laravel' }, aliases: ['laravel'] },
  { id: 'tailwind', label: 'Tailwind CSS', icon: { family: 'mci', name: 'tailwind' }, aliases: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { id: 'bootstrap', label: 'Bootstrap', icon: { family: 'mci', name: 'bootstrap' }, aliases: ['bootstrap'] },
  { id: 'sass', label: 'Sass', icon: { family: 'mci', name: 'sass' }, aliases: ['sass', 'scss'] },
  { id: 'graphql', label: 'GraphQL', icon: { family: 'mci', name: 'graphql' }, aliases: ['graphql'] },
  { id: 'jquery', label: 'jQuery', icon: { family: 'mci', name: 'jquery' }, aliases: ['jquery'] },
  { id: 'wordpress', label: 'WordPress', icon: { family: 'mci', name: 'wordpress' }, aliases: ['wordpress', 'wordpress.com', 'woocommerce'], domains: ['wordpress.com'] },

  // ── Redes sociales y mensajería ─────────────────────────────────────────
  { id: 'facebook', label: 'Facebook', icon: { family: 'mci', name: 'facebook' }, aliases: ['facebook', 'facebook business'], domains: ['facebook.com', 'fb.com'] },
  { id: 'messenger', label: 'Messenger', icon: { family: 'mci', name: 'facebook-messenger' }, aliases: ['messenger', 'facebook messenger'] },
  { id: 'instagram', label: 'Instagram', icon: { family: 'mci', name: 'instagram' }, aliases: ['instagram'], domains: ['instagram.com'] },
  { id: 'threads', label: 'Threads', icon: { family: 'ion', name: 'logo-threads' }, aliases: ['threads', 'meta threads'], domains: ['threads.net'] },
  { id: 'whatsapp', label: 'WhatsApp', icon: { family: 'mci', name: 'whatsapp' }, aliases: ['whatsapp', 'whatsapp business'], domains: ['whatsapp.com'] },
  { id: 'telegram', label: 'Telegram', icon: { family: 'mci', name: 'send' }, aliases: ['telegram', 'telegram web', 'telegram desktop'], domains: ['telegram.org', 't.me'] },
  { id: 'signal', label: 'Signal', icon: { family: 'mci', name: 'signal' }, aliases: ['signal', 'signal messenger'] },
  { id: 'discord', label: 'Discord', icon: { family: 'ion', name: 'logo-discord' }, aliases: ['discord'], domains: ['discord.com', 'discord.gg'] },
  { id: 'slack', label: 'Slack', icon: { family: 'mci', name: 'slack' }, aliases: ['slack'], domains: ['slack.com'] },
  { id: 'skype', label: 'Skype', icon: { family: 'mci', name: 'skype' }, aliases: ['skype', 'skype for business'] },
  { id: 'wechat', label: 'WeChat', icon: { family: 'mci', name: 'wechat' }, aliases: ['wechat', 'weixin'] },
  { id: 'twitter', label: 'Twitter', icon: { family: 'mci', name: 'twitter' }, aliases: ['twitter'] },
  { id: 'x', label: 'X', icon: { family: 'ion', name: 'logo-x' }, aliases: ['x', 'x.com', 'twitter x', 'x twitter'], domains: ['x.com', 'twitter.com'] },
  { id: 'linkedin', label: 'LinkedIn', icon: { family: 'mci', name: 'linkedin' }, aliases: ['linkedin', 'linkedin learning'], domains: ['linkedin.com'] },
  { id: 'reddit', label: 'Reddit', icon: { family: 'mci', name: 'reddit' }, aliases: ['reddit'], domains: ['reddit.com'] },
  { id: 'pinterest', label: 'Pinterest', icon: { family: 'mci', name: 'pinterest' }, aliases: ['pinterest'] },
  { id: 'snapchat', label: 'Snapchat', icon: { family: 'mci', name: 'snapchat' }, aliases: ['snapchat'] },
  { id: 'tiktok', label: 'TikTok', icon: { family: 'ion', name: 'logo-tiktok' }, aliases: ['tiktok', 'tik tok'], domains: ['tiktok.com'] },
  { id: 'twitch', label: 'Twitch', icon: { family: 'mci', name: 'twitch' }, aliases: ['twitch'], domains: ['twitch.tv'] },
  { id: 'tumblr', label: 'Tumblr', icon: { family: 'ion', name: 'logo-tumblr' }, aliases: ['tumblr'] },
  { id: 'flickr', label: 'Flickr', icon: { family: 'ion', name: 'logo-flickr' }, aliases: ['flickr'] },
  { id: 'mastodon', label: 'Mastodon', icon: { family: 'mci', name: 'mastodon' }, aliases: ['mastodon'] },
  { id: 'vk', label: 'VK', icon: { family: 'ion', name: 'logo-vk' }, aliases: ['vk', 'vkontakte'] },
  { id: 'weibo', label: 'Weibo', icon: { family: 'mci', name: 'sina-weibo' }, aliases: ['weibo', 'sina weibo'] },
  { id: 'medium', label: 'Medium', icon: { family: 'ion', name: 'logo-medium' }, aliases: ['medium'] },
  { id: 'spotify', label: 'Spotify', icon: { family: 'mci', name: 'spotify' }, aliases: ['spotify'], domains: ['spotify.com'] },
  { id: 'soundcloud', label: 'SoundCloud', icon: { family: 'mci', name: 'soundcloud' }, aliases: ['soundcloud'] },
  { id: 'vimeo', label: 'Vimeo', icon: { family: 'mci', name: 'vimeo' }, aliases: ['vimeo'] },
  { id: 'netflix', label: 'Netflix', icon: { family: 'mci', name: 'netflix' }, aliases: ['netflix'], domains: ['netflix.com'] },
  { id: 'hulu', label: 'Hulu', icon: { family: 'mci', name: 'hulu' }, aliases: ['hulu'] },
  { id: 'deviantart', label: 'DeviantArt', icon: { family: 'mci', name: 'deviantart' }, aliases: ['deviantart'] },
  { id: 'artstation', label: 'ArtStation', icon: { family: 'mci', name: 'artstation' }, aliases: ['artstation'] },
  { id: 'dribbble', label: 'Dribbble', icon: { family: 'ion', name: 'logo-dribbble' }, aliases: ['dribbble'] },
  { id: 'behance', label: 'Behance', icon: { family: 'ion', name: 'logo-behance' }, aliases: ['behance'] },

  // ── Gaming ──────────────────────────────────────────────────────────────
  { id: 'steam', label: 'Steam', icon: { family: 'mci', name: 'steam' }, aliases: ['steam', 'steam community'], domains: ['steampowered.com', 'steamcommunity.com'] },
  { id: 'playstation', label: 'PlayStation', icon: { family: 'mci', name: 'sony-playstation' }, aliases: ['playstation', 'sony playstation', 'psn', 'playstation network'], domains: ['playstation.com'] },
  { id: 'nintendo', label: 'Nintendo', icon: { family: 'mci', name: 'nintendo-switch' }, aliases: ['nintendo', 'nintendo switch', 'nintendo account'], domains: ['nintendo.com'] },
  { id: 'ubisoft', label: 'Ubisoft', icon: { family: 'mci', name: 'ubisoft' }, aliases: ['ubisoft', 'uplay'] },
  { id: 'origin', label: 'EA Origin', icon: { family: 'mci', name: 'origin' }, aliases: ['origin', 'ea origin'] },
  { id: 'gog', label: 'GOG.com', icon: { family: 'mci', name: 'gog' }, aliases: ['gog', 'gog.com'] },
  { id: 'minecraft', label: 'Minecraft', icon: { family: 'mci', name: 'minecraft' }, aliases: ['minecraft', 'mojang'] },
  { id: 'humble', label: 'Humble Bundle', icon: { family: 'mci', name: 'humble-bundle' }, aliases: ['humble bundle', 'humblebundle'] },
  { id: 'epicgames', label: 'Epic Games', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['epic games', 'epicgames', 'epic'], domains: ['epicgames.com'] },
  { id: 'riotgames', label: 'Riot Games', icon: { family: 'mci', name: 'sword-cross' }, aliases: ['riot games', 'riotgames', 'riot'], domains: ['riotgames.com'] },

  // ── Productividad, banca y otros ────────────────────────────────────────
  { id: 'trello', label: 'Trello', icon: { family: 'mci', name: 'trello' }, aliases: ['trello'] },
  { id: 'jira', label: 'Jira', icon: { family: 'mci', name: 'jira' }, aliases: ['jira', 'jira software', 'jira service management'] },
  { id: 'atlassian', label: 'Atlassian', icon: { family: 'mci', name: 'atlassian' }, aliases: ['atlassian'] },
  { id: 'figma', label: 'Figma', icon: { family: 'ion', name: 'logo-figma' }, aliases: ['figma'], domains: ['figma.com'] },
  { id: 'notion', label: 'Notion', icon: { family: 'mci', name: 'note-text-outline' }, aliases: ['notion', 'notion.so'], domains: ['notion.so'] },
  { id: 'evernote', label: 'Evernote', icon: { family: 'mci', name: 'evernote' }, aliases: ['evernote'] },
  { id: 'lastpass', label: 'LastPass', icon: { family: 'mci', name: 'lastpass' }, aliases: ['lastpass'] },
  { id: 'onepassword', label: '1Password', icon: { family: 'mci', name: 'onepassword' }, aliases: ['1password', 'onepassword', '1 password'] },
  { id: 'bitwarden', label: 'Bitwarden', icon: { family: 'mci', name: 'shield-key-outline' }, aliases: ['bitwarden'] },
  { id: 'proton', label: 'Proton', icon: { family: 'mci', name: 'shield-lock-outline' }, aliases: ['proton', 'protonmail', 'proton mail', 'proton vpn', 'proton pass', 'proton drive'], domains: ['proton.me', 'protonmail.com', 'pm.me'] },
  { id: 'dropbox', label: 'Dropbox', icon: { family: 'mci', name: 'dropbox' }, aliases: ['dropbox'], domains: ['dropbox.com'] },
  { id: 'box', label: 'Box', icon: { family: 'mci', name: 'box' }, aliases: ['box', 'box.com'], domains: ['box.com'] },
  { id: 'salesforce', label: 'Salesforce', icon: { family: 'mci', name: 'salesforce' }, aliases: ['salesforce', 'salesforce crm'] },
  { id: 'hubspot', label: 'HubSpot', icon: { family: 'mci', name: 'hubspot' }, aliases: ['hubspot'] },
  { id: 'paypal', label: 'PayPal', icon: { family: 'ion', name: 'logo-paypal' }, aliases: ['paypal'], domains: ['paypal.com'] },
  { id: 'venmo', label: 'Venmo', icon: { family: 'ion', name: 'logo-venmo' }, aliases: ['venmo'], domains: ['venmo.com'] },
  { id: 'square', label: 'Square', icon: { family: 'mci', name: 'square' }, aliases: ['square', 'squareup', 'square up'] },
  { id: 'bitcoin', label: 'Bitcoin', icon: { family: 'mci', name: 'bitcoin' }, aliases: ['bitcoin', 'btc'] },
  { id: 'ethereum', label: 'Ethereum', icon: { family: 'mci', name: 'ethereum' }, aliases: ['ethereum', 'eth'] },
  { id: 'litecoin', label: 'Litecoin', icon: { family: 'mci', name: 'litecoin' }, aliases: ['litecoin', 'ltc'] },
  { id: 'amazon', label: 'Amazon', icon: { family: 'ion', name: 'logo-amazon' }, aliases: ['amazon', 'amazon.com', 'amazon prime', 'prime video', 'amazon music'], domains: ['amazon.com'] },
  { id: 'aws', label: 'AWS', icon: { family: 'mci', name: 'aws' }, aliases: ['aws', 'amazon aws', 'amazon web services'] },
  { id: 'yahoo', label: 'Yahoo', icon: { family: 'mci', name: 'yahoo' }, aliases: ['yahoo', 'yahoo mail', 'ymail'], domains: ['yahoo.com', 'ymail.com'] },
  { id: 'wikipedia', label: 'Wikipedia', icon: { family: 'mci', name: 'wikipedia' }, aliases: ['wikipedia'], domains: ['wikipedia.org'] },
  { id: 'patreon', label: 'Patreon', icon: { family: 'mci', name: 'patreon' }, aliases: ['patreon'] },
  { id: 'goodreads', label: 'Goodreads', icon: { family: 'mci', name: 'goodreads' }, aliases: ['goodreads'] },
  { id: 'plex', label: 'Plex', icon: { family: 'mci', name: 'plex' }, aliases: ['plex', 'plex media server'] },
  { id: 'emby', label: 'Emby', icon: { family: 'mci', name: 'emby' }, aliases: ['emby'] },
  { id: 'kodi', label: 'Kodi', icon: { family: 'mci', name: 'kodi' }, aliases: ['kodi', 'xbmc'] },
  { id: 'pearly-cloud', label: 'Pearly Cloud', icon: { family: 'ion', name: 'cloud-outline' }, aliases: ['pearly cloud', 'pearlycloud', 'pearly cloud studio', 'pearly cloud app', 'pearly'] },

  // ── Ampliación: más servicios con 2FA ──────────────────────────────────
  { id: 'roblox', label: 'Roblox', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['roblox'], domains: ['roblox.com'] },
  { id: 'battlenet', label: 'Battle.net', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['battle.net', 'battlenet', 'blizzard'], domains: ['battle.net', 'blizzard.com'] },
  { id: 'rockstar', label: 'Rockstar Games', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['rockstar', 'rockstar games', 'social club'], domains: ['rockstargames.com'] },
  { id: 'supercell', label: 'Supercell', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['supercell', 'clash of clans', 'clash royale', 'brawl stars'], domains: ['supercell.com'] },
  { id: 'bungie', label: 'Bungie', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['bungie', 'destiny', 'destiny 2'], domains: ['bungie.net'] },
  { id: 'itchio', label: 'itch.io', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['itch.io', 'itchio', 'itch'], domains: ['itch.io'] },
  { id: 'pubg', label: 'PUBG', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['pubg', 'playerunknown'], domains: ['pubg.com'] },
  { id: 'bluesky', label: 'Bluesky', icon: { family: 'mci', name: 'chat' }, aliases: ['bluesky', 'bsky'], domains: ['bsky.app'] },
  { id: 'line', label: 'LINE', icon: { family: 'mci', name: 'chat' }, aliases: ['line'], domains: ['line.me'] },
  { id: 'viber', label: 'Viber', icon: { family: 'mci', name: 'chat' }, aliases: ['viber'], domains: ['viber.com'] },
  { id: 'kakaotalk', label: 'KakaoTalk', icon: { family: 'mci', name: 'chat' }, aliases: ['kakaotalk', 'kakao'], domains: ['kakao.com'] },
  { id: 'matrix', label: 'Matrix', icon: { family: 'mci', name: 'matrix' }, aliases: ['matrix', 'element'], domains: ['matrix.org', 'element.io'] },
  { id: 'zulip', label: 'Zulip', icon: { family: 'mci', name: 'chat' }, aliases: ['zulip'], domains: ['zulip.com'] },
  { id: 'bereal', label: 'BeReal', icon: { family: 'mci', name: 'chat' }, aliases: ['bereal', 'be real'], domains: ['bereal.com'] },
  { id: 'clubhouse', label: 'Clubhouse', icon: { family: 'mci', name: 'chat' }, aliases: ['clubhouse'], domains: ['clubhouse.com'] },
  { id: 'kick', label: 'Kick', icon: { family: 'mci', name: 'television' }, aliases: ['kick'], domains: ['kick.com'] },
  { id: 'rumble', label: 'Rumble', icon: { family: 'mci', name: 'television' }, aliases: ['rumble'], domains: ['rumble.com'] },
  { id: 'crunchyroll', label: 'Crunchyroll', icon: { family: 'mci', name: 'television' }, aliases: ['crunchyroll'], domains: ['crunchyroll.com'] },
  { id: 'hbomax', label: 'HBO Max', icon: { family: 'mci', name: 'television' }, aliases: ['hbo max', 'hbomax', 'hbo'], domains: ['hbomax.com', 'max.com', 'hbo.com'] },
  { id: 'paramountplus', label: 'Paramount+', icon: { family: 'mci', name: 'television' }, aliases: ['paramount+', 'paramount plus', 'paramountplus'], domains: ['paramountplus.com'] },
  { id: 'deezer', label: 'Deezer', icon: { family: 'mci', name: 'music' }, aliases: ['deezer'], domains: ['deezer.com'] },
  { id: 'tidal', label: 'TIDAL', icon: { family: 'mci', name: 'music' }, aliases: ['tidal'], domains: ['tidal.com'] },
  { id: 'audible', label: 'Audible', icon: { family: 'mci', name: 'music' }, aliases: ['audible'], domains: ['audible.com'] },
  { id: 'pocketcasts', label: 'Pocket Casts', icon: { family: 'mci', name: 'music' }, aliases: ['pocket casts', 'pocketcasts'], domains: ['pocketcasts.com'] },
  { id: 'cloudflare', label: 'Cloudflare', icon: { family: 'mci', name: 'web' }, aliases: ['cloudflare'], domains: ['cloudflare.com'] },
  { id: 'supabase', label: 'Supabase', icon: { family: 'mci', name: 'web' }, aliases: ['supabase'], domains: ['supabase.com'] },
  { id: 'anthropic', label: 'Anthropic', icon: { family: 'mci', name: 'web' }, aliases: ['anthropic', 'claude'], domains: ['anthropic.com', 'claude.ai'] },
  { id: 'huggingface', label: 'Hugging Face', icon: { family: 'mci', name: 'web' }, aliases: ['hugging face', 'huggingface'], domains: ['huggingface.co'] },
  { id: 'codeberg', label: 'Codeberg', icon: { family: 'mci', name: 'web' }, aliases: ['codeberg'], domains: ['codeberg.org'] },
  { id: 'gitea', label: 'Gitea', icon: { family: 'mci', name: 'web' }, aliases: ['gitea'], domains: ['gitea.com'] },
  { id: 'keybase', label: 'Keybase', icon: { family: 'mci', name: 'web' }, aliases: ['keybase'], domains: ['keybase.io'] },
  { id: 'namecheap', label: 'Namecheap', icon: { family: 'mci', name: 'web' }, aliases: ['namecheap'], domains: ['namecheap.com'] },
  { id: 'binance', label: 'Binance', icon: { family: 'mci', name: 'bank' }, aliases: ['binance'], domains: ['binance.com'] },
  { id: 'metamask', label: 'MetaMask', icon: { family: 'mci', name: 'wallet' }, aliases: ['metamask', 'meta mask'], domains: ['metamask.io'] },
  { id: 'revolut', label: 'Revolut', icon: { family: 'mci', name: 'bank' }, aliases: ['revolut'], domains: ['revolut.com'] },
  { id: 'wise', label: 'Wise', icon: { family: 'mci', name: 'bank' }, aliases: ['wise', 'transferwise'], domains: ['wise.com'] },
  { id: 'mercadopago', label: 'Mercado Pago', icon: { family: 'mci', name: 'bank' }, aliases: ['mercado pago', 'mercadopago'], domains: ['mercadopago.com'] },
  { id: 'nubank', label: 'Nubank', icon: { family: 'mci', name: 'bank' }, aliases: ['nubank', 'nu bank'], domains: ['nubank.com.br'] },
  { id: 'stripe', label: 'Stripe', icon: { family: 'mci', name: 'bank' }, aliases: ['stripe'], domains: ['stripe.com'] },
  { id: 'shopify', label: 'Shopify', icon: { family: 'mci', name: 'shopping' }, aliases: ['shopify'], domains: ['shopify.com'] },
  { id: 'uber', label: 'Uber', icon: { family: 'mci', name: 'shopping' }, aliases: ['uber'], domains: ['uber.com'] },
  { id: 'airbnb', label: 'Airbnb', icon: { family: 'mci', name: 'shopping' }, aliases: ['airbnb'], domains: ['airbnb.com'] },
  { id: 'aliexpress', label: 'AliExpress', icon: { family: 'mci', name: 'shopping' }, aliases: ['aliexpress', 'ali express'], domains: ['aliexpress.com'] },
  { id: 'booking', label: 'Booking.com', icon: { family: 'mci', name: 'shopping' }, aliases: ['booking', 'booking.com'], domains: ['booking.com'] },
  { id: 'duolingo', label: 'Duolingo', icon: { family: 'mci', name: 'shopping' }, aliases: ['duolingo'], domains: ['duolingo.com'] },
  { id: 'tinder', label: 'Tinder', icon: { family: 'mci', name: 'shopping' }, aliases: ['tinder'], domains: ['tinder.com'] },
  { id: 'samsung', label: 'Samsung', icon: { family: 'mci', name: 'cellphone' }, aliases: ['samsung'], domains: ['samsung.com'] },
  { id: 'xiaomi', label: 'Xiaomi', icon: { family: 'mci', name: 'cellphone' }, aliases: ['xiaomi', 'mi account'], domains: ['xiaomi.com', 'account.xiaomi.com'] },
  { id: 'zoom', label: 'Zoom', icon: { family: 'mci', name: 'video' }, aliases: ['zoom'], domains: ['zoom.us'] },
  { id: 'onlyfans', label: 'OnlyFans', icon: { family: 'mci', name: 'shopping' }, aliases: ['onlyfans'], domains: ['onlyfans.com'] },
  { id: 'digitalocean', label: 'DigitalOcean', icon: { family: 'mci', name: 'digital-ocean' }, aliases: ['digitalocean', 'digital ocean'], domains: ['digitalocean.com'] },
  { id: 'mongodb', label: 'MongoDB', icon: { family: 'mci', name: 'web' }, aliases: ['mongodb', 'mongo'], domains: ['mongodb.com'] },
  { id: 'coinbase', label: 'Coinbase', icon: { family: 'mci', name: 'bank' }, aliases: ['coinbase'], domains: ['coinbase.com'] },
  { id: 'cashapp', label: 'Cash App', icon: { family: 'mci', name: 'bank' }, aliases: ['cash app', 'cashapp'], domains: ['cash.app'] },
  { id: 'qq', label: 'QQ', icon: { family: 'mci', name: 'chat' }, aliases: ['qq', 'tencent qq'], domains: ['qq.com'] },
  { id: 'rocketchat', label: 'Rocket.Chat', icon: { family: 'mci', name: 'chat' }, aliases: ['rocket.chat', 'rocketchat'], domains: ['rocket.chat'] },
  { id: 'pokemon', label: 'Pokémon', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['pokemon', 'pokémon', 'pokemon go', 'niantic'], domains: ['pokemon.com', 'nianticlabs.com'] },
  { id: 'garena', label: 'Garena', icon: { family: 'mci', name: 'gamepad-variant' }, aliases: ['garena', 'free fire'], domains: ['garena.com'] },
  { id: 'trovo', label: 'Trovo', icon: { family: 'mci', name: 'television' }, aliases: ['trovo'], domains: ['trovo.live'] },
  { id: 'truthsocial', label: 'Truth Social', icon: { family: 'mci', name: 'chat' }, aliases: ['truth social', 'truthsocial'], domains: ['truthsocial.com'] },
  { id: 'disneyplus', label: 'Disney+', icon: { family: 'mci', name: 'television' }, aliases: ['disney+', 'disney plus', 'disneyplus', 'disney'], domains: ['disneyplus.com', 'disney.com'] },
  { id: 'primevideo', label: 'Prime Video', icon: { family: 'mci', name: 'television' }, aliases: ['prime video', 'primevideo', 'amazon prime video'], domains: ['primevideo.com'] },
  { id: 'openai', label: 'OpenAI', icon: { family: 'mci', name: 'web' }, aliases: ['openai', 'chatgpt', 'chat gpt'], domains: ['openai.com', 'chatgpt.com'] },
  { id: 'fastmail', label: 'Fastmail', icon: { family: 'mci', name: 'web' }, aliases: ['fastmail'], domains: ['fastmail.com'] },
  { id: 'kraken', label: 'Kraken', icon: { family: 'mci', name: 'bank' }, aliases: ['kraken'], domains: ['kraken.com'] },
  { id: 'temu', label: 'Temu', icon: { family: 'mci', name: 'shopping' }, aliases: ['temu'], domains: ['temu.com'] },
  { id: 'shein', label: 'SHEIN', icon: { family: 'mci', name: 'shopping' }, aliases: ['shein'], domains: ['shein.com'] },
];

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const compactOf = (s: string) => strip(s).replace(/[^a-z0-9]/g, '');
const phraseOf = (s: string) => strip(s).replace(/[^a-z0-9]+/g, ' ').trim();

const PREPARED = PLATFORMS.map(platform => ({
  platform,
  aliases: platform.aliases.map(a => ({ compact: compactOf(a), phrase: phraseOf(a) })).filter(a => !!a.compact),
}));

function matchText(raw: string): PlatformDef | null {
  const text = strip(raw);
  if (!text) return null;
  const c = text.replace(/[^a-z0-9]/g, '');
  const phrase = ` ${phraseOf(raw)} `;
  let best: { p: PlatformDef; score: number } | null = null;
  for (const entry of PREPARED) {
    for (const a of entry.aliases) {
      let score = 0;
      if (c && c === a.compact) {
        score = 10000 + a.compact.length;
      } else if (a.compact.length === 1) {
        // Alias de una sola letra («X»): solo cuenta si es la palabra exacta.
        if (phrase === ` ${a.phrase} `) score = 10000 + a.compact.length;
      } else if (a.phrase && phrase.includes(` ${a.phrase} `)) {
        score = 1000 + a.compact.length;
      } else if (a.compact.length >= 4 && c.startsWith(a.compact)) {
        score = 200 + a.compact.length;
      } else if (a.compact.length >= 4 && c.endsWith(a.compact)) {
        score = 100 + a.compact.length;
      }
      if (score > 0 && (!best || score > best.score)) best = { p: entry.platform, score };
    }
  }
  return best?.p ?? null;
}

function matchDomain(raw: string): PlatformDef | null {
  const text = strip(raw);
  if (!text.includes('.')) return null;
  const at = text.lastIndexOf('@');
  const host = (at >= 0 ? text.slice(at + 1) : text).split(/[/\s]/)[0];
  for (const p of PLATFORMS) {
    for (const d of p.domains ?? []) {
      if (host === d || host.endsWith(`.${d}`)) return p;
    }
  }
  return null;
}

/**
 * Devuelve el icono de la plataforma detectada en el emisor; si el emisor
 * falta, intenta detectarla en la cuenta (por ejemplo un correo o dominio).
 */
export function platformIcon(issuer?: string | null, account?: string | null): PlatformMatch | null {
  let found: PlatformDef | null = null;
  const iss = (issuer || '').trim();
  if (iss) {
    found = matchText(iss) || matchDomain(iss);
  } else {
    const acc = (account || '').trim();
    if (acc) found = matchText(acc) || matchDomain(acc);
  }
  if (!found) return null;
  return {
    ...found.icon,
    id: found.id,
    color: BRAND_COLORS[found.id] || FALLBACK_COLOR,
  };
}
