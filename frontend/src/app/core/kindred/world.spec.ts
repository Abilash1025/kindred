import {
  type CountryOption,
  countryOptions,
  fold,
  rotationFor,
  searchCountries,
  shortestTurn,
  toCountMap,
  totalQuestions,
} from './world';

const COUNTRIES = [
  { code: 'ANY', name: 'Anywhere' },
  { code: 'CA', name: 'Canada' },
  { code: 'CI', name: "Côte d'Ivoire" },
  { code: 'KE', name: 'Kenya' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
];

describe('countryOptions', () => {
  it('drops "anywhere" and puts countries with questions first', () => {
    const options = countryOptions(COUNTRIES, new Map([['KE', 4], ['CA', 1]]));
    expect(options.map((o) => o.code)).toEqual(['KE', 'CA', 'CI', 'GB', 'US']);
    expect(options[0]).toEqual({ code: 'KE', name: 'Kenya', count: 4 });
  });

  it('sorts countries without questions by name', () => {
    const options = countryOptions(COUNTRIES, new Map());
    expect(options.map((o) => o.name)).toEqual(['Canada', "Côte d'Ivoire", 'Kenya', 'United Kingdom', 'United States']);
  });
});

describe('searchCountries', () => {
  const options: CountryOption[] = countryOptions(COUNTRIES, new Map([['US', 3]]));

  it('returns the first few when the query is empty', () => {
    expect(searchCountries(options, '  ', 2).length).toBe(2);
  });

  it('finds names that start with the query before names that merely contain it', () => {
    expect(searchCountries(options, 'ca').map((o) => o.code)).toEqual(['CA']);
    expect(searchCountries(options, 'united').map((o) => o.code)).toEqual(['US', 'GB']);
  });

  it('ignores accents and case', () => {
    expect(searchCountries(options, 'COTE').map((o) => o.code)).toEqual(['CI']);
  });

  it('matches a word inside a longer name', () => {
    expect(searchCountries(options, 'kingdom').map((o) => o.code)).toEqual(['GB']);
  });

  it('accepts a country code', () => {
    expect(searchCountries(options, 'ke')[0].code).toBe('KE');
  });

  it('returns nothing for a query that matches nowhere', () => {
    expect(searchCountries(options, 'zzzz')).toEqual([]);
  });
});

describe('fold', () => {
  it('removes accents and lower-cases', () => {
    expect(fold('  Côte d’Ivoire ')).toBe('cote d’ivoire');
  });
});

describe('counts', () => {
  it('builds a map and ignores empty rows', () => {
    const map = toCountMap([
      { country: 'KE', count: 2 },
      { country: 'KE', count: 1 },
      { country: '', count: 9 },
      { country: 'CA', count: 0 },
    ]);
    expect([...map.entries()]).toEqual([['KE', 3]]);
  });

  it('adds counts up', () => {
    expect(totalQuestions(new Map([['A', 2], ['B', 5]]))).toBe(7);
  });
});

describe('rotation helpers', () => {
  it('turns the short way round', () => {
    expect(shortestTurn(170, -170)).toBe(20);
    expect(shortestTurn(-170, 170)).toBe(-20);
    expect(shortestTurn(10, 40)).toBe(30);
    expect(shortestTurn(0, 180)).toBe(180);
  });

  it('centres a place and keeps the tilt gentle', () => {
    expect(rotationFor(-1.3, 36.8)).toEqual([-36.8, 1.3]);
    expect(rotationFor(78, 15)[1]).toBe(-55);
    expect(rotationFor(-80, 0)[1]).toBe(55);
  });
});
