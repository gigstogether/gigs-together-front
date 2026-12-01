import { getCountryTimeZones } from './country-time-zones';

const originalGetTimeZonesDescriptor = Object.getOwnPropertyDescriptor(
  Intl.Locale.prototype,
  'getTimeZones',
);

describe('getCountryTimeZones', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGetTimeZonesDescriptor) {
      Object.defineProperty(Intl.Locale.prototype, 'getTimeZones', originalGetTimeZonesDescriptor);
    } else {
      Reflect.deleteProperty(Intl.Locale.prototype, 'getTimeZones');
    }
  });

  it('should return country zones when the browser supports country lookup', () => {
    Object.defineProperty(Intl.Locale.prototype, 'getTimeZones', {
      configurable: true,
      value(this: Intl.Locale) {
        return this.region === 'ES' ? ['Europe/Madrid'] : ['Europe/Paris'];
      },
    });

    expect(getCountryTimeZones('ES')).toEqual(['Europe/Madrid']);
    expect(getCountryTimeZones('FR')).toEqual(['Europe/Paris']);
  });

  it('should return no options when no country is selected', () => {
    expect(getCountryTimeZones('')).toEqual([]);
  });

  it('should fall back to all zones and UTC when country lookup is unavailable', () => {
    Reflect.deleteProperty(Intl.Locale.prototype, 'getTimeZones');
    vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['America/New_York', 'Europe/Madrid']);

    expect(getCountryTimeZones('ES')).toEqual(['UTC', 'America/New_York', 'Europe/Madrid']);
  });

  it('should fall back to all zones when the country lookup returns no data', () => {
    Object.defineProperty(Intl.Locale.prototype, 'getTimeZones', {
      configurable: true,
      value() {
        return undefined;
      },
    });
    vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Europe/Madrid']);

    expect(getCountryTimeZones('ES')).toEqual(['UTC', 'Europe/Madrid']);
  });

  it('should include UTC once when the browser already lists it', () => {
    Reflect.deleteProperty(Intl.Locale.prototype, 'getTimeZones');
    vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['UTC', 'Europe/Madrid']);

    expect(getCountryTimeZones('ES')).toEqual(['UTC', 'Europe/Madrid']);
  });
});
