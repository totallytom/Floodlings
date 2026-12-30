import { shopType } from '../../village/logic';
import { t } from '../../i18n';

// "Tea House", and "Tea House 2" for a copy.
export const shopName = (id) => `${t(`village.shop.${shopType(id)}`)}${id.slice(shopType(id).length) && ` ${id.slice(shopType(id).length)}`}`;
