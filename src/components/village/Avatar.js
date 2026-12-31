// The player's profile picture: any villager who has come home.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { ANIMALS } from '../../animals';
import { ART } from '../../village/art';
import { VILLAGE } from '../../village/config';

// The villagers to choose from: those rescued, and the special friend.
export function avatarChoices(village, rescued = 0) {
  const home = ANIMALS.slice(0, Math.max(0, rescued)).map(a => ({ id: a.id, source: a.icon }));
  const pets = VILLAGE.specials.filter(f => village?.specials?.includes(f.id)).map(f => ({ id: f.id, name: f.name, source: ART[f.id] }));
  return [...home, ...pets];
}

// The chosen one, or the first villager; null before anyone has come home.
export function avatarSource(village, rescued = 0) {
  const choices = avatarChoices(village, rescued);
  return (choices.find(c => c.id === village?.account.avatar) ?? choices[0])?.source ?? null;
}

export default function Avatar({ source, size }) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 2 }]}>
      {source
        ? <Image source={source} style={{ width: size * 0.74, height: size * 0.74 }} resizeMode="contain" />
        : <Text style={{ fontSize: size * 0.45 }} allowFontScaling={false}>🐾</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: '#FFF8EC', borderWidth: 3, borderColor: '#F4C14A', alignItems: 'center', justifyContent: 'center' },
});
