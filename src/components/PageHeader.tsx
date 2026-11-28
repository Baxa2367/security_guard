import type { ReactNode } from 'react'

type Props = { eyebrow?: string; title: string; description: string; action?: ReactNode }
export function PageHeader({ eyebrow, title, description, action }: Props) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-description">{description}</p></div>{action}</header>
}
