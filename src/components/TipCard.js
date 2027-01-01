// One first-time tip over whatever it is about.
import React, { useEffect, useMemo } from 'react';
import { AccessibilityInfo, Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Tap';
import { ART } from '../village/art';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const PICTURES = {
  puzzle: 'icon_play',
  charge: 'icon_charge_up',
  bakery: 'icon_baked',
  teahouse: 'icon_sphere',
  voyage: 'dock_1',
  job: 'icon_residents',
  house: 'house_1',
  rescue: 'icon_medal',
};

export default function TipCard({ id, onDone, onSkipAll }) {
  const styles = useMemo(createStyles, []);
  const title = t(`tips.${id}.title`);
  const body = t(`tips.${id}.body`);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(`${title}. ${body}`);
  }, [id]);

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <View style={styles.card}>
        <Image source={ART[PICTURES[id]]} style={styles.picture} resizeMode="contain" accessible={false} />
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.3}>{title}</Text>
        <Text style={styles.body} maxFontSizeMultiplier={1.3}>{body}</Text>
        <TouchableOpacity style={styles.next} onPress={onDone} accessibilityRole="button">
          <Text style={styles.nextText} maxFontSizeMultiplier={1.2}>{t('tips.ok')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onSkipAll} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
          <Text style={styles.body} maxFontSizeMultiplier={1.2}>{t('tips.skipAll')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Built per mount so it picks up the font of the active language.
function createStyles() {
  const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, zIndex: 40 },
    card: { width: '100%', maxWidth: 320, alignItems: 'center', gap: 10, padding: 20, borderRadius: 24, borderWidth: 3, borderColor: '#6B3E26', borderBottomWidth: 7, backgroundColor: '#FFF8EC' },
    picture: { width: 64, height: 64 },
    title: text(22),
    body: text(16, '#5A453A'),
    next: { alignSelf: 'stretch', minHeight: 48, justifyContent: 'center', borderRadius: 16, backgroundColor: '#4F7A2E', borderBottomWidth: 5, borderColor: '#2F4D1A' },
    nextText: text(19, '#FFFFFF'),
  });
}
