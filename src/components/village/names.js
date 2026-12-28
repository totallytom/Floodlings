import { VILLAGE } from '../../village/config';
import { residentArt } from '../../village/art';
import { t } from '../../i18n';

export const residentName = (id) => t('animal.name', { type: Number(id.slice(id.lastIndexOf('_') + 1)) - 1 });

// The picture and name of anyone who can work: a Floodling or a resident.
export const workerArt = (id) => (VILLAGE.floodlings.includes(id) ? `floodling_${id}` : residentArt(id));
export const workerName = (id) => (VILLAGE.floodlings.includes(id) ? t(`village.floodling.${id}`) : residentName(id));
