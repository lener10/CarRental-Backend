import { calculateRentalDays, calculateRentalTotal } from './rental-calculations';
describe('rental calculations',()=>{
 it('charges at least one day and rounds partial days up',()=>{expect(calculateRentalDays(new Date('2026-01-01T10:00:00Z'),new Date('2026-01-01T11:00:00Z'))).toBe(1);expect(calculateRentalDays(new Date('2026-01-01T00:00:00Z'),new Date('2026-01-02T00:01:00Z'))).toBe(2)});
 it('rejects invalid date ranges',()=>{expect(()=>calculateRentalDays(new Date('2026-01-02'),new Date('2026-01-01'))).toThrow()});
 it('calculates totals in cents',()=>{expect(calculateRentalTotal(3,'19.99')).toBe('59.97')});
 it('rejects invalid prices',()=>{expect(()=>calculateRentalTotal(2,0)).toThrow()});
});
