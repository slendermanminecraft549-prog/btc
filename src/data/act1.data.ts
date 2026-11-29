import type { ActStageDef } from '../shared/types';
import {
  ALL_CAMPAIGN_STAGES,
  getCampaignStage,
  getStagesForChapterAct,
} from './campaign.data';

export const ACT1_TITLE = 'CHƯƠNG 1: ANH HÙNG (HEROES)';

export const ACT1_STAGES: ActStageDef[] = getStagesForChapterAct(1, 1);

export { ALL_CAMPAIGN_STAGES };

export function getStagesForAct(act: 1 | 2 | 3): ActStageDef[] {
  return getStagesForChapterAct(1, act);
}

export function getAct1Stage(id: number): ActStageDef {
  return getCampaignStage(id);
}
