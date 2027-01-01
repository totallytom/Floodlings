import React, { useEffect, useMemo, useRef } from 'react';
import { Modal, View, Text, Image, Animated, StyleSheet, Linking, ScrollView, Platform } from 'react-native';
import { TouchableOpacity } from './Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CROSS_PROMO_GAMES, SOCIAL_LINKS, storeUrlFor } from '../crossPromo';
import { useReduceMotion, useAppReduceMotion, useSystemReduceMotion, setAppReduceMotion } from '../hooks/useReduceMotion';
import { usePopIn } from '../hooks/usePopIn';
import { useTheme, useThemeMode } from '../hooks/useTheme';
import { Awning, COZY_THEME } from './Cozy';
import { t, SUPPORTED_LANGUAGES, deviceLanguage } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import { VOLUME_STEPS } from '../hooks/useSettings';

const KNOB_TRAVEL = 22;

// Big tappable tile standing in for a plain Switch row. Its fill, icon and
// caption all change with the setting, so the state reads at a glance. Fixed
// saturated fills with white text (each clears WCAG AA), same as the Stats
// tiles, so they look the same in both themes.
function ToggleTile({ styles, label, value, onToggle, on, off, index, visible, reduceMotion, hint, wide, disabled }) {
  const pop = usePopIn(visible, 120 + index * 90, reduceMotion);
  const knob = useRef(new Animated.Value(value ? 1 : 0)).current;
  const bounce = useRef(new Animated.Value(1)).current;
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (reduceMotion) {
      knob.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(knob, { toValue: value ? 1 : 0, friction: 6, tension: 140, useNativeDriver: true }).start();
    bounce.setValue(0.6);
    Animated.spring(bounce, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true }).start();
  }, [value]);

  const look = value ? on : off;

  const handlePress = () => {
    if (disabled) return;
    Haptics.selectionAsync();
    onToggle();
  };

  return (
    <Animated.View style={[styles.toggleTileWrap, wide && styles.toggleTileWide, pop]}>
      <TouchableOpacity
        style={[styles.toggleTile, { backgroundColor: look.color, borderBottomColor: look.lip }]}
        onPress={handlePress}
        activeOpacity={disabled ? 1 : 0.85}
        accessibilityRole="switch"
        accessibilityState={{ checked: value, disabled: !!disabled }}
        accessibilityLabel={label}
        accessibilityHint={hint}
      >
        <View style={styles.tileShine} pointerEvents="none" />
        <Animated.Text style={[styles.toggleIcon, { transform: [{ scale: bounce }] }]} allowFontScaling={false}>
          {look.icon}
        </Animated.Text>
        <Text style={styles.toggleLabel} maxFontSizeMultiplier={1.3}>{label}</Text>
        {hint ? <Text style={styles.toggleHint} maxFontSizeMultiplier={1.3}>{hint}</Text> : null}
        <View style={styles.toggleFooter}>
          <Text style={styles.toggleState} maxFontSizeMultiplier={1.3}>{look.caption}</Text>
          <View style={[styles.switchTrack, value && styles.switchTrackOn]}>
            <Animated.View
              style={[
                styles.switchKnob,
                { transform: [{ translateX: knob.interpolate({ inputRange: [0, 1], outputRange: [0, KNOB_TRAVEL] }) }] },
              ]}
            />
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// The level for music or effects: one step quieter or louder at a time.
function VolumeRow({ styles, name, level, on, onChange }) {
  const step = (by, label, sign) => {
    const stuck = !on || level + by < 1 || level + by > VOLUME_STEPS;
    return (
      <TouchableOpacity
        style={[styles.volumeStep, stuck && styles.volumeOff]}
        onPress={() => { Haptics.selectionAsync(); onChange(level + by); }}
        disabled={stuck}
        accessibilityRole="button"
        accessibilityState={{ disabled: stuck }}
        accessibilityLabel={label}
      >
        <Text style={styles.volumeSign} allowFontScaling={false}>{sign}</Text>
      </TouchableOpacity>
    );
  };
  return (
    <View style={styles.volumeRow}>
      <Text style={styles.volumeName} maxFontSizeMultiplier={1.3}>{t('settings.volume', { name })}</Text>
      <View style={styles.volumeControls}>
        {step(-1, t('settings.quieter', { name }), '−')}
        <View style={[styles.volumeBars, !on && styles.volumeOff]} accessible accessibilityLabel={`${t('settings.volume', { name })}: ${level}/${VOLUME_STEPS}`}>
          {Array.from({ length: VOLUME_STEPS }, (_, i) => (
            <View key={i} style={[styles.volumeBar, { height: 10 + i * 5 }, i < level && styles.volumeBarOn]} />
          ))}
        </View>
        {step(1, t('settings.louder', { name }), '+')}
      </View>
    </View>
  );
}

function LinkRow({ styles, label, url, icon, color }) {
  return (
    <TouchableOpacity
      style={styles.linkRow}
      onPress={() => Linking.openURL(url)}
      activeOpacity={0.6}
      accessibilityRole="link"
      accessibilityLabel={label}
    >
      <View style={[styles.linkBadge, { backgroundColor: color }]}>
        <Text style={styles.linkBadgeIcon} allowFontScaling={false}>{icon}</Text>
      </View>
      <Text style={styles.linkLabel} maxFontSizeMultiplier={1.3}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

function CrossPromoCard({ styles, game, index, visible, reduceMotion }) {
  const pop = usePopIn(visible, 450 + index * 80, reduceMotion);
  const url = storeUrlFor(game);
  if (!url) return null;

  return (
    <Animated.View style={[styles.promoWrap, pop]}>
      <TouchableOpacity
        style={styles.promoCard}
        onPress={() => Linking.openURL(url)}
        activeOpacity={0.75}
        accessibilityRole="link"
        accessibilityLabel={t('settings.promoA11y', { name: game.name })}
      >
        <View style={styles.promoIconFrame}>
          <Image source={game.icon} style={styles.promoIcon} />
        </View>
        <Text style={styles.promoName} numberOfLines={1}>{game.name}</Text>
        <View style={styles.promoCta}>
          <Text style={styles.promoCtaText} maxFontSizeMultiplier={1.2}>{t('settings.play')}</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

function CrossPromoSection({ styles, visible, reduceMotion }) {
  const games = CROSS_PROMO_GAMES.filter(storeUrlFor);
  if (games.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionLabel}>{t('settings.moreGames')}</Text>
      <View style={styles.promoGrid}>
        {games.map((g, i) => (
          <CrossPromoCard key={g.id} styles={styles} game={g} index={i} visible={visible} reduceMotion={reduceMotion} />
        ))}
      </View>
    </View>
  );
}

// One chip per language plus "Automatic" (follow the device). Names render in
// the system font, not DISPLAY_FONT: the display font only covers the active
// language's script, and every name here must be readable whatever that is.
function LanguagePicker({ styles, choice, onChange, visible, reduceMotion }) {
  const pop = usePopIn(visible, 260, reduceMotion);
  const deviceName = SUPPORTED_LANGUAGES.find(l => l.code === deviceLanguage())?.name ?? 'English';
  const options = [
    { code: null, name: t('settings.languageAuto'), sub: deviceName, a11y: t('settings.languageAutoA11y', { name: deviceName }) },
    ...SUPPORTED_LANGUAGES.map(l => ({ code: l.code, name: l.name, a11y: l.name })),
  ];

  return (
    <Animated.View style={[styles.languageGrid, pop]} accessibilityRole="radiogroup">
      {options.map(option => {
        const selected = option.code === choice;
        return (
          <TouchableOpacity
            key={option.code ?? 'auto'}
            style={[styles.languageChip, selected && styles.languageChipSelected]}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              onChange(option.code);
            }}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.a11y}
            accessibilityHint={t('settings.languageHint')}
          >
            <Text style={[styles.languageName, selected && styles.languageNameSelected]} maxFontSizeMultiplier={1.3}>
              {selected ? '✓ ' : ''}{option.name}
            </Text>
            {option.sub && (
              <Text style={[styles.languageSub, selected && styles.languageNameSelected]} maxFontSizeMultiplier={1.3}>
                {option.sub}
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </Animated.View>
  );
}

// Instagram / TikTok badges for the studio's shared accounts.
function SocialLinks({ styles, visible, reduceMotion }) {
  const pop = usePopIn(visible, 300, reduceMotion);
  return (
    <Animated.View style={[styles.socialRow, pop]}>
      {SOCIAL_LINKS.map(link => (
        <TouchableOpacity
          key={link.id}
          style={styles.socialChip}
          onPress={() => Linking.openURL(link.url)}
          activeOpacity={0.75}
          accessibilityRole="link"
          accessibilityLabel={t('settings.followA11y', { name: link.name })}
        >
          <Image source={link.icon} style={styles.socialIcon} />
          <Text style={styles.socialName} numberOfLines={1} maxFontSizeMultiplier={1.3}>{link.name}</Text>
        </TouchableOpacity>
      ))}
    </Animated.View>
  );
}

// The same picker on its own, for the home screen's globe button.
export function LanguageModal({ visible, onClose, choice, onChange }) {
  const styles = useMemo(() => createStyles(COZY_THEME), []);
  const reduceMotion = useReduceMotion();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(40, 28, 22, 0.6)' }}>
        <View style={{ backgroundColor: '#FFF8EC', borderRadius: 24, borderWidth: 4, borderColor: '#6B3E26', padding: 16, gap: 14 }}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>🌐 {t('settings.language')}</Text>
          <LanguagePicker styles={styles} choice={choice} onChange={onChange} visible reduceMotion={reduceMotion} />
          <TouchableOpacity onPress={onClose} accessibilityRole="button" style={{ alignSelf: 'center', padding: 6 }}>
            <Text style={styles.sectionLabel}>{t('modes.close')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export default function SettingsModal({ visible, onClose, audio, changeAudio, languageChoice, onChangeLanguage, reminders }) {
  const { mode, toggleTheme } = useThemeMode();
  const styles = useMemo(() => createStyles(COZY_THEME), []);
  // Padded from the provider's insets rather than a SafeAreaView: inside a
  // sliding Modal, SafeAreaView measures mid-animation, reads 0 and the header
  // ends up under the notch / Dynamic Island.
  // On iOS this is a pageSheet, which already starts below the status bar, so
  // only Android (full-screen modal) needs the top inset.
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const appReduceMotion = useAppReduceMotion();
  const systemReduceMotion = useSystemReduceMotion();
  const legalPop = usePopIn(visible, 320, reduceMotion);

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.safe, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <Awning />
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>⚙️ {t('settings.title')}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('settings.close')}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.toggleGrid}>
            <ToggleTile
              styles={styles}
              label={t('settings.music')}
              value={audio.musicOn}
              onToggle={() => changeAudio('musicOn', !audio.musicOn)}
              on={{ icon: '🎵', caption: t('settings.on'), color: '#1F6F69', lip: '#134844' }}
              off={{ icon: '🔇', caption: t('settings.off'), color: '#7A665A', lip: '#54453C' }}
              index={0}
              visible={visible}
              reduceMotion={reduceMotion}
            />
            <ToggleTile
              styles={styles}
              label={t('settings.effects')}
              value={audio.sfxOn}
              onToggle={() => changeAudio('sfxOn', !audio.sfxOn)}
              on={{ icon: '🔊', caption: t('settings.on'), color: '#2F5D8A', lip: '#1E3D5C' }}
              off={{ icon: '🔇', caption: t('settings.off'), color: '#7A665A', lip: '#54453C' }}
              index={1}
              visible={visible}
              reduceMotion={reduceMotion}
            />
            <VolumeRow
              styles={styles}
              name={t('settings.music')}
              level={audio.musicLevel}
              on={audio.musicOn}
              onChange={level => changeAudio('musicLevel', level)}
            />
            <VolumeRow
              styles={styles}
              name={t('settings.effects')}
              level={audio.sfxLevel}
              on={audio.sfxOn}
              onChange={level => changeAudio('sfxLevel', level)}
            />
            <ToggleTile
              styles={styles}
              label={t('settings.darkMode')}
              value={mode === 'dark'}
              onToggle={toggleTheme}
              on={{ icon: '🌙', caption: t('settings.on'), color: '#3E4A73', lip: '#272F4C' }}
              off={{ icon: '☀️', caption: t('settings.off'), color: '#8A5A1F', lip: '#5C3B12' }}
              index={2}
              wide
              visible={visible}
              reduceMotion={reduceMotion}
            />
            {reminders?.supported && (
              <ToggleTile
                styles={styles}
                label={t('settings.reminders')}
                hint={reminders.blocked ? t('settings.remindersBlocked') : t('settings.remindersHint')}
                value={reminders.enabled}
                onToggle={() => (reminders.enabled ? reminders.disable() : reminders.enable())}
                on={{ icon: '🔔', caption: t('settings.on'), color: '#A8392A', lip: '#75261C' }}
                off={{ icon: '🔕', caption: t('settings.off'), color: '#7A665A', lip: '#54453C' }}
                index={2}
                wide
                visible={visible}
                reduceMotion={reduceMotion}
              />
            )}
            {/* If the device's own Reduce Motion is on, motion is already off
                and this can't turn it back on - shown locked ON, saying why. */}
            <ToggleTile
              styles={styles}
              label={t('settings.reduceMotion')}
              hint={systemReduceMotion ? t('settings.reduceMotionSystem') : t('settings.reduceMotionHint')}
              value={appReduceMotion || systemReduceMotion}
              onToggle={() => setAppReduceMotion(!appReduceMotion)}
              disabled={systemReduceMotion}
              on={{ icon: '🧘', caption: t('settings.on'), color: '#4F6B2A', lip: '#33461A' }}
              off={{ icon: '🐾', caption: t('settings.off'), color: '#7A665A', lip: '#54453C' }}
              index={2}
              wide
              visible={visible}
              reduceMotion={reduceMotion}
            />
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>🌐 {t('settings.language')}</Text>
            <LanguagePicker
              styles={styles}
              choice={languageChoice}
              onChange={onChangeLanguage}
              visible={visible}
              reduceMotion={reduceMotion}
            />
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>{t('settings.followUs')}</Text>
            <SocialLinks styles={styles} visible={visible} reduceMotion={reduceMotion} />
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionLabel}>{t('settings.legal')}</Text>
            <Animated.View style={[styles.card, legalPop]}>
              <LinkRow styles={styles} label={t('settings.privacy')} icon="🔒" color="#1F6F69" url='https://www.theamuletstudios.com/privacy-policy' />
              <View style={styles.divider} />
              <LinkRow styles={styles} label={t('settings.terms')} icon="📜" color="#A8392A" url='https://www.theamuletstudios.com/terms-of-service' />
            </Animated.View>
          </View>

          <CrossPromoSection styles={styles} visible={visible} reduceMotion={reduceMotion} />

          <Text style={styles.copyright}>{t('settings.copyright', { year: new Date().getFullYear() })}</Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.cardAlt,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontFamily: DISPLAY_FONT,
    fontSize: 30,
    lineHeight: lineHeightFor(30),
    color: theme.textPrimary,
    letterSpacing: 6,
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    padding: 4,
  },
  closeText: {
    fontSize: 28,
    color: theme.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  section: {
    marginTop: 26,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: theme.textSecondary,
    letterSpacing: 3,
    marginLeft: 4,
  },

  toggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    justifyContent: 'space-between',
    marginTop: 8,
  },
  toggleTileWrap: {
    width: '48.5%',
  },
  toggleTileWide: {
    width: '100%',
  },
  toggleTile: {
    borderRadius: 22,
    padding: 16,
    gap: 4,
    overflow: 'hidden',
    borderBottomWidth: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  tileShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  toggleIcon: {
    fontSize: 44,
    marginBottom: 6,
  },
  toggleLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  toggleHint: {
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    lineHeight: lineHeightFor(14),
    color: 'rgba(255, 255, 255, 0.85)',
  },
  toggleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  toggleState: {
    fontFamily: DISPLAY_FONT,
    fontSize: 16,
    lineHeight: lineHeightFor(16),
    color: 'rgba(255, 255, 255, 0.9)',
    letterSpacing: 2,
  },
  switchTrack: {
    width: 52,
    height: 30,
    borderRadius: 15,
    padding: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  switchTrackOn: {
    backgroundColor: '#30D158',
  },
  switchKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },

  volumeRow: {
    width: '100%',
    padding: 12,
    gap: 8,
    borderRadius: 18,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  volumeName: {
    fontFamily: DISPLAY_FONT,
    fontSize: 16,
    lineHeight: lineHeightFor(16),
    color: theme.textOnCard,
    letterSpacing: 2,
  },
  volumeControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  volumeStep: { width: 48, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F6F69' },
  volumeSign: { fontSize: 26, fontWeight: '700', color: '#FFFFFF' },
  volumeBars: { flex: 1, height: 30, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  volumeBar: { flex: 1, borderRadius: 4, backgroundColor: theme.border },
  volumeBarOn: { backgroundColor: '#30D158' },
  volumeOff: { opacity: 0.4 },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
    borderBottomWidth: 4,
  },
  socialIcon: {
    width: 40,
    height: 40,
  },
  socialName: {
    flexShrink: 1,
    fontFamily: DISPLAY_FONT,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    color: theme.textOnCard,
  },
  languageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  languageChip: {
    flexBasis: '31%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
    borderBottomWidth: 3,
  },
  languageChipSelected: {
    backgroundColor: '#A8392A',
    borderColor: '#6B3E26',
    borderBottomColor: '#75261C',
  },
  languageName: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.textOnCard,
  },
  languageNameSelected: {
    color: '#FFFFFF',
  },
  languageSub: {
    fontSize: 11,
    color: theme.textOnCard,
    opacity: 0.8,
    marginTop: 1,
  },
  card: {
    backgroundColor: theme.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  linkBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBadgeIcon: {
    fontSize: 18,
  },
  linkLabel: {
    flex: 1,
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: theme.textOnCard,
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginLeft: 66,
  },
  chevron: {
    fontSize: 26,
    color: theme.textOnCard,
    opacity: 0.6,
  },

  promoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  promoWrap: {
    flexBasis: '31%',
    flexGrow: 1,
  },
  promoCard: {
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
    borderBottomWidth: 4,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  promoIconFrame: {
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  promoIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  promoName: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    color: theme.textOnCard,
    textAlign: 'center',
  },
  promoCta: {
    backgroundColor: '#30D158',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 3,
  },
  // Dark text on the bright green - white on #30D158 fails AA.
  promoCtaText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    color: '#0A2E14',
    letterSpacing: 2,
  },
  copyright: {
    fontFamily: DISPLAY_FONT,
    marginTop: 24,
    marginBottom: 12,
    alignSelf: 'center',
    fontSize: 11,
    lineHeight: lineHeightFor(11),
    color: theme.textSecondary,
    letterSpacing: 0.5,
  },
  });
}
