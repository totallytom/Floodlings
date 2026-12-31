import { VILLAGE } from '../../village/config';
import { ART } from '../../village/art';
import { typeIn } from '../../village/homes';
import { faceFor } from '../../faces';
import { t } from '../../i18n';

// `id` is a home; this is whoever lives there.
export const residentName = (village, id) => t('animal.name', { type: typeIn(village, id) });

// The picture and name of anyone who can work: a Floodling or a resident.
export const workerArt = (village, id, mood) => (VILLAGE.floodlings.includes(id) ? ART[`floodling_${id}`] : faceFor(typeIn(village, id), mood));
export const workerName = (village, id) => (VILLAGE.floodlings.includes(id) ? t(`village.floodling.${id}`) : residentName(village, id));
