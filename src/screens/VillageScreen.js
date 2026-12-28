import React, { useEffect, useMemo } from 'react';
import { BackHandler, View, Text, Image, ImageBackground, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VILLAGE } from '../village/config';
import { shopArtName } from '../village/logic';
import { ART } from '../village/art';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

function Counter({ styles, icon, value, label }) {
  return (
    <View style={styles.counter} accessible accessibilityLabel={label}>
      <Image source={icon} style={styles.counterIcon} />
      <Text style={styles.counterValue} maxFontSizeMultiplier={1.3}>{value.toLocaleString()}</Text>
    </View>
  );
}

function Shop({ styles, shop, level }) {
  const art = shopArtName(shop.id, level);
  const name = t(`village.shop.${shop.id}`);
  const status = art ? t('common.levelN', { n: level }) : t('village.needLeaves', { n: shop.unlockLeaves });
  return (
    <View style={styles.shop} accessible accessibilityLabel={`${name}. ${status}`}>
      <Image source={ART[art ?? 'plot_empty']} style={styles.shopArt} resizeMode="contain" />
      <View style={styles.sign}>
        <Text style={styles.shopName} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
        <View style={styles.statusRow}>
          {!art && <Image source={ART.icon_leaf} style={styles.statusIcon} />}
          <Text style={styles.shopStatus} maxFontSizeMultiplier={1.2}>{status}</Text>
        </View>
      </View>
    </View>
  );
}

export default function VillageScreen({ village, failed, onBack, onShown }) {
  const styles = useMemo(createStyles, []);

  const loaded = !!village;
  useEffect(() => { if (loaded) onShown?.(); }, [loaded]);

  // Android's back button leaves the village rather than the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);

  return (
    <ImageBackground source={ART.village_bg} style={styles.background} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onBack} accessibilityRole="button" accessibilityLabel={t('map.back')}>
            <Text style={styles.backText} allowFontScaling={false}>‹</Text>
          </TouchableOpacity>
          <View style={styles.counters}>
            {village && (
              <>
                <Counter styles={styles} icon={ART.icon_leaf} value={village.leaves} label={t('village.leavesA11y', { n: village.leaves })} />
                <Counter styles={styles} icon={ART.icon_coin} value={Math.floor(village.coins)} label={t('village.coinsA11y', { n: Math.floor(village.coins) })} />
              </>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <Text style={styles.title} accessibilityRole="header">{t('village.title')}</Text>
          <Text style={styles.story}>{failed ? t('village.loadError') : t('village.story')}</Text>

          <View style={styles.decorRow}>
            <Image source={ART.tree} style={styles.tree} resizeMode="contain" />
            <Image source={ART.lantern} style={styles.lantern} resizeMode="contain" />
            <Image source={ART.tree} style={styles.tree} resizeMode="contain" />
          </View>

          {village && (
            <View style={styles.shops}>
              {VILLAGE.shops.map(shop => (
                <Shop key={shop.id} styles={styles} shop={shop} level={village.shops[shop.id].level} />
              ))}
            </View>
          )}

          <View style={styles.decorRow}>
            <Image source={ART.flowers} style={styles.flowers} resizeMode="contain" />
            <Image source={ART.flowers} style={styles.flowers} resizeMode="contain" />
          </View>

          <View style={styles.water}>
            <Image source={ART.water_tile} style={StyleSheet.absoluteFill} resizeMode="repeat" />
            <Image source={ART.icon_waterdrop} style={styles.drop} />
            <Image source={ART.icon_waterdrop} style={styles.drop} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

// Built per mount so it picks up the font of the active language.
function createStyles() {
  const ink = '#3C2D28';
  const paper = '#FFF8EC';
  return StyleSheet.create({
    background: { flex: 1 },
    safe: { flex: 1 },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
    backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' },
    backText: { fontSize: 30, lineHeight: 34, color: ink },
    counters: { flexDirection: 'row', gap: 8 },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    content: { flexGrow: 1, justifyContent: 'flex-end', gap: 8 },
    title: { fontFamily: DISPLAY_FONT, fontSize: 32, lineHeight: lineHeightFor(32), color: ink, textAlign: 'center' },
    story: { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink, textAlign: 'center', paddingHorizontal: 32 },
    decorRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', paddingHorizontal: 16 },
    tree: { width: 80, height: 104 },
    lantern: { width: 44, height: 70 },
    flowers: { width: 96, height: 60 },
    shops: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12, paddingHorizontal: 8 },
    shop: { width: '50%', alignItems: 'center' },
    shopArt: { width: 140, height: 140 },
    sign: { backgroundColor: paper, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center', maxWidth: '92%' },
    shopName: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: ink },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statusIcon: { width: 16, height: 16 },
    shopStatus: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink },
    water: { height: 96, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
    drop: { width: 28, height: 28 },
  });
}
