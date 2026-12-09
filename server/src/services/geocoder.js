import {
  ALL_LOCATIONS,
  findNearestLocation,
  searchWorldLocations,
} from '../data/chinaLocations.js';

function normalizeLng(lng) {
  let n = ((lng + 180) % 360 + 360) % 360 - 180;
  if (n === -180 && lng > 0) n = 180;
  return n;
}

// Clean Nominatim bilingual/traditional variants like "法国;法國" or "东京都/東京都"
function cleanPlaceLabel(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  return s.split(/[;；/]/)[0].trim();
}

const MUNICIPALITIES = ['北京市', '上海市', '天津市', '重庆市'];
const SEARCH_CACHE = new Map();
const REVERSE_CACHE = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;

function getCache(cache, key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function setCache(cache, key, data) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { ts: Date.now(), data });
}

async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// GCJ-02 -> WGS-84 & WGS-84 -> GCJ-02 (used when optional AMAP_KEY is set)
const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}
function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}
function transformLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}
function wgs84ToGcj02(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat];
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}
function gcj02ToWgs84(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat];
  const [gLng, gLat] = wgs84ToGcj02(lng, lat);
  return [lng * 2 - gLng, lat * 2 - gLat];
}

function findLandmarkForCity(cityName, lng, lat) {
  if (cityName) {
    const clean = cityName.replace(/市|自治州|地区/g, '');
    const exact = ALL_LOCATIONS.find(
      (c) => c.city === cityName || c.city.replace(/市|自治州|地区/g, '') === clean
    );
    if (exact) return exact.landmark;
  }
  if (typeof lng === 'number' && typeof lat === 'number') {
    const nearest = findNearestLocation(lng, lat, 1.5);
    if (nearest) return nearest.landmark;
  }
  return cityName || '城市地标';
}

function normalizeMunicipality(province, city, district) {
  const p = (province || '').trim();
  let c = (city || '').trim();
  let d = (district || '').trim();
  const muni = MUNICIPALITIES.find((m) => p === m || p === m.slice(0, 2) || c === m);
  if (muni) {
    if (c && c !== muni && !d) {
      d = c;
    }
    return { province: muni.slice(0, 2), city: muni, district: d };
  }
  return {
    province: p || '',
    city: c || p || '未知城市',
    district: d === c ? '' : d,
  };
}

function inferPlaceType(name, hintType = '') {
  const n = (name || '').trim();
  if (hintType === 'StreetName' || hintType === 'highway' || hintType === 'road') return 'street';
  if (/村$|屯$|庄$|寨$|坪$|湾$|社区$/.test(n) || hintType === 'village' || hintType === 'hamlet') {
    return 'village';
  }
  if (/(路|街|巷|胡同|弄|大道|桥)$/.test(n) && !/街道$/.test(n)) {
    return 'street';
  }
  if (/(镇|乡|街道|苏木|林场|农场|古镇)$/.test(n) || hintType === 'town' || hintType === 'suburb') {
    return 'town';
  }
  if (/(区|县|旗)$/.test(n) || hintType === 'district' || hintType === 'county') {
    return 'district';
  }
  if (/(市|自治州|地区|盟)$/.test(n) || hintType === 'city') {
    return 'city';
  }
  return hintType === 'poi' ? 'poi' : 'town';
}

function buildDisplayPlaceName(city, district, town, fallbackName) {
  const parts = [];
  if (city) parts.push(city);
  if (district && district !== city && !town.includes(district)) parts.push(district);
  if (town && town !== city && town !== district) parts.push(town);
  if (parts.length === 0 && fallbackName) return fallbackName;
  return parts.join('·');
}

// 1. Optional AMap Web Service POI Search (activated automatically if process.env.AMAP_KEY is set)
async function searchViaAmap(q) {
  const key = process.env.AMAP_KEY;
  if (!key) return [];
  const url = `https://restapi.amap.com/v3/place/text?key=${encodeURIComponent(key)}&keywords=${encodeURIComponent(
    q
  )}&offset=10&page=1&extensions=base`;
  const data = await fetchJsonWithTimeout(url, {}, 4000);
  if (data.status !== '1' || !Array.isArray(data.pois)) return [];
  return data.pois
    .map((p) => {
      const [gLng, gLat] = String(p.location || '').split(',').map(Number);
      if (Number.isNaN(gLng) || Number.isNaN(gLat)) return null;
      const [lng, lat] = gcj02ToWgs84(gLng, gLat);
      const norm = normalizeMunicipality(p.pname, p.cityname, p.adname);
      const town = String(p.name || '').trim();
      const address = [p.pname, p.cityname, p.adname, p.address, p.name]
        .filter((v) => typeof v === 'string' && v.trim())
        .join('');
      return {
        type: inferPlaceType(town, 'poi'),
        province: norm.province,
        city: norm.city,
        district: norm.district,
        town,
        address,
        placeName: buildDisplayPlaceName(norm.city, norm.district, town, town),
        landmark: findLandmarkForCity(norm.city, lng, lat),
        lng: Number(lng.toFixed(6)),
        lat: Number(lat.toFixed(6)),
        source: 'amap',
      };
    })
    .filter(Boolean);
}

