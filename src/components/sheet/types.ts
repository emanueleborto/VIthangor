import type { Character } from '../../types';
import type { Derived } from '../../rules/engine';

export type SetFn = (fn: (c: Character) => Character) => void;
export interface TabProps { c: Character; d: Derived; set: SetFn }
