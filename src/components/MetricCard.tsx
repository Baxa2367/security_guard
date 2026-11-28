import type { ReactNode } from 'react'
type Props = { label: string; value: string; hint: string; icon: ReactNode; tone?: 'blue' | 'green' | 'violet' }
export function MetricCard({ label, value, hint, icon, tone = 'blue' }: Props) {
  return <article className={`metric-card tone-${tone}`}><div className="metric-icon">{icon}</div><p>{label}</p><strong>{value}</strong><span>{hint}</span></article>
}
