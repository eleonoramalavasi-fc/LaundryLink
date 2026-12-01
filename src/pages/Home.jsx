import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { clockHm, dayWeekday, hourOf, mmss, pad, tsDayLabel } from '../lib/time'
import { IC, Icon, WasherMark } from '../ui'

const card = { background: 'var(--color-surface)', borderRadius: 16, padding: 20, display: 'grid', gap: 12, alignContent: 'start' }

export default function Home({ mob }) {
  const { profile, residence, sessions, now, today, hourKey, setTab } = useApp()
  const name = profile?.display_name?.split(' ')[0] || ''
  const total = residence?.washer_count ?? 0
  const inUse = useAsync(() => api.estimateInUse(dayWeekday(today), hourOf(now)), [hourKey, residence?.id]).data
  // real running washer timers from all residents (refreshes every minute and when your own timers change)
  const myActive = sessions.filter((s) => s.status === 'active').length
  const live = useAsync(() => api.liveWashersInUse(), [Math.floor(now.getTime() / 60000), myActive, residence?.id]).data ?? 0
  const dryTotal = residence?.dryer_count ?? 0
  const dryBusy = Math.min(dryTotal, useAsync(async () => (dryTotal ? api.liveDryersInUse() : 0), [Math.floor(now.getTime() / 60000), myActive, residence?.id]).data ?? 0)
  const minuteKey = Math.floor(now.getTime() / 60000)
  const nextWash = useAsync(async () => api.nextFreeInSeconds(false), [minuteKey, myActive, residence?.id]).data
  const nextDry = useAsync(async () => (dryTotal ? api.nextFreeInSeconds(true) : null), [minuteKey, myActive, residence?.id]).data
  const soon = (sec, what) => (sec == null ? null : sec < 60 ? `Next ${what} free in under a minute` : `Next ${what} free in about ${Math.round(sec / 60)} min`)
  const slots = useAsync(() => api.forecastDay(), [hourKey, residence?.id]).data ?? []
  const best = slots.find((r) => r.is_best)

  const active = sessions.filter((s) => s.status === 'active').sort((a, b) => new Date(a.ends_at) - new Date(b.ends_at))[0]
  const next = sessions.filter((s) => s.status === 'planned').sort((a, b) => new Date(a.planned_start) - new Date(b.planned_start))[0]
  const busy = inUse == null ? 0 : Math.min(total, Math.max(inUse, live)) // never fewer than the timers actually running

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div>
        <h1 style={{ fontSize: mob ? 30 : 40, letterSpacing: '-0.03em', marginBottom: 6 }}>{name ? `Hi ${name}` : 'Welcome'}</h1>
        <div style={{ fontSize: 16, opacity: 0.8, maxWidth: 560 }}>
          Find a calm time to do laundry in {residence?.name ?? 'your residence'}, plan it, and get reminded when it's done.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: 16 }}>
        <div style={card}>
          <h6 style={{ margin: 0 }}>Machines right now</h6>
          <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.7, marginBottom: -6 }}>Washers</div>
          <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {inUse == null ? '…' : `${total - busy} of ${total} free`}
          </div>
          {inUse != null && total - busy === 0 && soon(nextWash, 'washer') && (
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-accent-700)', marginTop: -6 }}>{soon(nextWash, 'washer')}</div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label={`${busy} washers occupied, ${total - busy} available`}>
            {Array.from({ length: total }, (_, i) => {
              const occ = i < busy
              return (
                <span key={i} title={occ ? 'Probably in use' : 'Probably available'} style={{ opacity: occ ? 1 : 0.35, filter: occ ? 'none' : 'grayscale(.4)' }}>
                  {occ ? <WasherMark size={28} /> : <span style={{ display: 'block', width: 28, height: 28, border: '2px dashed var(--color-accent)', borderRadius: 8 }} />}
                </span>
              )
            })}
          </div>
          <div style={{ fontSize: 12, opacity: 0.7 }}>
            <b>{busy}</b> probably in use · <b>{total - busy}</b> probably available. Based on typical use plus the timers people have running. Not live machine data.
          </div>
          {dryTotal > 0 && (
            <div style={{ display: 'grid', gap: 8, paddingTop: 4 }}>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>Dryers: {dryTotal - dryBusy} of {dryTotal} free</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label={`${dryBusy} dryers running, ${dryTotal - dryBusy} available`}>
                {Array.from({ length: dryTotal }, (_, i) => {
                  const occ = i < dryBusy
                  return (
                    <span key={i} title={occ ? 'Running (from timers)' : 'Probably available'} style={{ opacity: occ ? 1 : 0.35, filter: occ ? 'none' : 'grayscale(.4)' }}>
                      {occ ? <WasherMark size={28} /> : <span style={{ display: 'block', width: 28, height: 28, border: '2px dashed var(--color-accent)', borderRadius: 8 }} />}
                    </span>
                  )
                })}
              </div>
              {dryTotal - dryBusy === 0 && soon(nextDry, 'dryer') && <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-accent-700)' }}>{soon(nextDry, 'dryer')}</div>}
              <div style={{ fontSize: 12, opacity: 0.7 }}>Dryers are counted from the timers people have running.</div>
            </div>
          )}
        </div>

        <div style={card}>
          <h6 style={{ margin: 0 }}>{active ? 'Your timer' : next ? 'Your next plan' : 'Your laundry'}</h6>
          {active ? (
            <>
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
                {new Date(active.ends_at) <= now ? 'Completed' : mmss((new Date(active.ends_at) - now) / 1000)}
              </div>
              <div style={{ fontSize: 14 }}>{active.machine_label} · {active.cycle_label}</div>
              <button className="btn btn-primary" onClick={() => setTab('laundry')}>Open My Laundry</button>
            </>
          ) : next ? (
            <>
              <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>{clockHm(next.planned_start)}</div>
              <div style={{ fontSize: 14 }}>{tsDayLabel(next.planned_start)} · {next.cycle_label}</div>
              <button className="btn btn-primary" onClick={() => setTab('laundry')}>See my plan</button>
            </>
          ) : (
            <>
              <div style={{ fontSize: 18, fontWeight: 700 }}>Nothing planned yet.</div>
              <button className="btn btn-primary" onClick={() => setTab('sched')}><Icon d={IC.cal} size={16} />Plan a time</button>
            </>
          )}
        </div>

        <div style={card}>
          <h6 style={{ margin: 0 }}>Today</h6>
          <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {best ? `Suggested: ${pad(best.hour)}:00` : 'No suggested time left'}
          </div>
          <div style={{ fontSize: 14, opacity: 0.8 }}>{best ? 'The calmest time left today between 08:00 and 21:00.' : 'Try tomorrow in the planner.'}</div>
          <button className="btn btn-secondary" onClick={() => setTab('sched')}>See all times</button>
        </div>
      </div>

      <div style={{ fontSize: 12, opacity: 0.7 }}>Traffic data is simulated. Machines are not reserved or live-tracked.</div>
    </div>
  )
}
