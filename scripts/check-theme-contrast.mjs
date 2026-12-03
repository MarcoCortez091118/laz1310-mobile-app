import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const jsx = require('react/jsx-runtime');
function load(path, modules = {}, extra = '') {
  const source = ts.transpileModule(readFileSync(path, 'utf8') + extra, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const exports = {};
  runInNewContext(source, {
    exports,
    require(name) {
      if (name === 'react/jsx-runtime') return jsx;
      if (name in modules) return modules[name];
      if (/\.png$/.test(name)) return name;
      throw Error('Unexpected module: ' + name);
    },
  });
  return exports;
}
const tokens = load('src/theme/tokens.ts');
const { themeColors, backgroundImageOpacity } = tokens;
const native = {
  View: 'View', Text: 'Text', Pressable: 'Pressable', Image: 'Image', ImageBackground: 'ImageBackground',
  StyleSheet: { create: styles => styles, absoluteFill: {} },
  useWindowDimensions: () => ({ width: 390 }),
};
const react = {
  useMemo: fn => fn(), useState: init => [init, () => {}],
  useEffect: () => {}, createContext: value => ({ value, Provider: 'Provider' }),
  useContext: context => context.value,
};
const rgb = hex => hex.match(/[a-f0-9]{2}/gi).map(x => parseInt(x, 16));
function luminance(c) {
  return c.map(x => x / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) {
  const l = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l[0] + 0.05) / (l[1] + 0.05);
}
function flat(style) {
  return Object.assign({}, ...(Array.isArray(style) ? style.map(flat) : [style ?? {}]));
}
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object' || !tree.props) return [];
  return [tree, ...nodes(tree.props.children)];
}

test('palette and worst-case artwork blending preserve readable body, muted and action text in either mode', () => {
  for (const preference of ['dark', 'light']) {
    const c = themeColors[preference];
    for (const surface of [c.black, c.surface, c.surfaceElevated, c.burgundy]) {
      for (const foreground of [c.white, c.muted, c.accentText]) {
        assert.ok(contrast(rgb(surface), rgb(foreground)) >= 4.5, preference + ': ' + foreground + ' on ' + surface);
      }
    }
    assert.ok(contrast(rgb(c.red), rgb(c.onAccent)) >= 4.5);
    const a = backgroundImageOpacity[preference];
    for (const image of [0, 255]) {
      const composite = rgb(c.black).map(x => x * (1 - a) + image * a);
      for (const foreground of [c.white, c.muted, c.accentText]) {
        assert.ok(contrast(composite, rgb(foreground)) >= 4.5, preference + ': image endpoint ' + image);
      }
    }
  }
});

test('program feed actions render readable foregrounds on their actual backgrounds across all states', () => {
  for (const preference of ['dark', 'light']) {
    const colors = themeColors[preference];
    const { ProgramFeedCard } = load('src/components/ProgramFeedCard.tsx', {
      'react-native': native, '@expo/vector-icons/Ionicons': 'Icon',
      '../theme/ThemeProvider': { useAppTheme: () => ({ colors, preference }) },
      '../theme/tokens': tokens,
    });
    for (const state of ['live', 'upcoming', 'off_air']) {
      for (const reminderActive of [true, false]) {
        const tree = ProgramFeedCard({
          program: { name: 'Test program', imageUrl: null }, language: 'en',
          state, schedule: 'Mon 9 AM', reminderActive, onOpen: () => {}, onPrimaryAction: () => {},
        });
        const actions = nodes(tree).filter(n => n.type === 'Pressable').slice(-2);
        assert.equal(actions.length, 2);
        for (const action of actions) {
          const bg = flat(action.props.style({ pressed: false })).backgroundColor;
          const text = nodes(action).find(n => n.type === 'Text');
          const fg = flat(text.props.style).color;
          assert.ok(contrast(rgb(fg), rgb(bg)) >= 4.5, preference + ': ' + text.props.children);
        }
        assert.equal(flat(nodes(actions[1]).find(n => n.type === 'Text').props.style).color, colors.white);
        assert.equal(flat(nodes(actions[0]).find(n => n.type === 'Text').props.style).color,
          state === 'live' || reminderActive ? colors.onAccent : colors.white);
      }
    }
  }
});

