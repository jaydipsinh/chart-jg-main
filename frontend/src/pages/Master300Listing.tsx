import React, { useEffect } from 'react';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';
import { setSortStack } from '../store';
import { useAppDispatch } from '../store/hooks';

export default function Master300Listing() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      setSortStack([
        { field: 'total_points', dir: 'desc' },
        { field: 'technical_score', dir: 'desc' },
        { field: 'fundamental_score', dir: 'desc' },
      ]),
    );
  }, [dispatch]);

  return (
    <ScreenerWorkspace
      title="300-Point Master Listing (Tech + Fund + Event)"
      subtitle="Single unified screener merging Technical (100) + Fundamental (100) + Event & News (100) = 300 Total Points across Futures & All NSE"
      pillar="master_300"
    />
  );
}