// 2. ArcGIS World Geocoder (Zero-key, global coverage: countries, cities, districts, towns, villages, streets & POIs)
async function searchViaArcGIS(q) {
  const url =
    'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
    `?f=json&singleLine=${encodeURIComponent(q)}&langCode=zh-CN&maxLocations=10` +
    '&outFields=PlaceName,Place_addr,Region,Subregion,City,District,Match_addr,Addr_type,StName,CountryCode,CntryName';
  const data = await fetchJsonWithTimeout(url, {}, 4800);
  if (!Array.isArray(data.candidates)) return [];

  const results = [];
  for (const c of data.candidates) {
    if (!c.location || c.score < 58) continue;
    const lng = normalizeLng(Number(c.location.x));
    const lat = Number(c.location.y);
    if (Number.isNaN(lng) || Number.isNaN(lat)) continue;
    const a = c.attributes || {};
    const isChina = a.CountryCode === 'CHN' || a.CountryCode === 'HKG' || a.CountryCode === 'MAC' || a.CountryCode === 'TWN';

    let province = '';
    let city = '';
    let district = '';

    if (isChina) {
      let rawCity = a.City || '';
      let rawDistrict = a.District || '';
      if (a.Subregion && !rawDistrict && rawCity && rawCity !== a.Subregion) {
        rawDistrict = rawCity;
        rawCity = a.Subregion;
      }
      const norm = normalizeMunicipality(a.Region, rawCity, rawDistrict);
      province = norm.province;
      city = norm.city;
      district = norm.district;
    } else {
      province = (a.CntryName || a.Region || '').trim();
      city = (a.City || a.Subregion || a.Region || a.CntryName || '').trim() || '未知城市';
      district = (a.District || '').trim();
      if (district === city) district = '';
    }

    const specific = (a.StName || a.PlaceName || '').trim();
    const isSameAsCity = specific === city || specific === city.replace(/市|自治州|地区/g, '');
    const isSameAsDistrict = Boolean(specific && specific === district);
    const town = isSameAsCity ? '' : specific;
    const type = inferPlaceType(specific || district || city, a.Addr_type || '');

    const fullAddress = (a.Place_addr || a.Match_addr || c.address || '').trim();
    const placeName = town
      ? buildDisplayPlaceName(city, isSameAsDistrict ? '' : district, town, fullAddress)
      : district
        ? `${city}·${district}`
        : `${city}·${findLandmarkForCity(city, lng, lat)}`;

    results.push({
      type: town ? type : district ? 'district' : 'city',
      province,
      city,
      district,
      town: town || (district && !isSameAsCity ? district : ''),
      address: fullAddress,
      placeName,
      landmark: findLandmarkForCity(city, lng, lat),
      lng: Number(lng.toFixed(6)),
      lat: Number(lat.toFixed(6)),
      source: 'arcgis',
    });
  }
  return results;
}

