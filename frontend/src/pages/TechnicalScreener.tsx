import React from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';

export default function TechnicalScreener() {
  return (
    <ScreenerWorkspace
      title="Technical Analysis Screener"
      subtitle="Real-time OHLCV indicators (EMA 20/50/200, RSI, MACD, ADX, Supertrend, VWAP, Target & Stop Loss)"
      pillar="technical"
    />
  );
}
