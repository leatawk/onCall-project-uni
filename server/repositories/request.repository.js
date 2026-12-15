import { query } from '../config/database.js';

export async function insertRequest(client, r) {
  const { rows } = await client.query(
    `INSERT INTO service_requests (customer_id, subcategory_id, title, description, address_id,
                                   location, location_label, preferred_start, preferred_end,
                                   is_flexible, budget_max, currency, status, expires_at,
                                   location_address, location_place_id)
     VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, $8, $9, $10,
             $11, $12, $13, 'open', now() + interval '14 days', $14, $15)
     RETURNING id`,
    [r.customerId, r.subcategoryId, r.title, r.description, r.addressId ?? null, r.lng, r.lat,
      r.locationLabel ?? null, r.preferredStart ?? null, r.preferredEnd ?? null, r.isFlexible ?? false,
      r.budgetMax ?? null, r.currency ?? 'USD', r.locationAddress ?? null, r.locationPlaceId ?? null],
  );
  return rows[0].id;
}

export async function insertRecipients(client, requestId, recipients) {
  for (const x of recipients) {
    await client.query(
      `INSERT INTO request_recipients (request_id, provider_id, distance_m) VALUES ($1, $2, $3)`,
      [requestId, x.provider_id, Math.round(x.distance_m)],
    );
  }
}

const DETAIL = `
  SELECT sr.*, ST_Y(sr.location::geometry) AS lat, ST_X(sr.location::geometry) AS lng,
         ss.slug AS subcategory_slug, ss.name AS subcategory_name, sc.name AS category_name,
         (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'provider_id', rr.provider_id, 'display_name', pp.display_name, 'is_sample', u.is_sample,
                   'status', rr.status, 'distance_m', rr.distance_m) ORDER BY rr.distance_m), '[]')
            FROM request_recipients rr
            JOIN provider_profiles pp ON pp.user_id = rr.provider_id
            JOIN users u ON u.id = rr.provider_id
           WHERE rr.request_id = sr.id) AS recipients
    FROM service_requests sr
    JOIN service_subcategories ss ON ss.id = sr.subcategory_id
    JOIN service_categories sc ON sc.id = ss.category_id`;

export async function findForCustomer(requestId, customerId) {
  const { rows } = await query(`${DETAIL} WHERE sr.id = $1 AND sr.customer_id = $2`, [requestId, customerId]);
  return rows[0] ?? null;
}

export async function listForCustomer(customerId) {
  const { rows } = await query(`${DETAIL} WHERE sr.customer_id = $1 ORDER BY sr.created_at DESC LIMIT 50`, [
    customerId,
  ]);
  return rows;
}
