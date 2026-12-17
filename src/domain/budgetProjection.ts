export interface BudgetBurnRateResult {
  willExceed: boolean;
  alreadyExceeded: boolean;
  exhaustionDateStr: string | null;
  projectedTotalSpend: number;
  burnRatePerDay: number;
  message: string;
}

/** Project budget spending from the current daily burn rate and the supplied period bounds. */
export function calculateBudgetBurnRateAndExhaustionDate(
  currentSpend: number,
  maxAmount: number,
  now: Date,
  periodStart: Date,
  periodEnd: Date
): BudgetBurnRateResult {
  const msElapsed = Math.max(1000 * 3600 * 12, now.getTime() - periodStart.getTime());
  const daysElapsed = msElapsed / (1000 * 3600 * 24);
  const dailyBurnRate = currentSpend / daysElapsed;

  const msTotalPeriod = Math.max(1, periodEnd.getTime() - periodStart.getTime());
  const totalDaysInPeriod = msTotalPeriod / (1000 * 3600 * 24);
  const projectedTotalSpend = dailyBurnRate * totalDaysInPeriod;

  const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  if (currentSpend >= maxAmount) {
    return {
      willExceed: true,
      alreadyExceeded: true,
      exhaustionDateStr: 'Hoy (Superado)',
      projectedTotalSpend,
      burnRatePerDay: Math.round(dailyBurnRate),
      message: '🔴 Ya has alcanzado o superado el presupuesto asignado.'
    };
  }

  if (dailyBurnRate > 0 && projectedTotalSpend > maxAmount) {
    const daysUntilMax = (maxAmount - currentSpend) / dailyBurnRate;
    const exhaustionDate = new Date(now.getTime() + daysUntilMax * 24 * 3600 * 1000);

    const finalExhaustionDate = exhaustionDate > periodEnd ? periodEnd : exhaustionDate;
    const dayNum = finalExhaustionDate.getDate();
    const monthStr = monthNames[finalExhaustionDate.getMonth()];
    const exhaustionDateStr = `${dayNum} de ${monthStr}`;

    return {
      willExceed: true,
      alreadyExceeded: false,
      exhaustionDateStr,
      projectedTotalSpend,
      burnRatePerDay: Math.round(dailyBurnRate),
      message: `Con este ritmo de gasto actual, superarás el presupuesto el ${exhaustionDateStr}.`
    };
  }

  const projectedSavings = Math.max(0, maxAmount - projectedTotalSpend);
  return {
    willExceed: false,
    alreadyExceeded: false,
    exhaustionDateStr: null,
    projectedTotalSpend,
    burnRatePerDay: Math.round(dailyBurnRate),
    message: `Ritmo de gasto saludable. Proyección de ahorro al final del periodo: $${projectedSavings.toLocaleString('es-CO')}`
  };
}
