import Icon from '../Icon';
import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { track } from '../../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Shows what the shops earned while the app was closed.
export default function WelcomeBack({ amount, hours, onCollect, canDouble = false, onDouble }) {
  const styles = useMemo(createStyles, []);
  const n = Math.floor(amount).toLocaleString();
  const logged = useRef(false);
  useEffect(() => {
    if (!canDouble || logged.current) return;
    logged.current = true;
    track.adOffered('offline_double');
  }, [canDouble]);
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.welcomeTitle')}</Text>
      <Text style={styles.body}>{t('village.welcomeBody', { hours })}</Text>
      <View style={styles.amountRow} accessible accessibilityLabel={t('village.coinsA11y', { n })}>
        <Image source={ART.icon_coin} style={styles.coin} />
        <Text style={styles.amount}>+{n}</Text>
      </View>
      {/* Only with an ad loaded; plain Collect always works without one. */}
      {canDouble && (
        <TouchableOpacity style={styles.button} onPress={onDouble} accessibilityRole="button">
          <Text style={styles.buttonText}><Icon name="ad" size={20} /> {t('village.doubleOffer')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={[styles.button, canDouble && styles.secondary]} onPress={onCollect} accessibilityRole="button">
        <Text style={styles.buttonText}>{t('village.collect')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

// Built per mount so it picks up the font of the active language.
function createStyles() {
  const ink = '#3C2D28';
  return StyleSheet.create({
    title: { fontFamily: DISPLAY_FONT, fontSize: 28, lineHeight: lineHeightFor(28), color: ink, textAlign: 'center' },
    body: { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink, textAlign: 'center' },
    amountRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 8 },
    coin: { width: 40, height: 40 },
    amount: { fontFamily: DISPLAY_FONT, fontSize: 40, lineHeight: lineHeightFor(40), color: ink },
    button: { minHeight: 52, borderRadius: 16, backgroundColor: '#FFD36B', alignItems: 'center', justifyContent: 'center' },
    secondary: { backgroundColor: '#EFE3CB' },
    buttonText: { fontFamily: DISPLAY_FONT, fontSize: 20, lineHeight: lineHeightFor(20), color: ink },
  });
}
