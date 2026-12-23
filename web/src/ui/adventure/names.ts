import { areaName } from '../../core/gameData/areas';
import { className } from '../../core/gameData/classes';
import type { Cat } from '../../core/model/cat';

export const classOf = ({ className: id }: Cat) => (id ? className(id) : 'no class');

/** For an area that some classes have yet to finish, such as "Caves unfinished". */
export const unfinished = (area: string) => `${areaName(area).replace('the ', '')} unfinished`;
