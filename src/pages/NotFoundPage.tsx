import { ArrowLeft, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
export function NotFoundPage() { return <main className="not-found"><SearchX size={42} /><p className="eyebrow">ОШИБКА 404</p><h1>Страница не найдена</h1><p>Возможно, адрес был введён с ошибкой или страница перемещена.</p><Link className="button" to="/"><ArrowLeft size={17} />На главную</Link></main> }
