// One thing at a time, side by side: swipe, or use the arrows, for the next.
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function Showcase({ keys, renderPage }) {
  const styles = useMemo(createStyles, []);
  const window = useWindowDimensions();
  // The sheet's inside, until it has been measured.
  const [width, setWidth] = useState(Math.min(360, window.width - 48) - 40);
  const [page, setPage] = useState(0);
  const pager = useRef(null);
  const last = keys.length - 1;

  const go = (to) => {
    setPage(to);
    pager.current?.scrollTo?.({ x: to * width, animated: true });
  };
  const settle = (e) => setPage(Math.max(0, Math.min(last, Math.round(e.nativeEvent.contentOffset.x / width))));
  const arrow = (to, sign, label) => (
    <TouchableOpacity
      style={[styles.arrow, (to < 0 || to > last) && styles.off]}
      onPress={() => go(to)}
      disabled={to < 0 || to > last}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.sign} allowFontScaling={false}>{sign}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={settle} style={styles.pager}>
        {keys.map(key => (
          // Each page scrolls on its own if it's taller than the screen.
          <ScrollView key={key} style={{ width }} contentContainerStyle={styles.page} nestedScrollEnabled>
            {renderPage(key)}
          </ScrollView>
        ))}
      </ScrollView>
      <View style={styles.bar}>
        {arrow(page - 1, '‹', t('village.showcase.previous'))}
        <Text style={styles.count} accessibilityLiveRegion="polite">{page + 1} / {keys.length}</Text>
        {arrow(page + 1, '›', t('village.showcase.next'))}
      </View>
    </View>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
  return StyleSheet.create({
    box: { flexShrink: 1, gap: 8 },
    pager: { flexGrow: 0, flexShrink: 1 },
    page: { gap: 8, paddingHorizontal: 2 },
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
    arrow: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFD36B' },
    off: { opacity: 0.35 },
    sign: { ...text(26) },
    count: { ...text(16), minWidth: 56, textAlign: 'center' },
  });
}
