// Provider discovery with PostGIS. All distances are straight-line metres
// from ST_Distance on GEOGRAPHY columns — NOT driving distances.
import { query } from '../config/database.js';

const BEIRUT_TODAY = `(now() AT TIME ZONE 'Asia/Beirut')::date`;

// Weekly hours as JSON + whether the provider works today (Beirut time).
const AVAILABILITY_COLUMNS = `
  (SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'weekday', pa.weekday, 'start', to_char(pa.start_time, 'HH24:MI'), 'end', to_char(pa.end_time, 'HH24:MI'))
          ORDER BY pa.weekday, pa.start_time), '[]')
     FROM provider_availability pa WHERE pa.provider_id = pp.user_id) AS availability,
  (EXISTS (SELECT 1 FROM provider_availability pa
            WHERE pa.provider_id = pp.user_id AND pa.weekday = EXTRACT(dow FROM ${BEIRUT_TODAY}))
   AND NOT EXISTS (SELECT 1 FROM provider_time_off t
            WHERE t.provider_id = pp.user_id AND t.period @> now())) AS available_today`;

const SERVICE_JSON = `jsonb_build_object(
  'subcategory_id', ps.subcategory_id, 'slug', ss.slug, 'name', ss.name, 'category_slug', sc.slug,
  'pricing_type', ps.pricing_type, 'base_price', ps.base_price, 'currency', ps.currency, 'description', ps.description)`;

