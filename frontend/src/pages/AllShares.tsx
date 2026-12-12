import React from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';

export default function AllShares() {
  return (
    <ScreenerWorkspace
      title="2. All NSE Listed Shares"
      subtitle="Full NSE equity catalog (Large, Mid & Small Cap) ranked by Technical, Fundamental & Event/News priority"
      pillar="all"
      fixedUniverse="all"
    />
  );
}
