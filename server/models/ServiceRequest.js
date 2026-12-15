export class ServiceRequest {
  static fromRow(r) {
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      status: r.status,
      service: { id: r.subcategory_id, slug: r.subcategory_slug, name: r.subcategory_name, categoryName: r.category_name },
      location: {
        lat: Number(r.lat),
        lng: Number(r.lng),
        label: r.location_label,
        address: r.location_address ?? null,
        placeId: r.location_place_id ?? null,
      },
      preferredStart: r.preferred_start,
      preferredEnd: r.preferred_end,
      isFlexible: r.is_flexible,
      budgetMax: r.budget_max === null ? null : Number(r.budget_max),
      currency: r.currency,
      createdAt: r.created_at,
      recipients: (r.recipients ?? []).map((x) => ({
        providerId: x.provider_id,
        displayName: x.display_name,
        isSample: x.is_sample,
        status: x.status,
        distanceMeters: x.distance_m,
      })),
    };
  }
}
