import {arrivalSide, readTurn} from '../turns';

describe('readTurn', () => {
  // Wording taken from live answers.
  it.each([
    ['Head north on S State St. Go for 1.1 mi.', 'straight', 'Head north on', 'S State St', '1.1 mi'],
    ['Turn left onto W Polk St. Go for 463 ft.', 'left', 'Turn left onto', 'W Polk St', '463 ft'],
    ['Turn slightly left onto S Federal St. Go for 0.2 mi.', 'slight-left', 'Turn slightly left onto', 'S Federal St', '0.2 mi'],
    ['Turn right. Go for 213 ft.', 'right', null, 'Turn right', '213 ft'],
    ['Continue on S DuSable Lake Shore Dr (US-41 S). Go for 5.4 mi.', 'straight', 'Continue on', 'S DuSable Lake Shore Dr (US-41 S)', '5.4 mi'],
    ['Turn right onto E 57th Dr toward 57th Drive. Go for 0.2 mi.', 'right', 'Turn right onto', 'E 57th Dr toward 57th Drive', '0.2 mi'],
    ['Walk 150 ft', 'straight', null, 'Walk 150 ft', null],
    ['Turn sharply right onto Main St.', 'sharp-right', 'Turn sharply right onto', 'Main St', null],
    ['Make a U-turn. Go for 20 ft.', 'u-turn', null, 'Make a U-turn', '20 ft'],
  ])('%s', (text, turn, lead, main, distance) => {
    expect(readTurn(text)).toEqual({turn, lead, main, distance});
  });

  it('does not guess when the wording is unclear, or take a street name for a turn', () => {
    expect(readTurn('Take ramp toward Irving Park Rd/IL-19. Go for 0.1 mi.').turn).toBe('other');
    expect(readTurn('Continue on Left Bank St.').turn).toBe('straight');
  });
});

it('says which side the place is on', () => {
  expect(arrivalSide('Arrive at N Richmond St. Your destination is on the left.')).toBe('On your left');
  expect(arrivalSide('Arrive at Harrison.')).toBeNull();
});
