import React, { useMemo } from 'react';
import { Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { floodlingAt, nextPurchase, shopArtName, shopIncome } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// One shop: what it earns, who works there, and unlocking or upgrading it.
export default function ShopPanel({ village, shopId, canBuy, onBuy, onStaff, onClose }) {
  const styles = useMemo(createStyles, []);
  const level = village.shops[shopId].level;
  const name = t(`village.shop.${shopId}`);
  const next = nextPurchase(village, shopId);
  const worker = floodlingAt(village, shopId);
  // A level that gives boosters waits until the inventory has loaded.
  const enabled = !!next?.affordable && (!next.reward || canBuy);

  return (
    <Sheet>
      <Image source={ART[shopArtName(shopId, level) ?? 'plot_empty']} style={styles.art} resizeMode="contain" />
      <Text style={styles.title} accessibilityRole="header">{name}</Text>
      {level > 0 && (
        <Text style={styles.body}>
          {t('common.levelN', { n: level })} · {t('village.perMin', { n: shopIncome(shopId, level, !!worker).toLocaleString() })}
        </Text>
      )}
      {next ? (
        <TouchableOpacity
          style={[styles.button, !enabled && styles.buttonOff]}
          onPress={() => onBuy(shopId)}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: !enabled }}
          accessibilityLabel={next.unlock
            ? t('village.unlockA11y', { name, n: next.cost })
            : t('village.upgradeA11y', { name, level: next.level, n: next.cost })}
        >
          <Text style={styles.name}>{next.unlock ? t('village.unlock') : t('village.upgrade')}</Text>
          <Image source={next.unlock ? ART.icon_leaf : ART.icon_coin} style={styles.icon} />
          <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
          {next.reward && <Text style={styles.name} allowFontScaling={false}>🎁</Text>}
        </TouchableOpacity>
      ) : (
        <Text style={styles.body}>{t('village.max')}</Text>
      )}
      {level > 0 && (
        <TouchableOpacity
          style={styles.worker}
          onPress={() => onStaff(shopId)}
          accessibilityRole="button"
          accessibilityLabel={worker ? `${name}. ${t(`village.floodling.${worker}`)}` : t('village.assignA11y', { name })}
        >
          {worker
            ? <Image source={ART[`floodling_${worker}`]} style={styles.workerArt} />
            : <Text style={styles.plus} allowFontScaling={false}>+</Text>}
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  return StyleSheet.create({
    art: { width: 120, height: 120, alignSelf: 'center' },
    title: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: ink, textAlign: 'center' },
    body: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink, textAlign: 'center' },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#FFD36B' },
    buttonOff: { opacity: 0.45 },
    name: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    icon: { width: 20, height: 20 },
    worker: { alignSelf: 'center', width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
    workerArt: { width: 50, height: 50 },
    plus: { fontSize: 30, lineHeight: 36, color: ink },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