// 3. OpenStreetMap Nominatim (Zero-key, global roads, streets, villages, towns, cities & POIs)
async function searchViaNominatim(q) {
  const url =
    'https://nominatim.openstreetmap.org/search' +
    `?format=json&addressdetails=1&accept-language=zh-CN&limit=8&q=${encodeURIComponent(q)}`;
  const data = await fetchJsonWithTimeout(
    url,
    { headers: { 'User-Agent': 'StarryMemoryMap/1.0 (https://localhost)' } },
    4800
  );
  if (!Array.isArray(data)) return [];

  const results = [];
  for (const item of data) {
    const lng = normalizeLng(Number(item.lon));
    const lat = Number(item.lat);
    if (Number.isNaN(lng) || Number.isNaN(lat)) continue;
    const addr = item.address || {};
    const isChina = addr.country_code === 'cn' || addr.country_code === 'hk' || addr.country_code === 'mo' || addr.country_code === 'tw';

    const dispParts = String(item.display_name || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{4,6}$/.test(s));

    let province = '';
    let city = '';
    let district = '';
    let address = '';

    if (isChina) {
      const cnParts = dispParts.filter((s) => s !== '中国');
      const reversed = [...cnParts].reverse();
      const rawProvince = addr.state || addr.province || '';
      let rawCity = addr.city || addr.prefecture || addr.state_district || '';
      let rawDistrict = addr.county || addr.city_district || addr.borough || '';

      if (/(区|县)$/.test(rawCity) && !rawDistrict) {
        rawDistrict = rawCity;
        const cityFromDisp = reversed.find((p) => /(市|自治州|地区|盟)$/.test(p) && p !== rawProvince);
        rawCity = cityFromDisp || rawProvince;
      }

      const norm = normalizeMunicipality(rawProvince, rawCity, rawDistrict);
      province = norm.province;
      city = norm.city;
      district = norm.district;
      address = reversed.join('');
    } else {
      province = cleanPlaceLabel(addr.country || addr.state || '');
      city = cleanPlaceLabel(
        addr.city ||
        addr.town ||
        addr.municipality ||
        addr.state_district ||
        addr.county ||
        addr.state ||
        addr.country ||
        ''
      ) || '未知城市';
      district = cleanPlaceLabel(addr.city_district || addr.borough || addr.suburb || '');
      if (district === city) district = '';
      address = [...dispParts].reverse().map(cleanPlaceLabel).filter(Boolean).join(' · ');
    }

    const specific = cleanPlaceLabel(
      item.name ||
      addr.road ||
      addr.village ||
      addr.hamlet ||
      addr.suburb ||
      addr.town ||
      addr.neighbourhood ||
      ''
    );

    const town =
      specific && specific !== city && specific !== province ? specific.trim() : '';
    const type = inferPlaceType(
      town || district || city,
      item.class === 'highway' ? 'highway' : item.type || ''
    );

    const placeName = town
      ? buildDisplayPlaceName(city, district, town, address)
      : district
        ? `${city}·${district}`
        : `${city}·${findLandmarkForCity(city, lng, lat)}`;

    results.push({
      type: town ? type : district ? 'district' : 'city',
      province,
      city,
      district,
      town,
      address: address || placeName,
      placeName,
      landmark: findLandmarkForCity(city, lng, lat),
      lng: Number(lng.toFixed(6)),
      lat: Number(lat.toFixed(6)),
      source: 'osm',
    });
  }
  return results;
}

function dedupeLocations(list) {
  const seen = [];
  for (const item of list) {
    if (!item || Number.isNaN(item.lng) || Number.isNaN(item.lat)) continue;
    const keyName = `${item.city}|${item.town || item.district || ''}`.replace(/\s+/g, '');
    const duplicate = seen.find((existing) => {
      const exKey = `${existing.city}|${existing.town || existing.district || ''}`.replace(/\s+/g, '');
      const distSq = Math.pow(existing.lng - item.lng, 2) + Math.pow(existing.lat - item.lat, 2);
      if (exKey === keyName && distSq < 0.01) return true; // ~10km same name
      if (distSq < 0.000008 && existing.town === item.town) return true; // ~300m same spot
      return false;
    });
    if (!duplicate) seen.push(item);
  }
  return seen.slice(0, 15);
}

/**
 * Real global location search supporting countries, provinces/states, cities, districts, towns, villages, streets & POIs.
 */
export async function searchRealWorldLocations(rawQuery) {
  const q = String(rawQuery || '').trim();
  const localHits = searchWorldLocations(q).map((loc) => ({
    ...loc,
    district: '',
    address: `${loc.province} ${loc.city}${loc.town ? ` ${loc.town}` : ''}`,
    source: 'builtin',
  }));

  if (!q) {
    return localHits;
  }

  const cacheKey = q.toLowerCase();
  const cached = getCache(SEARCH_CACHE, cacheKey);
  if (cached) return cached;

  const tasks = [];
  if (process.env.AMAP_KEY) {
    tasks.push(searchViaAmap(q));
  }
  tasks.push(searchViaArcGIS(q));
  tasks.push(searchViaNominatim(q));

  const settled = await Promise.allSettled(tasks);
  const online = [];
  for (const r of settled) {
    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
      online.push(...r.value);
    }
  }

  // Prioritize strong built-in landmark hits when query explicitly matches them, blended with online global results
  const exactBuiltins = localHits.filter((loc) => {
    const ql = q.toLowerCase();
    return (
      loc.placeName.replace(/·/g, '').toLowerCase() === ql ||
      (ql.includes(loc.city.toLowerCase()) && loc.landmark && ql.includes(loc.landmark.toLowerCase())) ||
      (ql.includes(loc.city.toLowerCase()) && loc.town && ql.includes(loc.town.split('·')[0].toLowerCase()))
    );
  });
  const merged = dedupeLocations([...exactBuiltins, ...online, ...localHits]);
  setCache(SEARCH_CACHE, cacheKey, merged);
  return merged;
}

