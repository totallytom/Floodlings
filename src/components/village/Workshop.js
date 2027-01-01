// What a job building is doing right now.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Icon from '../Icon';
import { VILLAGE } from '../../village/config';
import { carpentryAt, gardenCut, lessonXp, lifeguardSlow, marketPrice, marketToday, schoolAt } from '../../village/workshops';
import { dayNumber } from '../../hooks/useRewards';
import { ART } from '../../village/art';
import { ANIMALS } from '../../animals';
import { statOf } from '../../villagers';
import { duration } from './BakingPanel';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function Workshop({ village, shopId, onCollectPlanks, onSellFood, onTakeLessons, onPickStudent }) {
  if (shopId === 'garden') {
    const cut = gardenCut(village);
    return (
      <View style={styles.box}>
        <Text style={styles.text}>{cut ? t('village.garden.on', { n: Math.round(cut * 100) }) : t('village.garden.off')}</Text>
      </View>
    );
  }
  if (shopId === 'lifeguard') {
    const slow = lifeguardSlow(village);
    return (
      <View style={styles.box}>
        <Text style={styles.text}>{slow ? t('village.lifeguard.on', { n: Math.round(slow * 100) }) : t('village.lifeguard.off')}</Text>
      </View>
    );
  }
  if (shopId === 'school') return <School village={village} onCollect={onTakeLessons} onPick={onPickStudent} />;
  if (shopId === 'market') return <Market village={village} onSell={onSellFood} />;
  if (shopId !== 'carpenter') return null;
  const now = Date.now();
  const { held, readyAt } = carpentryAt(village, now);
  const { hold } = VILLAGE.carpenter;
  return (
    <View style={styles.box}>
      <Text style={styles.text}><Icon name="plank" size={22} /> {t('village.carpenter.held', { n: held, max: hold })}</Text>
      <Text style={styles.note}>
        {held >= hold ? t('village.carpenter.full')
          : readyAt != null ? <><Icon name="hourglass" size={15} /> {t('village.carpenter.next', { time: duration(readyAt - now) })}</>
          : t('village.carpenter.off')}
      </Text>
      {held > 0 && (
        <TouchableOpacity style={styles.button} onPress={onCollectPlanks} accessibilityRole="button">
          <Text style={styles.text}>{t('village.voyage.collect', { n: held })}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function School({ village, onCollect, onPick }) {
  const now = Date.now();
  const { student, held, readyAt } = schoolAt(village, now);
  const { hold } = VILLAGE.school;
  const name = student == null ? null : t('animal.name', { type: student });
  return (
    <View style={styles.box}>
      {student == null ? (
        <Text style={styles.text}>{t('village.school.nostudent')}</Text>
      ) : (
        <View style={styles.pupil}>
          <Image source={ANIMALS[student].icon} style={styles.foodArt} resizeMode="contain" />
          <Text style={styles.text}>{t('village.school.student', { name, n: statOf(village.villagers, student).level })}</Text>
        </View>
      )}
      {student != null && (
        <>
          <Text style={styles.note}>{t('village.school.held', { n: held, max: hold, xp: held * lessonXp(village) })}</Text>
          <Text style={styles.note}>
            {held >= hold ? t('village.carpenter.full')
              : readyAt != null ? <><Icon name="hourglass" size={15} /> {t('village.school.next', { time: duration(readyAt - now) })}</>
              : t('village.school.off')}
          </Text>
        </>
      )}
      {held > 0 && (
        <TouchableOpacity style={styles.button} onPress={onCollect} accessibilityRole="button">
          <Text style={styles.text}>{t('village.school.collect')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.button} onPress={onPick} accessibilityRole="button">
        <Text style={styles.text}>{t(student == null ? 'village.school.choose' : 'village.school.change')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// One tap sells one. Only what's in the pantry is offered.
function Market({ village, onSell }) {
  const { open, max, sold, left } = marketToday(village, dayNumber());
  const foods = VILLAGE.baking.items.filter(item => village.baking.pantry[item.id] > 0);
  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        {!open ? t('village.market.off') : left ? t('village.market.today', { n: sold, max }) : t('village.market.done')}
      </Text>
      {open && !foods.length && <Text style={styles.note}>{t('village.market.empty')}</Text>}
      {open && foods.length > 0 && (
        <View style={styles.foods}>
          {foods.map(({ id }) => {
            const price = marketPrice(village, id);
            const have = village.baking.pantry[id];
            return (
              <TouchableOpacity
                key={id}
                style={[styles.food, !left && styles.off]}
                onPress={() => onSell(id)}
                disabled={!left}
                accessibilityRole="button"
                accessibilityState={{ disabled: !left }}
                accessibilityLabel={t('village.market.sellA11y', { name: t(`village.item.${id}`), n: price, have })}
              >
                <Image source={ART[`item_${id}`]} style={styles.foodArt} resizeMode="contain" />
                <Text style={styles.note}>×{have}</Text>
                <Text style={styles.note}><Icon name="coin" size={14} /> {price.toLocaleString()}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  box: { gap: 6, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
  text: text(17),
  note: text(13, '#6B564C'),
  foods: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  food: { width: '31%', alignItems: 'center', paddingVertical: 4, borderRadius: 14, backgroundColor: '#FFD36B' },
  foodArt: { width: 36, height: 36 },
  off: { opacity: 0.45 },
  pupil: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 16, backgroundColor: '#FFD36B' },
});
