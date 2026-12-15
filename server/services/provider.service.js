import * as providers from '../repositories/provider.repository.js';
import * as catalogue from '../repositories/catalogue.repository.js';
import { Provider } from '../models/Provider.js';
import { HttpError } from '../utils/httpError.js';

export async function search(filters) {
  let service = null;
  if (filters.service) {
    service = await catalogue.findSubcategoryBySlug(filters.service);
    if (!service) throw new HttpError(404, 'This service does not exist.');
  }
  const { rows, total } = await providers.searchProviders({ ...filters, subcategoryId: service?.id });
  return {
    service: service && {
      id: service.id,
      slug: service.slug,
      name: service.name,
      description: service.description,
      categorySlug: service.category_slug,
      categoryName: service.category_name,
    },
    total,
    providers: rows.map(Provider.fromSearchRow),
  };
}

export async function featured() {
  return (await providers.listFeatured(6)).map(Provider.fromSearchRow);
}

export async function profile(id, point) {
  const row = await providers.findPublicProfile(id, point);
  if (!row) throw new HttpError(404, 'This professional does not exist or is not verified yet.');
  const reviews = await providers.listReviews(id, 10);
  return {
    ...Provider.fromProfileRow(row),
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      providerReply: r.provider_reply,
      createdAt: r.created_at,
      reviewerName: r.reviewer_first_name,
      reviewerIsSample: r.reviewer_is_sample,
      serviceName: r.service_name,
    })),
  };
}
