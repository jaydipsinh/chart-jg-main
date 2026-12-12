import React from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';

export default function FuturesShares() {
  return (
    <ScreenerWorkspace
      title="1. Futures & Options Shares (F&O)"
      subtitle="NSE F&O eligible shares with Lot Size, Futures Basis %, Estimated Margin & 3-Pillar Priority Multi-Sort"
      pillar="all"
      fixedUniverse="futures"
    />
  );
}