export const searchRealChinaLocations = searchRealWorldLocations;

async function reverseViaArcGIS(lng, lat) {
  const url =
    'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode' +
    `?f=json&langCode=zh-CN&location=${lng.toFixed(6)},${lat.toFixed(6)}`;
  const data = await fetchJsonWithTimeout(url, {}, 4200);
  const a = data?.address;
  if (!a) return null;
  if (
    a.Addr_type === 'Ocean' ||
    String(a.LongLabel || '').toLowerCase() === 'world ocean' ||
    (!a.City && !a.Subregion && !a.Region && !a.CntryName)
  ) {
    return null;
  }
  const isChina = a.CountryCode === 'CHN' || a.CountryCode === 'HKG' || a.CountryCode === 'MAC' || a.CountryCode === 'TWN';
  let province = '';
  let city = '';
  let district = '';
  if (isChina) {
    const norm = normalizeMunicipality(a.Region, a.City || a.Subregion, a.District);
    province = norm.province;
    city = norm.city;
    district = norm.district;
  } else {
    province = (a.CntryName || a.Region || '').trim();
    city = (a.City || a.Subregion || a.Region || a.CntryName || '').trim() || '未知城市';
    district = (a.District || '').trim();
    if (district === city) district = '';
  }
  const town = [a.Neighborhood, a.Address]
    .filter((v) => v && v !== city && v !== district)
    .join('·')
    .trim();
  const nearest = findNearestLocation(lng, lat, 1.5);
  return {
    province: province || nearest?.province || '世界',
    city: city || nearest?.city || '星空坐标',
    district,
    town: town || district || '',
    address: a.LongLabel || a.Match_addr || `${province} ${city}`,
    landmark: findLandmarkForCity(city, lng, lat),
    lng,
    lat,
    towns: nearest?.towns || [],
    source: 'arcgis',
  };
}

/**
 * Real global reverse geocoding from WGS-84 (lng, lat) to exact country/province/city/district/town/village/street.
 */
