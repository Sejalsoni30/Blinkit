import { describe, it, expect } from 'vitest';
import { pickerService } from '../services/picker.service.js';

describe('PickerService - Standby Allocation Dispatch', () => {
  it('computes standby total, rebalanced aisle count, and SLA savings message cleanly', async () => {
    const res = await pickerService.autoAssignStandbyPickers({
      storeId: 'BLR-KOR-01',
      projectedSlaMinutesSaved: 1.48,
      assignedBy: 'Priya Sundaram',
      allocations: [
        {
          aisle: 'Aisle 2',
          currentPickers: 2,
          optimalPickers: 3,
          standbyAdded: 1,
          peakUtilizationPercent: 112,
        },
        {
          aisle: 'Aisle 3',
          currentPickers: 2,
          optimalPickers: 4,
          standbyAdded: 2,
          peakUtilizationPercent: 120,
        },
        {
          aisle: 'Aisle 8',
          currentPickers: 1,
          optimalPickers: 1,
          standbyAdded: 0,
          peakUtilizationPercent: 64,
        },
      ],
    });

    expect(res.storeId).toBe('BLR-KOR-01');
    expect(res.totalStandbyAssigned).toBe(3);
    expect(res.aislesRebalanced).toBe(2);
    expect(res.projectedSlaMinutesSaved).toBe(1.48);
    expect(res.message).toContain('Aisle 2 (+1)');
    expect(res.message).toContain('Aisle 3 (+2)');
    expect(res.message).toContain('1.48 min/order');
  });
});
