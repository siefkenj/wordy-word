import type { ThemeId } from '../../store/wheelSlice';
import { animal } from './animal';
import { fire } from './fire';
import { frost } from './frost';
import { hearts } from './hearts';
import { lightning } from './lightning';
import { mineral } from './mineral';
import { plant } from './plant';
import type { Theme } from './types';
import { water } from './water';

export const THEMES: Record<ThemeId, Theme> = { lightning, hearts, plant, animal, mineral, fire, water, frost };
