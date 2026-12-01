import { useState } from 'react'
import { useApp } from '../lib/store'
import { K, clockHm, fmtOffset, mmss, tsDayLabel } from '../lib/time'
import { DurationPicker, IC, Icon, ReminderEditor, Seg, Switch } from '../ui'

const TIMER_PRESETS = [1, 2, 5, 10, 15, 30]
const summary = (a) => (a.length ? a.map(fmtOffset).join(', ') + ' before' : 'none before')

// Per-timer reminders: how many, and how long before the cycle ends
function ReminderPanel({ s }) {
  const { setReminders } = useApp()
  const [open, setOpen] = useState(false)
  const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 13 }
  return (
    <div style={{ borderTop: '1px solid var(--color-divider)', paddingTop: 10 }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', gap: 12, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', fontSize: 13 }}>
        <span style={{ fontWeight: 600 }}>Reminders</span>
        <span style={{ opacity: 0.75 }}>{summary(s.remind_minutes)} {open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div style={{ display: 'grid', gap: 12, marginTop: 10 }}>
          <ReminderEditor value={s.remind_minutes} onChange={(v) => setReminders(s, { remind_minutes: v })} presets={TIMER_PRESETS} lo={1} hi={60} empty="No early reminders" />
          <div style={row}><span>When it finishes</span><Switch small on={s.remind_end} label="Remind when finished" onClick={() => setReminders(s, { remind_end: !s.remind_end })} /></div>
          <div style={row}><span>If I forget to collect it</span><Switch small on={s.remind_collect} label="Remind if not collected" onClick={() => setReminders(s, { remind_collect: !s.remind_collect })} /></div>
        </div>
      )}
    </div>
  )
}

