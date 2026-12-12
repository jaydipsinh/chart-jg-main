import React from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';

export default function FundamentalScreener() {
  return (
    <ScreenerWorkspace
      title="Fundamental Analysis Screener"
      subtitle="Valuation & Financial Health (P/E, P/B, ROE %, Debt/Equity, Sales & Profit Growth) across F&O & All NSE"
      pillar="fundamental"
    />
  );
}
