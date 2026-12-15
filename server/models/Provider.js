// Provider rows as the website shows them. Distances are straight-line
// ("as the crow flies"), never driving distances.
const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

function mapService(s) {
  return {
    subcategoryId: s.subcategory_id,
    slug: s.slug,
    name: s.name,
    categorySlug: s.category_slug,
    pricingType: s.pricing_type,
    basePrice: toNumber(s.base_price),
    currency: s.currency,
    description: s.description ?? null,
  };
}

export class Provider {
  static fromSearchRow(row) {
    return {
      id: row.id,
      fullName: row.full_name,
      displayName: row.display_name,
      providerType: row.provider_type,
      isSample: row.is_sample,
      city: row.base_city,
      yearsExperience: row.years_experience,
      rating: { average: toNumber(row.rating_avg), count: row.rating_count },
      distanceMeters: row.distance_m === null ? null : Math.round(row.distance_m),
      service: row.service ? mapService(row.service) : null,
      services: (row.services ?? []).map(mapService),
      availability: row.availability ?? [],
      availableToday: row.available_today ?? false,
      location: row.lat === null ? null : { lat: Number(row.lat), lng: Number(row.lng) },
    };
  }

  static fromProfileRow(row) {
    return {
      ...Provider.fromSearchRow(row),
      bio: row.bio,
      memberSince: row.created_at,
      serviceAreas: (row.service_areas ?? []).map((a) => ({
        label: a.label,
        radiusMeters: a.radius_m,
        center: { lat: Number(a.lat), lng: Number(a.lng) },
      })),
    };
  }
}
