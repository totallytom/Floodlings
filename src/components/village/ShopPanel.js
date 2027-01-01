import Icon from '../Icon';
import Brewing from './Brewing';
import Voyage from './Voyage';
import Workshop from './Workshop';
import { bakeSpeed } from '../../village/workshops';
import React, { useMemo } from 'react';
import { ScrollView, Text, Image, View, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { jobSlots, nextPurchase, shopArtName, shopRate, workersAt, shopType, isWorkshop } from '../../village/logic';
import { workerArt, workerName } from './names';
import { shopSpeed } from '../../village/work';
import { readyCount } from '../../village/baking';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { shopName } from './shopName';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// One shop: what it earns, who works there, and unlocking or upgrading it.
export default function ShopPanel({ village, shopId, canBuy, onBuy, onStaff, onBake, onBrew, onTakeBrew, canSkip, onSail, onTakeVoyage, onSkipVoyage, onCollectPlanks, onSellFood, onTakeLessons, onPickStudent, onClose }) {
  const styles = useMemo(createStyles, []);
  const level = village.shops[shopId]?.level ?? 0;
  const workshop = isWorkshop(shopId);
  // The Garden speeds up baking too, and each dock has its own workers.
  const type = shopType(shopId);
  const speed = type === 'bakery' ? bakeSpeed(village) : shopSpeed(village, type === 'dock' ? shopId : type);
  const name = shopName(shopId);
  const next = nextPurchase(village, shopId);
  const workers = workersAt(village, shopId);
  // A level that gives boosters waits until the inventory has loaded.
  const enabled = !!next?.affordable && (!next.reward || canBuy);

  return (
    <Sheet>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Image source={ART[shopArtName(shopId, level) ?? 'plot_empty']} style={styles.art} resizeMode="contain" />
      <Text style={styles.title} accessibilityRole="header">{name}</Text>
      <Text style={styles.lore}>{t(`village.lore.${type}`)}</Text>
      {level > 0 && <Text style={styles.body}>{t('common.levelN', { n: level })}</Text>}
      {level > 0 && !workshop && (
        <View style={styles.rate} accessible>
          <Image source={ART.icon_coin} style={styles.icon} />
          <Text style={styles.name}>{t('village.perMin', { n: Math.round(shopRate(village, shopId)).toLocaleString() })}</Text>
        </View>
      )}
      {workshop && <Text style={styles.body}>{t(`village.shops.perk.${shopId}`)}</Text>}
      {level > 0 && !workshop && speed > 0 && (
        <Text style={styles.body}>{t('village.work.shop', { n: Math.round(speed * 100) })}</Text>
      )}
      {level > 0 && workshop && <Workshop village={village} shopId={shopId} onCollectPlanks={onCollectPlanks} onSellFood={onSellFood} onTakeLessons={onTakeLessons} onPickStudent={onPickStudent} />}
      {shopType(shopId) === 'bakery' && level > 0 && (
        <TouchableOpacity style={styles.bake} onPress={onBake} accessibilityRole="button">
          <Text style={styles.bakeText}><Icon name="baked" size={24} /> {t('village.bake.button')}</Text>
          {readyCount(village, Date.now()) > 0 && <Text style={styles.bakeText}><Icon name="done" size={22} /> {readyCount(village, Date.now())}</Text>}
        </TouchableOpacity>
      )}
      {shopType(shopId) === 'teahouse' && level > 0 && <Brewing village={village} onBrew={onBrew} onCollect={onTakeBrew} />}
      {shopType(shopId) === 'dock' && level > 0 && <Voyage village={village} dockId={shopId} canSkip={canSkip} onSend={onSail} onCollect={onTakeVoyage} onSkip={onSkipVoyage} />}
      {next?.locked && <Text style={styles.body}><Icon name="lock" size={16} /> {t('village.account.needs', { n: next.needs })}</Text>}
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
          <Text style={styles.name}>{next.unlock ? t('village.unlock') : t('village.upgradeCost')}</Text>
          <Image source={next.unlock ? ART.icon_leaf : ART.icon_coin} style={styles.icon} />
          <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
          {next.reward && <Text style={styles.name} allowFontScaling={false}><Icon name="gift" size={22} /></Text>}
        </TouchableOpacity>
      ) : (
        <Text style={styles.body}>{t('village.max')}</Text>
      )}
      {level > 0 && (
        <>
          <Text style={styles.body}>{t('village.jobs', { n: workers.length, max: jobSlots(level) })}</Text>
          <View style={styles.workers}>
            {Array.from({ length: jobSlots(level) }, (_, i) => {
              const worker = workers[i];
              return (
                <TouchableOpacity
                  key={i}
                  style={styles.worker}
                  onPress={() => onStaff(shopId, worker ?? null)}
                  accessibilityRole="button"
                  accessibilityLabel={worker ? `${name}. ${workerName(village, worker)}` : t('village.assignA11y', { name })}
                >
                  {worker
                    ? <Image source={workerArt(village, worker)} style={styles.workerArt} />
                    : <Text style={styles.plus} allowFontScaling={false}>+</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
      </ScrollView>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  return StyleSheet.create({
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 10 },
    art: { width: 120, height: 120, alignSelf: 'center' },
    title: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: ink, textAlign: 'center' },
    body: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink, textAlign: 'center' },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#FFD36B' },
    buttonOff: { opacity: 0.45 },
    bake: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 60, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 6, backgroundColor: '#C4402C' },
    bakeText: { fontFamily: DISPLAY_FONT, fontSize: 22, lineHeight: lineHeightFor(22), color: '#FFFFFF' },
    name: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    icon: { width: 20, height: 20 },
    lore: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: '#6B3E26', textAlign: 'center', paddingHorizontal: 8 },
    rate: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14, backgroundColor: '#FFF1C4', borderWidth: 2, borderColor: '#E0A100' },
    workers: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
    worker: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
    workerArt: { width: 50, height: 50 },
    plus: { fontSize: 30, lineHeight: 36, color: ink },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
