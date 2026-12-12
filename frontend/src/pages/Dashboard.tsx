import React from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';

export default function Dashboard() {
  return (
    <ScreenerWorkspace
      title="Priority Equity Dashboard"
      subtitle="Unified 3-Pillar Stock Engine (Technical + Fundamental + Event/News) across Futures & All NSE Shares"
      pillar="all"
    />
  );
}
