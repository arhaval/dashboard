/**
 * Ana ekranın "Büyüme hedefleri" verisi. Hangi ayın konuşulacağına karar verir,
 * hedefleri ve son üç ayın metriklerini okur; hesabı src/lib/growth-goals.ts yapar.
 * Hedefler ve metrikler admin-only (RLS); yalnızca admin ana ekranı çağırır.
 */

import { socialMetricsService } from '@/services/social-metrics.service';
import {
  evaluateGoals,
  planningMonth,
  shiftMonth,
  suggestGoals,
  type GoalSuggestion,
  type GrowthGoalRow,
} from '@/lib/growth-goals';

export interface GrowthGoalsView {
  month: string;
  ahead: boolean;
  rows: GrowthGoalRow[];
  suggestions: GoalSuggestion[];
}

export const growthGoalService = {
  async getView(today: string): Promise<GrowthGoalsView> {
    const current = today.slice(0, 7);
    const currentGoals = await socialMetricsService.getGoalsByMonth(current);
    const { month, ahead } = planningMonth(today, currentGoals.length > 0);

    const [goals, metrics, previousMetrics, olderMetrics] = await Promise.all([
      month === current ? Promise.resolve(currentGoals) : socialMetricsService.getGoalsByMonth(month),
      socialMetricsService.getByMonth(month),
      socialMetricsService.getByMonth(shiftMonth(month, -1)),
      socialMetricsService.getByMonth(shiftMonth(month, -2)),
    ]);

    if (goals.length > 0) {
      return { month, ahead, rows: evaluateGoals({ today, month, goals, metrics, previousMetrics }), suggestions: [] };
    }
    return { month, ahead, rows: [], suggestions: suggestGoals({ reference: previousMetrics, before: olderMetrics }) };
  },
};