test('each native stack route receives the matching opaque canvas and its own background; weather retains its scene', () => {
  for (const preference of ['dark', 'light']) {
    const colors = themeColors[preference];
    const Stack = Object.assign(() => null, { Screen: 'Screen' });
    const nativeAppearance = [];
    let platform = 'ios';
    const { AppNavigator } = load('app/_layout.tsx', {
      react: { ...react, useEffect: fn => fn() },
      'react-native': {
        ...native,
        Platform: { get OS() { return platform; } },
        Appearance: { setColorScheme: value => nativeAppearance.push(value) },
      },
      'expo-router': {
        DarkTheme: { dark: true, fonts: {} }, DefaultTheme: { dark: false, fonts: {} },
        SplashScreen: { preventAutoHideAsync: () => {}, hideAsync: () => {} }, Stack, ThemeProvider: 'NavigationThemeProvider',
        usePathname: () => '/home',
      },
      'expo-status-bar': { StatusBar: 'StatusBar' },
      'expo-font': {}, '@expo-google-fonts/barlow-condensed': {}, '@expo-google-fonts/outfit': {},
      'react-native-safe-area-context': {},
      '../src/components/AppBackground': { AppBackground: 'AppBackground', AppBackgroundProvider: 'AppBackgroundProvider' },
      '../src/components/MiniPlayer': { MiniPlayer: 'MiniPlayer' },
      '../src/features/auth/AuthProvider': {}, '../src/features/content/ContentVersionProvider': {},
      '../src/features/notifications/PushNotificationsProvider': {}, '../src/features/programs/ProgramRemindersProvider': {},
      '../src/features/radio/RadioProvider': {}, '../src/features/radio/useRadio': { useRadio: () => ({ hasStarted: false }) },
      '../src/features/weather/WeatherUnitProvider': {}, '../src/i18n/LanguageProvider': {},
      '../src/theme/ThemeProvider': { useAppTheme: () => ({ colors, preference, hydrated: true }) },
    }, '\nexport { AppNavigator };');
    const tree = AppNavigator();
    assert.deepEqual(nativeAppearance, [preference]);
    platform = 'android';
    AppNavigator();
    assert.deepEqual(nativeAppearance, [preference], 'Android system appearance stays unchanged');
    assert.equal(tree.type, 'NavigationThemeProvider');
    assert.equal(tree.props.value.dark, preference === 'dark');
    assert.equal(tree.props.value.colors.background, colors.black);
    const stack = nodes(tree).find(n => n.type === Stack);
    const screen = { route: { name: 'home' }, children: 'content' };
    assert.equal(stack.props.screenOptions(screen).contentStyle.backgroundColor, colors.black);
    assert.equal(stack.props.screenOptions(screen).statusBarStyle, preference === 'dark' ? 'light' : 'dark');
    assert.equal(stack.props.screenLayout(screen).type, 'AppBackground');
    assert.equal(stack.props.screenLayout(screen).props.enabled, true);
    assert.equal(stack.props.screenLayout({ route: { name: 'weather/[city]' } }).props.enabled, false);
    assert.equal(stack.props.screenOptions({ route: { name: 'weather/[city]' } }).statusBarStyle, 'light');
  }
});

test('background renderer applies the selected opaque base and bounds actual image opacity', () => {
  for (const preference of ['dark', 'light']) {
    const colors = themeColors[preference];
    const { AppBackground } = load('src/components/AppBackground.tsx', {
      react, 'react-native': native, '../features/content/api': {}, '../features/content/ContentVersionProvider': {},
      '../theme/ThemeProvider': { useAppTheme: () => ({ colors, preference }) },
      '../theme/tokens': tokens,
    });
    const tree = AppBackground({ children: 'content' });
    assert.equal(tree.type, 'ImageBackground');
    assert.equal(flat(tree.props.style).backgroundColor, colors.black);
    assert.equal(tree.props.imageStyle.opacity, backgroundImageOpacity[preference]);
    const disabled = AppBackground({ children: 'content', enabled: false });
    assert.equal(disabled.type, 'View');
    assert.equal(flat(disabled.props.style).backgroundColor, colors.black);
  }
});

test('program detail pairs secondary action with theme foreground; appearance still writes the shared preference', () => {
  const detail = readFileSync('app/programs/[id].tsx', 'utf8');
  const appearance = readFileSync('app/profile/settings/appearance.tsx', 'utf8');
  assert.match(detail, /styles\.buttonText, \{ color: colors\.onAccent \}/);
  assert.match(detail, /styles\.buttonText, \{ color: colors\.white \}/);
  assert.match(appearance, /onPress=\{\(\) => setPreference\(option\.value\)\}/);
});

// Exercise asynchronous hydration and storage failure without native dependencies.
test('persisted appearance hydrates; a user selection wins over a late storage read; failures are handled', async () => {
  async function run({ saved, lateSelection, rejectRead = false, rejectWrite = false }) {
    const states = [];
    const effects = [];
    let resolveRead, reject;
    const read = new Promise((resolve, r) => { resolveRead = resolve; reject = r; });
    const writes = [];
    const mockReact = {
      ...react, useCallback: fn => fn, useRef: value => ({ current: value }),
      useState: init => {
        const i = states.length; states.push(init);
        return [init, value => { states[i] = value; }];
      },
      useEffect: fn => { effects.push(fn); },
    };
    const { ThemeProvider } = load('src/theme/ThemeProvider.tsx', {
      react: mockReact, './tokens': tokens,
      '@react-native-async-storage/async-storage': {
        getItem: () => read,
        setItem: async (key, value) => {
          writes.push([key, value]); if (rejectWrite) throw Error('unavailable');
        },
      },
    });
    const tree = ThemeProvider({ children: 'content' });
    effects[0]();
    if (lateSelection) tree.props.value.setPreference(lateSelection);
    if (rejectRead) reject(Error('unavailable')); else resolveRead(saved);
    await new Promise(resolve => setImmediate(resolve));
    return { states, writes };
  }
  assert.deepEqual((await run({ saved: 'light' })).states, ['light', true]);
  const late = await run({ saved: 'light', lateSelection: 'dark' });
  assert.deepEqual(late.states, ['dark', true]);
  assert.deepEqual(late.writes, [['@laz1310/theme-preference', 'dark']]);
  assert.deepEqual((await run({ rejectRead: true })).states, ['dark', true]);
  assert.deepEqual((await run({ saved: 'dark', lateSelection: 'light', rejectWrite: true })).states, ['light', true]);
});