function escapeLike(text) {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * filters: { lat, lng, radiusM, subcategoryId, categorySlug, q, maxPrice, includeQuote,
 *            minRating, availableOn (YYYY-MM-DD), providerType, sort, limit, offset }
 */
export async function searchProviders(f) {
  const params = [];
  const p = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  const hasPoint = f.lat !== undefined && f.lng !== undefined;
  const point = hasPoint ? `ST_SetSRID(ST_MakePoint(${p(f.lng)}, ${p(f.lat)}), 4326)::geography` : null;

  // Conditions on each offered service (row level)
  const serviceWhere = ['ps.is_active', 'ss.is_active', 'sc.is_active'];
  if (f.subcategoryId) serviceWhere.push(`ps.subcategory_id = ${p(f.subcategoryId)}`);
  if (f.categorySlug) serviceWhere.push(`sc.slug = ${p(f.categorySlug)}`);
  if (f.q) {
    const like = p(`%${escapeLike(f.q)}%`);
    serviceWhere.push(`(ss.name ILIKE ${like} OR sc.name ILIKE ${like} OR pp.display_name ILIKE ${like})`);
  }
  if (f.maxPrice !== undefined) {
    const priceCond = `(ps.pricing_type <> 'quote' AND ps.base_price <= ${p(f.maxPrice)})`;
    serviceWhere.push(f.includeQuote ? `(${priceCond} OR ps.pricing_type = 'quote')` : priceCond);
  }

  // Conditions on the provider
  const providerWhere = [
    'u.is_active',
    `pp.verification_status = 'verified'`,
    'pp.accepts_requests',
  ];
  if (hasPoint) {
    providerWhere.push(`ST_DWithin(pp.base_location, ${point}, ${p(f.radiusM)})`);
    // ...and the provider says they serve this exact point
    providerWhere.push(`EXISTS (SELECT 1 FROM provider_service_areas a
                                 WHERE a.provider_id = pp.user_id AND a.is_active
                                   AND ST_DWithin(a.center, ${point}, a.radius_m))`);
  }
  if (f.minRating !== undefined) providerWhere.push(`pp.rating_count > 0 AND pp.rating_avg >= ${p(f.minRating)}`);
  if (f.providerType) providerWhere.push(`pp.provider_type = ${p(f.providerType)}`);
  if (f.availableOn) {
    const day = p(f.availableOn);
    providerWhere.push(`EXISTS (SELECT 1 FROM provider_availability pa
                                 WHERE pa.provider_id = pp.user_id AND pa.weekday = EXTRACT(dow FROM ${day}::date))`);
    providerWhere.push(`NOT EXISTS (SELECT 1 FROM provider_time_off t
                                     WHERE t.provider_id = pp.user_id
                                       AND t.period && tstzrange((${day}::date)::timestamp AT TIME ZONE 'Asia/Beirut',
                                                                 (${day}::date + 1)::timestamp AT TIME ZONE 'Asia/Beirut'))`);
  }

  const order = {
    distance: hasPoint ? 'distance_m ASC NULLS LAST, rating_avg DESC' : 'rating_avg DESC, rating_count DESC',
    rating: 'rating_avg DESC, rating_count DESC',
    price: 'min_price ASC NULLS LAST, rating_avg DESC',
  }[f.sort ?? 'distance'];

  const sql = `
    WITH matches AS (
      SELECT pp.user_id,
             jsonb_agg(${SERVICE_JSON} ORDER BY ps.base_price NULLS LAST) AS services,
             min(ps.base_price) FILTER (WHERE ps.pricing_type <> 'quote') AS min_price
        FROM provider_profiles pp
        JOIN users u ON u.id = pp.user_id
        JOIN provider_services ps ON ps.provider_id = pp.user_id
        JOIN service_subcategories ss ON ss.id = ps.subcategory_id
        JOIN service_categories sc ON sc.id = ss.category_id
       WHERE ${providerWhere.join('\n         AND ')}
         AND ${serviceWhere.join('\n         AND ')}
       GROUP BY pp.user_id
    )
    SELECT u.id, u.full_name, u.is_sample,
           pp.display_name, pp.provider_type, pp.base_city, pp.years_experience,
           pp.rating_avg, pp.rating_count,
           ST_Y(pp.base_location::geometry) AS lat, ST_X(pp.base_location::geometry) AS lng,
           ${hasPoint ? `ST_Distance(pp.base_location, ${point})` : 'NULL::float8'} AS distance_m,
           m.services, m.services -> 0 AS service, m.min_price,
           ${AVAILABILITY_COLUMNS},
           count(*) OVER () AS total
      FROM matches m
      JOIN provider_profiles pp ON pp.user_id = m.user_id
      JOIN users u ON u.id = pp.user_id
     ORDER BY ${order}, u.id
     LIMIT ${p(f.limit ?? 20)} OFFSET ${p(f.offset ?? 0)}`;

  const { rows } = await query(sql, params);
  return { rows, total: rows[0]?.total ?? 0 };
}

export async function listFeatured(limit = 6) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.is_sample,
            pp.display_name, pp.provider_type, pp.base_city, pp.years_experience,
            pp.rating_avg, pp.rating_count,
            ST_Y(pp.base_location::geometry) AS lat, ST_X(pp.base_location::geometry) AS lng,
            NULL::float8 AS distance_m,
            s.services, s.services -> 0 AS service,
            ${AVAILABILITY_COLUMNS}
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       JOIN LATERAL (
         SELECT jsonb_agg(${SERVICE_JSON} ORDER BY ps.base_price NULLS LAST) AS services
           FROM provider_services ps
           JOIN service_subcategories ss ON ss.id = ps.subcategory_id AND ss.is_active
           JOIN service_categories sc ON sc.id = ss.category_id AND sc.is_active
          WHERE ps.provider_id = pp.user_id AND ps.is_active
       ) s ON s.services IS NOT NULL
      WHERE u.is_active AND pp.verification_status = 'verified' AND pp.accepts_requests
      ORDER BY pp.rating_avg * ln(pp.rating_count + 2) DESC, pp.rating_count DESC, u.id
      LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function findPublicProfile(id, point) {
  const params = [id];
  let distance = 'NULL::float8';
  if (point) {
    params.push(point.lng, point.lat);
    distance = `ST_Distance(pp.base_location, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography)`;
  }
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.is_sample, u.created_at,
            pp.display_name, pp.provider_type, pp.base_city, pp.years_experience, pp.bio,
            pp.rating_avg, pp.rating_count,
            ST_Y(pp.base_location::geometry) AS lat, ST_X(pp.base_location::geometry) AS lng,
            ${distance} AS distance_m,
            (SELECT jsonb_agg(${SERVICE_JSON} ORDER BY sc.sort_order, ss.sort_order)
               FROM provider_services ps
               JOIN service_subcategories ss ON ss.id = ps.subcategory_id AND ss.is_active
               JOIN service_categories sc ON sc.id = ss.category_id AND sc.is_active
              WHERE ps.provider_id = pp.user_id AND ps.is_active) AS services,
            (SELECT jsonb_agg(jsonb_build_object('label', a.label, 'radius_m', a.radius_m,
                     'lat', ST_Y(a.center::geometry), 'lng', ST_X(a.center::geometry)))
               FROM provider_service_areas a WHERE a.provider_id = pp.user_id AND a.is_active) AS service_areas,
            ${AVAILABILITY_COLUMNS}
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
      WHERE pp.user_id = $1 AND u.is_active AND pp.verification_status = 'verified'`,
    params,
  );
  return rows[0] ?? null;
}

export async function listReviews(providerId, limit = 10) {
  const { rows } = await query(
    `SELECT r.id, r.rating, r.comment, r.provider_reply, r.created_at,
            split_part(u.full_name, ' ', 1) AS reviewer_first_name, u.is_sample AS reviewer_is_sample,
            ss.name AS service_name
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       JOIN bookings b ON b.id = r.booking_id
       JOIN service_requests sr ON sr.id = b.request_id
       JOIN service_subcategories ss ON ss.id = sr.subcategory_id
      WHERE r.provider_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2`,
    [providerId, limit],
  );
  return rows;
}

// Used when a request names specific providers: are they bookable for this service?
export async function findBookableForService(client, providerIds, subcategoryId, point) {
  const { rows } = await client.query(
    `SELECT pp.user_id AS provider_id,
            ST_Distance(pp.base_location, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography) AS distance_m
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       JOIN provider_services ps ON ps.provider_id = pp.user_id AND ps.subcategory_id = $2 AND ps.is_active
      WHERE pp.user_id = ANY($1::bigint[])
        AND u.is_active AND pp.verification_status = 'verified' AND pp.accepts_requests`,
    [providerIds, subcategoryId, point.lng, point.lat],
  );
  return rows;
}

// Used when a request is sent to "matching providers near me".
export async function findMatchesForRequest(client, subcategoryId, point, limit = 10) {
  const { rows } = await client.query(
    `SELECT pp.user_id AS provider_id,
            ST_Distance(pp.base_location, pt.g) AS distance_m
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       JOIN provider_services ps ON ps.provider_id = pp.user_id AND ps.subcategory_id = $1 AND ps.is_active
       CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography AS g) pt
      WHERE u.is_active AND pp.verification_status = 'verified' AND pp.accepts_requests
        AND EXISTS (SELECT 1 FROM provider_service_areas a
                     WHERE a.provider_id = pp.user_id AND a.is_active AND ST_DWithin(a.center, pt.g, a.radius_m))
      ORDER BY distance_m
      LIMIT $4`,
    [subcategoryId, point.lng, point.lat, limit],
  );
  return rows;
}
