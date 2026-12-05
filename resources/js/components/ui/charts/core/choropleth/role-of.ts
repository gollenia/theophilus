import { CHART_ROLE } from '../carriers/roles';
import { isFunction, isRecord, isString } from '../guards';

/** Role tag set by the choropleth carrier components. */
export const roleOf = (type: unknown): string | undefined => {
    if (!(isFunction(type) || isRecord(type))) {
        return undefined;
    }
    const role: unknown = CHART_ROLE in type ? type[CHART_ROLE] : undefined;
    return isString(role) ? role : undefined;
};