export default function MyLaundry({ mob }) {
  const { sessions, profile, now, startTimer, collect, extend, editSession, cancelSession, cancelTimer, setTab, setCalendarFor, setPanel } = useApp()
  const [cancelling, setCancelling] = useState(null) // planned session waiting for a yes/no
  const [form, setForm] = useState(false)
  const [fm, setFm] = useState({ type: 'Washer', n: 5, min: 45 })
  const [rm, setRm] = useState(null) // reminders for the timer being started (null = my defaults)
  const rmv = rm ?? profile?.default_remind_minutes ?? [5]

  const actives = sessions.filter((s) => s.status === 'active').sort((a, b) => new Date(b.started_at) - new Date(a.started_at))
  const ups = sessions.filter((s) => s.status === 'planned').sort((a, b) => new Date(a.planned_start) - new Date(b.planned_start))
  const last = sessions.filter((s) => s.status === 'collected').sort((a, b) => new Date(b.collected_at) - new Date(a.collected_at))[0]

  const start = () => {
    const mins = Math.min(240, Math.max(1, +fm.min || 0))
    if (!mins) return
    startTimer({ machine: `${fm.type} ${Math.min(12, Math.max(1, +fm.n || 1))}`, cycle: `${fm.type === 'Washer' ? 'Wash' : 'Dry'} · ${mins} min`, minutes: mins, kind: fm.type === 'Washer' ? 'wash' : 'dry', remindMinutes: rmv })
    setForm(false); setRm(null)
  }
  const startPlanned = (u) => {
    const dry = u.kind === 'dry'
    startTimer({ machine: dry ? 'Dryer 3' : 'Washer 5', cycle: `${dry ? 'Dry' : u.kind === 'both' ? 'Wash + dry' : 'Wash'} · Planned session`, minutes: u.duration_minutes, kind: u.kind, fromPlannedId: u.id })
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <h1 style={{ fontSize: mob ? 30 : 40, letterSpacing: '-0.03em', margin: 0 }}>My Laundry</h1>
        <button className="btn btn-primary" style={{ minHeight: 40, padding: '0 18px' }} onClick={() => setForm(!form)}>{form ? 'Close' : 'Start a timer'}</button>
      </div>

      {form && (
        <div style={{ background: 'var(--color-surface)', padding: 20, marginBottom: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 16, alignItems: 'end', borderRadius: 16 }}>
          <div className="field"><label>Machine</label>
            <Seg options={[{ label: 'Washer', v: 'Washer' }, { label: 'Dryer', v: 'Dryer' }]} value={fm.type} onChange={(v) => setFm({ ...fm, type: v })} />
          </div>
          <div className="field"><label>Machine number</label>
            <input className="input" type="number" inputMode="numeric" min="1" max="12" value={fm.n}
              onChange={(e) => setFm({ ...fm, n: e.target.value === '' ? '' : Math.min(12, Math.max(0, Math.floor(+e.target.value) || 0)) })}
              onBlur={() => setFm((f) => ({ ...f, n: Math.min(12, Math.max(1, +f.n || 1)) }))} />
          </div>
          <div className="field"><label>How long</label>
            <DurationPicker value={fm.min} onChange={(v) => setFm({ ...fm, min: v })} lo={5} hi={240} />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Remind me before it ends</label>
            <ReminderEditor value={rmv} onChange={setRm} presets={TIMER_PRESETS} lo={1} hi={60} empty="No early reminders" />
          </div>
          <div style={{ gridColumn: '1 / -1', fontSize: 13, lineHeight: 1.4, opacity: 0.8 }}>
            Starting a timer reminds you when your laundry is done, and the times people log help us recommend quieter time slots for your residence.
          </div>
          <button className="btn btn-primary" style={{ minHeight: 40, gridColumn: '1 / -1' }} onClick={start}>Start timer</button>
        </div>
      )}

      <h6 style={{ marginBottom: 12 }}>Active · {actives.length}</h6>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16 }}>
        {actives.map((s) => {
          const ends = new Date(s.ends_at), total = (ends - new Date(s.started_at)) / 1000
          const remaining = Math.max(0, (ends - now) / 1000), fin = remaining <= 0
          const pct = Math.min(100, Math.round((1 - remaining / total) * 100))
          return (
            <div key={s.id} style={{ border: `2px solid ${fin ? 'var(--color-accent)' : 'var(--color-divider)'}`, background: 'var(--color-surface)', padding: 20, display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div><div style={{ fontWeight: 800, fontSize: 18 }}>{s.machine_label}</div><div style={{ fontSize: 13, opacity: 0.75 }}>{s.cycle_label}</div></div>
                <span className={'tag ' + (fin ? 'tag-accent' : 'tag-outline')}>{fin ? 'Completed' : 'Running'}</span>
              </div>
              <div style={{ fontSize: 60, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>{fin ? 'Done' : mmss(remaining)}</div>
              <div style={{ height: 8, background: 'var(--color-neutral-300)', borderRadius: 999 }}><div style={{ width: pct + '%', height: '100%', background: 'var(--color-accent)', borderRadius: 999 }} /></div>
              <div style={{ fontSize: 13 }}>{fin ? 'Finished at ' : 'Done around '}{clockHm(ends)}</div>
              {!fin && <ReminderPanel s={s} />}
              {s.kind === 'dry' && (
                <div>
                  <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 6 }}>Still damp? Add time:</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-secondary" onClick={() => extend(s, 10)}>+10 min</button>
                    <button className="btn btn-secondary" onClick={() => extend(s, 15)}>+15 min</button>
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button className="btn btn-primary" disabled={!fin} onClick={() => collect(s)}><Icon d={IC.check} size={16} sw={2.5} />Mark as collected</button>
                <button className="btn btn-danger-outline" onClick={() => setCancelling(s)}>Delete timer</button>
                {!fin && <button className="btn btn-secondary" onClick={() => setCalendarFor(s.id)}><Icon d={IC.cal} size={16} />Calendar reminder for when it's done</button>}
              </div>
              {!fin && <div style={{ fontSize: 12, opacity: 0.7 }}>You can mark it as collected once the timer is done.</div>}
            </div>
          )
        })}
      </div>
      {actives.length === 0 && <div style={{ border: '2px dashed var(--color-divider)', padding: 32, fontSize: 15, opacity: 0.8, borderRadius: 16 }}>No cycle running.</div>}

      <h6 style={{ margin: '32px 0 12px' }}>Planned · {ups.length}</h6>
      <div style={{ display: 'grid', gap: 12 }}>
        {ups.map((u) => {
          const startMs = new Date(u.planned_start).getTime()
          const due = startMs <= now.getTime()
          const mins = Math.max(0, Math.round((startMs - now.getTime()) / 60000))
          return (
            <div key={u.id} style={{ background: 'var(--color-accent-100)', border: '2px solid var(--color-accent)', borderRadius: 16, padding: 20, display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.75 }}>{tsDayLabel(u.planned_start)}</div>
                  <div style={{ fontSize: mob ? 30 : 36, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
                    {clockHm(u.planned_start)} – {clockHm(startMs + u.duration_minutes * 60000)}
                  </div>
                  <div style={{ fontSize: 14, opacity: 0.8, marginTop: 4 }}>{u.cycle_label || K[u.kind].l} · reminder {summary(u.lead_minutes).replace('before', 'before start')}</div>
                </div>
                <span className="tag tag-accent" style={{ background: 'var(--color-accent)', color: 'var(--color-bg)' }}>{due ? 'Time to start' : `In ${fmtOffset(Math.max(1, mins))}`}</span>
              </div>
              {due && <div style={{ fontSize: 14, fontWeight: 700 }}>It's time! Start a timer so you don't forget your laundry when it's done.</div>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => startPlanned(u)}>Start timer</button>
                <button className="btn btn-secondary" onClick={() => setCalendarFor(u.id)}><Icon d={IC.cal} size={16} />Add to calendar</button>
                <button className="btn btn-secondary" onClick={() => editSession(u)}>Edit</button>
                <button className="btn btn-danger-outline" onClick={() => setCancelling(u)}>Cancel</button>
              </div>
            </div>
          )
        })}
        {ups.length === 0 && <div style={{ border: '2px dashed var(--color-divider)', borderRadius: 16, padding: 24, fontSize: 14, opacity: 0.85 }}>Nothing planned this week. <a href="#plan" onClick={(e) => { e.preventDefault(); setTab('sched') }}>Plan a time</a>.</div>}
      </div>

      {last && (
        <>
          <h6 style={{ margin: '32px 0 12px' }}>Last collected</h6>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: '2px solid var(--color-divider)', borderBottom: '1px solid var(--color-divider)' }}>
            <div><div style={{ fontWeight: 600 }}>{last.machine_label || K[last.kind].l} · {last.cycle_label}</div><div style={{ fontSize: 13, opacity: 0.7 }}>{tsDayLabel(last.collected_at)} · {clockHm(last.collected_at)}</div></div>
            <span className="tag tag-neutral">Collected</span>
          </div>
          <div style={{ marginTop: 10 }}><button className="btn btn-secondary" onClick={() => setPanel('history')}>View all past laundry<Icon d={IC.arrow} size={16} /></button></div>
        </>
      )}

      {cancelling && (
        <div className="dialog-backdrop" onClick={() => setCancelling(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-title">{cancelling.status === 'active' ? 'Delete this timer?' : 'Cancel this plan?'}</div>
            <div style={{ fontSize: 15 }}>{cancelling.status === 'active'
              ? `${cancelling.machine_label} · ${cancelling.cycle_label}. This stops the timer and its reminders.`
              : `${tsDayLabel(cancelling.planned_start)} · ${clockHm(cancelling.planned_start)}. This removes your plan and its reminders.`}</div>
            <div className="dialog-actions">
              <button className="btn btn-secondary" onClick={() => setCancelling(null)}>Keep it</button>
              <button className="btn btn-danger" onClick={() => { (cancelling.status === 'active' ? cancelTimer : cancelSession)(cancelling.id); setCancelling(null) }}>{cancelling.status === 'active' ? 'Yes, delete' : 'Yes, cancel'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
