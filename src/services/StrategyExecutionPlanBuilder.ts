import { StrategyRecommendation, ExecutionOrder } from '../types';

export interface ExecutionPlan {
  strategyId: string;
  strategyName: string;
  orders: ExecutionOrder[];
  totalMarginEstimate: number;
  totalHedgeCost: number;
  warnings: string[];
  generatedAt: string;
}

export class StrategyExecutionPlanBuilder {
  static build(recommendation: StrategyRecommendation): ExecutionPlan {
    const orders = recommendation.orders;
    const totalMarginEstimate = orders.reduce((sum, o) => sum + o.marginEstimate, 0);
    const totalHedgeCost = recommendation.metrics.hedgeCost;

    const warnings: string[] = [
      'These are reference orders for simulation only. Not financial advice.',
      'Prices are indicative and may differ at execution.',
      'Consult your broker or clearing member before placing orders.',
    ];

    // Add order-specific warnings
    orders.forEach((order) => {
      order.warnings.forEach((w) => {
        if (!warnings.includes(w)) warnings.push(w);
      });
    });

    return {
      strategyId: recommendation.id,
      strategyName: recommendation.strategyName,
      orders,
      totalMarginEstimate,
      totalHedgeCost,
      warnings,
      generatedAt: new Date().toISOString(),
    };
  }

  static formatOrderForDisplay(order: ExecutionOrder): Record<string, string> {
    return {
      Side: order.side,
      Instrument: order.instrument,
      Underlying: order.underlying,
      Ticker: order.ticker ?? '—',
      Strike: order.strike != null ? `${order.strike.toFixed(2)}` : '—',
      Expiry: order.expiry,
      Quantity: order.quantity.toLocaleString('it-IT'),
      'Ref. Price': `${order.referencePrice.toFixed(4)}`,
      'Margin Est.': `€ ${order.marginEstimate.toLocaleString('it-IT')}`,
      Purpose: order.purpose,
    };
  }
}
