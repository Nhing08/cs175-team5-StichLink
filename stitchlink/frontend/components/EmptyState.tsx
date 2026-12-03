import Link from 'next/link'

type Props = {
  title: string
  description: string
  action: { label: string; href: string }
}

export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action && (
        <Link className="button" href={action.href}>
          {action.label}
        </Link>
      )}
    </div>
  )
}