export async function reverseGeocodeWorld(rawLng, lat) {
  const lng = normalizeLng(rawLng);
  const key = `${lng.toFixed(4)},${lat.toFixed(4)}`;
  const cached = getCache(REVERSE_CACHE, key);
  if (cached) return cached;

  const nearestFallback = findNearestLocation(lng, lat, 4);

  // Try optional AMap Regeo first if AMAP_KEY exists and coordinate is inside China
  if (process.env.AMAP_KEY && !outOfChina(lng, lat)) {
    try {
      const [gLng, gLat] = wgs84ToGcj02(lng, lat);
      const url = `https://restapi.amap.com/v3/geocode/regeo?key=${encodeURIComponent(
        process.env.AMAP_KEY
      )}&location=${gLng.toFixed(6)},${gLat.toFixed(6)}&extensions=base`;
      const data = await fetchJsonWithTimeout(url, {}, 3800);
      if (data.status === '1' && data.regeocode?.addressComponent) {
        const ac = data.regeocode.addressComponent;
        const norm = normalizeMunicipality(
          ac.province,
          typeof ac.city === 'string' ? ac.city : ac.province,
          typeof ac.district === 'string' ? ac.district : ''
        );
        const street = ac.streetNumber?.street || '';
        const township = typeof ac.township === 'string' ? ac.township : '';
        const town = [township, street].filter(Boolean).join('·') || norm.district || '';
        const result = {
          province: norm.province || nearestFallback?.province || '中国',
          city: norm.city || nearestFallback?.city || '旅途足迹',
          district: norm.district,
          town,
          address: data.regeocode.formatted_address || '',
          landmark: findLandmarkForCity(norm.city, lng, lat),
          lng,
          lat,
          towns: nearestFallback?.towns || [],
          source: 'amap',
        };
        setCache(REVERSE_CACHE, key, result);
        return result;
      }
    } catch {
      // fall through to Nominatim
    }
  }

  // Default zero-key global reverse geocoding via OpenStreetMap Nominatim (zoom=18 street/village precision)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=zh-CN&zoom=18&lat=${lat}&lon=${lng}`;
    const data = await fetchJsonWithTimeout(
      url,
      { headers: { 'User-Agent': 'StarryMemoryMap/1.0 (https://localhost)' } },
      4500
    );
    if (data && data.address) {
      const addr = data.address;
      const isChina = addr.country_code === 'cn' || addr.country_code === 'hk' || addr.country_code === 'mo' || addr.country_code === 'tw';
      const dispParts = String(data.display_name || '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && !/^\d{4,6}$/.test(s));

      let province = '';
      let city = '';
      let district = '';
      let address = '';

      if (isChina) {
        const cnParts = dispParts.filter((s) => s !== '中国');
        const reversed = [...cnParts].reverse();
        const rawProvince = addr.state || addr.province || nearestFallback?.province || '';
        let rawCity = addr.city || addr.prefecture || addr.state_district || '';
        let rawDistrict = addr.county || addr.city_district || addr.borough || '';

        if (/(区|县)$/.test(rawCity) && !rawDistrict) {
          rawDistrict = rawCity;
          const cityFromDisp = reversed.find((p) => /(市|自治州|地区|盟)$/.test(p) && p !== rawProvince);
          rawCity = cityFromDisp || nearestFallback?.city || rawProvince;
        }

        const norm = normalizeMunicipality(rawProvince, rawCity || nearestFallback?.city || '', rawDistrict);
        province = norm.province;
        city = norm.city;
        district = norm.district;
        address = reversed.join('');
      } else {
        province = cleanPlaceLabel(addr.country || addr.state || nearestFallback?.province || '');
        city = cleanPlaceLabel(
          addr.city ||
          addr.town ||
          addr.municipality ||
          addr.state_district ||
          addr.county ||
          addr.state ||
          addr.country ||
          nearestFallback?.city ||
          '星空坐标'
        );
        district = cleanPlaceLabel(addr.city_district || addr.borough || addr.suburb || '');
        if (district === city) district = '';
        address = [...dispParts].reverse().map(cleanPlaceLabel).filter(Boolean).join(' · ');
      }

      const township = cleanPlaceLabel(addr.town || addr.suburb || addr.quarter || addr.village || addr.hamlet || '');
      const detail = cleanPlaceLabel(
        addr.village && addr.village !== township
          ? addr.village
          : addr.hamlet && addr.hamlet !== township
            ? addr.hamlet
            : addr.road || addr.neighbourhood || data.name || ''
      );
      const townParts = [township, detail].filter(
        (v, idx, arr) => v && v !== city && v !== district && v !== province && arr.indexOf(v) === idx
      );
      const town = townParts.join('·') || district || '';

      const result = {
        province: province || '世界',
        city: city || '星空坐标',
        district,
        town,
        address,
        landmark: findLandmarkForCity(city, lng, lat),
        lng,
        lat,
        towns: nearestFallback?.towns || [],
        source: 'osm',
      };
      setCache(REVERSE_CACHE, key, result);
      return result;
    }
  } catch {
    // fall through to ArcGIS reverse geocoder
  }

  // Fallback global reverse geocoding via ArcGIS World GeocodeServer
  try {
    const arcResult = await reverseViaArcGIS(lng, lat);
    if (arcResult) {
      setCache(REVERSE_CACHE, key, arcResult);
      return arcResult;
    }
  } catch {
    // fallback below
  }

  if (nearestFallback) {
    return {
      province: nearestFallback.province,
      city: nearestFallback.city,
      district: '',
      town: '',
      address: `${nearestFallback.province} ${nearestFallback.city}`,
      landmark: nearestFallback.landmark,
      lng,
      lat,
      towns: nearestFallback.towns || [],
      source: 'builtin',
    };
  }

  const latLabel = `${lat >= 0 ? 'N' : 'S'} ${Math.abs(lat).toFixed(3)}°`;
  const lngLabel = `${lng >= 0 ? 'E' : 'W'} ${Math.abs(lng).toFixed(3)}°`;
  return {
    province: '世界星海',
    city: '星海坐标',
    district: '',
    town: '',
    address: `${latLabel}, ${lngLabel}`,
    landmark: `${latLabel} ${lngLabel}`,
    lng,
    lat,
    towns: [],
    source: 'ocean',
  };
}

export const reverseGeocodeChina = reverseGeocodeWorld;
