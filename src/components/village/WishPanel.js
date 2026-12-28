import React, { useMemo, useState } from 'react';
import { Text, Image, View, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { restyleCost } from '../../village/logic';
import { ART, villagerArt } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// One wish: what the villager asks for, the styles to pick from and the price.
// Once granted it's where the style is changed.
export default function WishPanel({ village, wishId, canReward, onGrant, onRestyle, onClose }) {
  const styles = useMemo(createStyles, []);
  const wish = VILLAGE.wishes.list.find(w => w.id === wishId);
  const item = village.wishes.built[wishId];
  const [style, setStyle] = useState(item?.style ?? VILLAGE.wishes.styles[0]);
  const name = t(`village.wish.${wishId}.name`);

  const cost = item ? restyleCost(village, wishId, style) : wish.cost;
  const inUse = item?.style === style;
  const short = !inUse && village.leaves < cost;
  // A wish that gives boosters waits until the inventory has loaded.
  const enabled = !inUse && !short && (!!item || !wish.reward || canReward);
  const action = !item ? t('village.grant') : inUse ? t('village.inUse') : cost ? t('village.buyStyle') : t('village.useStyle');

  return (
    <Sheet>
      <Image source={ART[villagerArt(wishId)]} style={styles.villager} />
      <Text style={styles.title} accessibilityRole="header">{name}</Text>
      {!item && <Text style={styles.body}>{t(`village.wish.${wishId}.line`)}</Text>}
      <View style={styles.choices}>
        {VILLAGE.wishes.styles.map((id, i) => (
          <TouchableOpacity
            key={id}
            style={[styles.choice, style === id && styles.chosen]}
            onPress={() => setStyle(id)}
            accessibilityRole="button"
            accessibilityState={{ selected: style === id }}
            accessibilityLabel={`${name}. ${t('village.styleN', { n: i + 1 })}`}
          >
            <Image source={ART[`${wishId}_${id}`]} style={styles.art} resizeMode="contain" />
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={[styles.button, !enabled && styles.buttonOff]}
        onPress={() => (item ? onRestyle : onGrant)(wishId, style)}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !enabled }}
        accessibilityLabel={cost ? `${action}. ${t('village.leavesA11y', { n: cost })}` : action}
      >
        <Text style={styles.name}>{action}</Text>
        {!inUse && cost > 0 && (
          <>
            <Image source={ART.icon_leaf} style={styles.leaf} />
            <Text style={styles.name}>{cost.toLocaleString()}</Text>
          </>
        )}
        {!item && wish.reward && <Text style={styles.name} allowFontScaling={false}>🎁</Text>}
      </TouchableOpacity>
      {short && <Text style={styles.body}>{t('village.needLeaves')}</Text>}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  return StyleSheet.create({
    villager: { width: 64, height: 64, alignSelf: 'center' },
    title: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: ink, textAlign: 'center' },
    body: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink, textAlign: 'center' },
    choices: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
    choice: { padding: 8, borderRadius: 16, borderWidth: 3, borderColor: '#E8D9BE' },
    chosen: { borderColor: '#E0A100', backgroundColor: '#FFEDBF' },
    art: { width: 96, height: 96 },
    button: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#FFD36B' },
    buttonOff: { opacity: 0.45 },
    name: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    leaf: { width: 20, height: 20 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
