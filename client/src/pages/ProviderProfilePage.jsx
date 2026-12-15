import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, BadgeCheck, Building2, Briefcase, Clock, Star } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchProvider } from '../api/providers.api.js'
import Avatar from '../components/ui/Avatar.jsx'
import RatingStars from '../components/ui/RatingStars.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import ServiceAreaMap from '../components/map/ServiceAreaMap.jsx'
import { formatAvailability, formatDate, formatDistance, formatServicePrice, groupAvailability, yearsLabel } from '../utils/format.js'

// For businesses, show the contact person only when it is a different name.
function contactName(p) {
  const name = p.fullName.replace(/^Sample\s+/, '')
  return name && name !== p.displayName ? name : null
}

export default function ProviderProfilePage() {
  const { id } = useParams()
  const { location } = useSearchLocation()
  const { data, error, loading } = useApi((signal) => fetchProvider(id, location, signal), [id, location?.lat, location?.lng])
  const p = data?.provider
  const navigate = useNavigate()
  // Back to the previous page when there is one in this site; a shared link opens with nowhere to go back to.
  const goBack = (e) => {
    e.preventDefault()
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/search')
  }
  const mainService = p?.services?.[0]
  const requestHref = p ? `/request/new?provider=${p.id}${mainService ? `&service=${mainService.slug}` : ''}` : '#'

  return (
    <main className="page">
      <div className="container">
        <a href="/search" className="back-link" onClick={goBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </a>
        <ErrorMessage error={error} />
        {loading && <Loading label="Loading profile" />}

        {p && (
          <div className="profile-layout">
            <div className="profile-main">
              <header className="profile-header">
                <Avatar name={p.displayName} id={p.id} size="xl" />
                <div>
                  <h1 className="page-title">
                    {p.displayName} {p.isSample && <SampleBadge />}
                  </h1>
                  <p className="profile-sub">
                    {p.providerType === 'business' ? (
                      <span className="inline-icon"><Building2 size={15} aria-hidden="true" /> Business{contactName(p) && `, contact person ${contactName(p)}`}</span>
                    ) : (
                      <span className="inline-icon"><BadgeCheck size={15} aria-hidden="true" /> Verified professional</span>
                    )}
                  </p>
                  <ul className="profile-facts">
                    <li><RatingStars average={p.rating.average} count={p.rating.count} /></li>
                    <li className="inline-icon">
                      <MapPin size={15} aria-hidden="true" /> {p.city}
                      {p.distanceMeters !== null && (
                        <span className="muted" title="Straight-line distance, not driving distance">, {formatDistance(p.distanceMeters)}</span>
                      )}
                    </li>
                    <li className={`inline-icon profile-availability ${p.availableToday ? 'is-today' : ''}`}>
                      <Clock size={15} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}
                    </li>
                    {p.yearsExperience !== null && (
                      <li className="inline-icon"><Briefcase size={15} aria-hidden="true" /> {yearsLabel(p.yearsExperience)}</li>
                    )}
                  </ul>
                </div>
              </header>

              {p.bio && (
                <section className="profile-section" aria-labelledby="about-title">
                  <h2 id="about-title" className="subsection-title">About</h2>
                  <p className="prose">{p.bio}</p>
                </section>
              )}

              <section className="profile-section" aria-labelledby="services-title">
                <h2 id="services-title" className="subsection-title">Services and prices</h2>
                <ul className="service-price-list">
                  {(p.services ?? []).map((s) => (
                    <li key={s.slug}>
                      <div>
                        <h3>{s.name}</h3>
                        <p className="muted">{formatServicePrice(s)}</p>
                      </div>
                      <Link to={`/request/new?provider=${p.id}&service=${s.slug}`} className="button button-primary button-small">
                        Request service
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="footnote">Final prices are confirmed in a quotation before you book. Payment is in cash.</p>
              </section>

              <section className="profile-section" aria-labelledby="reviews-title">
                <h2 id="reviews-title" className="subsection-title">
                  Reviews {p.rating.count > 0 && <span className="muted">({p.rating.count})</span>}
                </h2>
                {p.reviews.length === 0 ? (
                  <EmptyState icon={Star} title="No reviews yet">
                    Reviews appear after customers complete a booking with this professional.
                  </EmptyState>
                ) : (
                  <ul className="review-list">
                    {p.reviews.map((r) => (
                      <li key={r.id} className="review">
                        <div className="review-head">
                          <span className="review-stars" aria-label={`${r.rating} out of 5`}>
                            {Array.from({ length: 5 }, (_, i) => (
                              <Star key={i} size={14} fill={i < r.rating ? 'currentColor' : 'none'} aria-hidden="true" />
                            ))}
                          </span>
                          <span className="muted">
                            {r.reviewerIsSample ? 'Sample customer' : r.reviewerName}, {r.serviceName}, {formatDate(r.createdAt)}
                          </span>
                        </div>
                        {r.comment && <p>{r.comment}</p>}
                        {r.providerReply && <p className="review-reply">Reply: {r.providerReply}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="profile-aside">
              <div className="panel">
                <h2 className="panel-title">Availability</h2>
                <p className="inline-icon muted"><Clock size={15} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}</p>
                <table className="hours-table">
                  <tbody>
                    {groupAvailability(p.availability).map((d) => (
                      <tr key={d.name}>
                        <th scope="row">{d.name}</th>
                        <td className={d.slots.length ? '' : 'muted'}>{d.slots.length ? d.slots.join(', ') : 'Closed'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="field-hint">Times are Beirut time.</p>
              </div>

              {p.serviceAreas.length > 0 && (
                <div className="panel">
                  <h2 className="panel-title">Service area</h2>
                  <ServiceAreaMap areas={p.serviceAreas} />
                  <ul className="area-list">
                    {p.serviceAreas.map((a) => (
                      <li key={a.label}>{a.label}, up to {Math.round(a.radiusMeters / 1000)} km</li>
                    ))}
                  </ul>
                </div>
              )}

              <Link to={requestHref} className="button button-primary button-block profile-aside-cta">
                Request service
              </Link>
              <p className="field-hint">Member since {formatDate(p.memberSince, { month: 'long', year: 'numeric' })}</p>
            </aside>

            {/* Phones: the main action stays in reach instead of sitting below the reviews and map */}
            <div className="profile-sticky-cta">
              <div>
                <strong>{p.displayName}</strong>
                <span className="muted">{mainService ? formatServicePrice(mainService) : 'Quotation on request'}</span>
              </div>
              <Link to={requestHref} className="button button-primary">Request service</Link>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
