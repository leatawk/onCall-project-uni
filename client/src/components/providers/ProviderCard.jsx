// One professional. The whole card opens the profile; "Request" is the only other action.
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import Avatar from '../ui/Avatar.jsx'
import SampleBadge from '../ui/SampleBadge.jsx'
import RatingStars from '../ui/RatingStars.jsx'
import { formatAvailability, formatDistance, formatServicePrice } from '../../utils/format.js'

function Availability({ provider }) {
  const text = formatAvailability(provider.availability, provider.availableToday)
  return (
    <span className={`availability ${provider.availableToday ? 'is-today' : ''}`}>
      <span className="dot" aria-hidden="true" />
      {provider.availableToday ? 'Available today' : text.replace(/^Next available /, 'Next free ')}
    </span>
  )
}

export default function ProviderCard({ provider: p, serviceSlug, variant = 'list' }) {
  const service = p.service
  const distance = formatDistance(p.distanceMeters)
  const slug = service?.slug ?? serviceSlug
  const requestHref = `/request/new?provider=${p.id}${slug ? `&service=${slug}` : ''}`

  return (
    <article className={`pcard ${variant === 'compact' ? 'pcard-compact' : ''}`}>
      <Avatar name={p.displayName} size={variant === 'compact' ? 'md' : 'lg'} />
      <div className="pcard-body">
        <h3 className="pcard-name">
          <Link to={`/providers/${p.id}`}>{p.displayName}</Link> {p.isSample && <SampleBadge />}
        </h3>
        <p className="pcard-service">
          {service?.name ?? 'Professional services'}, {p.providerType === 'business' ? 'business' : 'individual'}
        </p>
        <div className="pcard-facts">
          <RatingStars average={p.rating.average} count={p.rating.count} compact />
          <span className="pcard-place" title={distance ? 'Straight-line distance, not driving distance' : undefined}>
            <MapPin size={14} aria-hidden="true" />
            {p.city ?? 'Lebanon'}{distance && `, ${distance}`}
          </span>
          <Availability provider={p} />
        </div>
      </div>
      <div className="pcard-side">
        <span className="pcard-price">{formatServicePrice(service)}</span>
        {variant !== 'compact' && (
          <Link to={requestHref} className="button button-primary button-small pcard-action">
            Request
          </Link>
        )}
      </div>
    </article>
  )
}
