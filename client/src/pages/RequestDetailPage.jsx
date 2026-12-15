import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Check, MapPin, CalendarClock, Wallet, ArrowLeft, ExternalLink } from 'lucide-react'
import { googleMapsLink } from '../components/map/mapSetup.js'
import { useApi } from '../hooks/useApi.js'
import { fetchRequest } from '../api/requests.api.js'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import { formatDate, formatDistance, formatMoney } from '../utils/format.js'
import { REQUEST_STATUS as STATUS } from '../utils/status.js'

const RECIPIENT = { sent: 'Sent', viewed: 'Seen', declined: 'Declined', quoted: 'Quoted' }

export default function RequestDetailPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { data, error, loading } = useApi((signal) => fetchRequest(id, signal), [id])
  const r = data?.request

  return (
    <main className="page">
      <div className="container container-narrow">
        <Link to="/requests" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> All my requests</Link>
        <ErrorMessage error={error} />
        {loading && <Loading label="Loading request" />}
        {r && (
          <>
            {params.get('created') && (
              <div className="sent-card" role="status">
                <span className="sent-check" aria-hidden="true"><Check size={28} strokeWidth={3} /></span>
                <div>
                  <h2>Request sent</h2>
                  <p>
                    {r.recipients.length} professional{r.recipients.length === 1 ? ' has' : 's have'} your request. You will be notified when
                    quotations arrive.
                  </p>
                </div>
              </div>
            )}
            <header className="page-header">
              <p className="muted">{r.service.name}, {r.service.categoryName}</p>
              <h1 className="page-title">{r.title}</h1>
              <span className={`status status-${r.status}`}>{STATUS[r.status] ?? r.status}</span>
            </header>

            <section className="panel">
              <p className="prose">{r.description}</p>
              <ul className="detail-list">
                <li>
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    <strong>{r.location.label ?? 'Selected location'}</strong>
                    {r.location.address && <span className="muted"> {r.location.address}</span>}{' '}
                    <a href={googleMapsLink(r.location)} target="_blank" rel="noreferrer" className="inline-link">
                      Open in Google Maps <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </span>
                </li>
                <li>
                  <CalendarClock size={16} aria-hidden="true" />
                  {r.preferredStart
                    ? `${formatDate(r.preferredStart, { dateStyle: 'full', timeStyle: 'short' })}${r.preferredEnd ? ` to ${formatDate(r.preferredEnd, { timeStyle: 'short' })}` : ''}`
                    : 'No preferred time'}
                  {r.isFlexible && ' (flexible)'}
                </li>
                <li><Wallet size={16} aria-hidden="true" /> {r.budgetMax !== null ? `Budget up to ${formatMoney(r.budgetMax, r.currency)}` : 'No budget set'}, paid in cash</li>
              </ul>
            </section>

            <section className="panel">
              <h2 className="panel-title">Sent to</h2>
              <ul className="recipient-list">
                {r.recipients.map((x) => (
                  <li key={x.providerId}>
                    <Link to={`/providers/${x.providerId}`}>{x.displayName}</Link> {x.isSample && <SampleBadge />}
                    <span className="muted">{formatDistance(x.distanceMeters)}</span>
                    <span className="status status-quiet">{RECIPIENT[x.status] ?? x.status}</span>
                  </li>
                ))}
              </ul>
              <p className="field-hint">Professionals reply with a price and a time. Comparing and accepting quotations comes in the next version of OnCall.</p>
            </section>
            <p className="footnote">Sent {formatDate(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</p>
          </>
        )}
      </div>
    </main>
  )
}
