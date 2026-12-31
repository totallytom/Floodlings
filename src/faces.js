// How an animal looks at a given moment. Not everyone has these yet: whoever is
// missing keeps their usual face. Cut from art-source/expressions/.
import { ANIMALS, iconForType } from './animals';

const FACES = {
  tiger: { happy: require('../assets/img/expressions/tiger_happy.png'), scared: require('../assets/img/expressions/tiger_scared.png'), crying: require('../assets/img/expressions/tiger_crying.png'), sleepy: require('../assets/img/expressions/tiger_sleepy.png') },
  panda: { happy: require('../assets/img/expressions/panda_happy.png'), scared: require('../assets/img/expressions/panda_scared.png'), crying: require('../assets/img/expressions/panda_crying.png'), sleepy: require('../assets/img/expressions/panda_sleepy.png') },
  flamingo: { happy: require('../assets/img/expressions/flamingo_happy.png'), scared: require('../assets/img/expressions/flamingo_scared.png'), crying: require('../assets/img/expressions/flamingo_crying.png'), sleepy: require('../assets/img/expressions/flamingo_sleepy.png') },
  peacock: { happy: require('../assets/img/expressions/peacock_happy.png'), scared: require('../assets/img/expressions/peacock_scared.png'), crying: require('../assets/img/expressions/peacock_crying.png'), sleepy: require('../assets/img/expressions/peacock_sleepy.png') },
  chameleon: { happy: require('../assets/img/expressions/chameleon_happy.png'), scared: require('../assets/img/expressions/chameleon_scared.png'), crying: require('../assets/img/expressions/chameleon_crying.png'), sleepy: require('../assets/img/expressions/chameleon_sleepy.png') },
  lion: { happy: require('../assets/img/expressions/lion_happy.png'), scared: require('../assets/img/expressions/lion_scared.png'), crying: require('../assets/img/expressions/lion_crying.png'), sleepy: require('../assets/img/expressions/lion_sleepy.png') },
  pig: { happy: require('../assets/img/expressions/pig_happy.png'), scared: require('../assets/img/expressions/pig_scared.png'), crying: require('../assets/img/expressions/pig_crying.png'), sleepy: require('../assets/img/expressions/pig_sleepy.png') },
  koala: { happy: require('../assets/img/expressions/koala_happy.png'), scared: require('../assets/img/expressions/koala_scared.png'), crying: require('../assets/img/expressions/koala_crying.png'), sleepy: require('../assets/img/expressions/koala_sleepy.png') },
  owl: { happy: require('../assets/img/expressions/owl_happy.png'), scared: require('../assets/img/expressions/owl_scared.png'), crying: require('../assets/img/expressions/owl_crying.png'), sleepy: require('../assets/img/expressions/owl_sleepy.png') },
  bear: { happy: require('../assets/img/expressions/bear_happy.png'), scared: require('../assets/img/expressions/bear_scared.png'), crying: require('../assets/img/expressions/bear_crying.png'), sleepy: require('../assets/img/expressions/bear_sleepy.png') },
  redpanda: { happy: require('../assets/img/expressions/redpanda_happy.png'), scared: require('../assets/img/expressions/redpanda_scared.png'), crying: require('../assets/img/expressions/redpanda_crying.png'), sleepy: require('../assets/img/expressions/redpanda_sleepy.png') },
  hamster: { happy: require('../assets/img/expressions/hamster_happy.png'), scared: require('../assets/img/expressions/hamster_scared.png'), crying: require('../assets/img/expressions/hamster_crying.png'), sleepy: require('../assets/img/expressions/hamster_sleepy.png') },
  sloth: { happy: require('../assets/img/expressions/sloth_happy.png'), scared: require('../assets/img/expressions/sloth_scared.png'), crying: require('../assets/img/expressions/sloth_crying.png'), sleepy: require('../assets/img/expressions/sloth_sleepy.png') },
  polarbear: { happy: require('../assets/img/expressions/polarbear_happy.png'), scared: require('../assets/img/expressions/polarbear_scared.png'), crying: require('../assets/img/expressions/polarbear_crying.png'), sleepy: require('../assets/img/expressions/polarbear_sleepy.png') },
  rabbit: { happy: require('../assets/img/expressions/rabbit_happy.png'), scared: require('../assets/img/expressions/rabbit_scared.png'), crying: require('../assets/img/expressions/rabbit_crying.png'), sleepy: require('../assets/img/expressions/rabbit_sleepy.png') },
  fox: { happy: require('../assets/img/expressions/fox_happy.png'), scared: require('../assets/img/expressions/fox_scared.png'), crying: require('../assets/img/expressions/fox_crying.png'), sleepy: require('../assets/img/expressions/fox_sleepy.png') },
  cow: { happy: require('../assets/img/expressions/cow_happy.png'), scared: require('../assets/img/expressions/cow_scared.png'), crying: require('../assets/img/expressions/cow_crying.png'), sleepy: require('../assets/img/expressions/cow_sleepy.png') },
  sheep: { happy: require('../assets/img/expressions/sheep_happy.png'), scared: require('../assets/img/expressions/sheep_scared.png'), crying: require('../assets/img/expressions/sheep_crying.png'), sleepy: require('../assets/img/expressions/sheep_sleepy.png') },
  frog: { happy: require('../assets/img/expressions/frog_happy.png'), scared: require('../assets/img/expressions/frog_scared.png'), crying: require('../assets/img/expressions/frog_crying.png'), sleepy: require('../assets/img/expressions/frog_sleepy.png') },
  deer: { happy: require('../assets/img/expressions/deer_happy.png'), scared: require('../assets/img/expressions/deer_scared.png'), crying: require('../assets/img/expressions/deer_crying.png'), sleepy: require('../assets/img/expressions/deer_sleepy.png') },
  mouse: { happy: require('../assets/img/expressions/mouse_happy.png'), scared: require('../assets/img/expressions/mouse_scared.png'), crying: require('../assets/img/expressions/mouse_crying.png'), sleepy: require('../assets/img/expressions/mouse_sleepy.png') },
  hedgehog: { happy: require('../assets/img/expressions/hedgehog_happy.png'), scared: require('../assets/img/expressions/hedgehog_scared.png'), crying: require('../assets/img/expressions/hedgehog_crying.png'), sleepy: require('../assets/img/expressions/hedgehog_sleepy.png') },
  monkey: { happy: require('../assets/img/expressions/monkey_happy.png'), scared: require('../assets/img/expressions/monkey_scared.png'), crying: require('../assets/img/expressions/monkey_crying.png'), sleepy: require('../assets/img/expressions/monkey_sleepy.png') },
  hippo: { happy: require('../assets/img/expressions/hippo_happy.png'), scared: require('../assets/img/expressions/hippo_scared.png'), crying: require('../assets/img/expressions/hippo_crying.png'), sleepy: require('../assets/img/expressions/hippo_sleepy.png') },
  rhino: { happy: require('../assets/img/expressions/rhino_happy.png'), scared: require('../assets/img/expressions/rhino_scared.png'), crying: require('../assets/img/expressions/rhino_crying.png'), sleepy: require('../assets/img/expressions/rhino_sleepy.png') },
  crocodile: { happy: require('../assets/img/expressions/crocodile_happy.png'), scared: require('../assets/img/expressions/crocodile_scared.png'), crying: require('../assets/img/expressions/crocodile_crying.png'), sleepy: require('../assets/img/expressions/crocodile_sleepy.png') },
  gorilla: { happy: require('../assets/img/expressions/gorilla_happy.png'), scared: require('../assets/img/expressions/gorilla_scared.png'), crying: require('../assets/img/expressions/gorilla_crying.png'), sleepy: require('../assets/img/expressions/gorilla_sleepy.png') },
  meerkat: { happy: require('../assets/img/expressions/meerkat_happy.png'), scared: require('../assets/img/expressions/meerkat_scared.png'), crying: require('../assets/img/expressions/meerkat_crying.png'), sleepy: require('../assets/img/expressions/meerkat_sleepy.png') },
  leopard: { happy: require('../assets/img/expressions/leopard_happy.png'), scared: require('../assets/img/expressions/leopard_scared.png'), crying: require('../assets/img/expressions/leopard_crying.png'), sleepy: require('../assets/img/expressions/leopard_sleepy.png') },
  camel: { happy: require('../assets/img/expressions/camel_happy.png'), scared: require('../assets/img/expressions/camel_scared.png'), crying: require('../assets/img/expressions/camel_crying.png'), sleepy: require('../assets/img/expressions/camel_sleepy.png') },
  kkami: { happy: require('../assets/img/expressions/kkami_happy.png'), scared: require('../assets/img/expressions/kkami_scared.png'), crying: require('../assets/img/expressions/kkami_crying.png'), sleepy: require('../assets/img/expressions/kkami_sleepy.png') },
  uyu: { happy: require('../assets/img/expressions/uyu_happy.png'), scared: require('../assets/img/expressions/uyu_scared.png'), crying: require('../assets/img/expressions/uyu_crying.png'), sleepy: require('../assets/img/expressions/uyu_sleepy.png') },
  louie: { happy: require('../assets/img/expressions/louie_happy.png'), scared: require('../assets/img/expressions/louie_scared.png'), crying: require('../assets/img/expressions/louie_crying.png'), sleepy: require('../assets/img/expressions/louie_sleepy.png') },
};

export const faceFor = (type, mood) => FACES[ANIMALS[type].id]?.[mood] ?? iconForType(type);

// The pet special friends aren't in ANIMALS; `usual` is their everyday picture.
export const petFace = (id, mood, usual) => FACES[id]?.[mood] ?? usual;

// Someone who can pull the face: the animal asked for, else the first who can.
export function friendWithFaces(type) {
  return type != null && FACES[ANIMALS[type].id] ? type : ANIMALS.findIndex(a => FACES[a.id]);
}
