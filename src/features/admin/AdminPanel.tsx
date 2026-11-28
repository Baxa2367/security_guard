import { Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getScenarios, type ScenarioRow } from '../scenarios/scenarioService'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import type { Difficulty, ScenarioCategory, ThreatLevel } from '../../types/database'
import { categoryLabels } from '../../utils/scoring'

const categories = Object.keys(categoryLabels) as ScenarioCategory[]
const difficulties: Difficulty[] = ['EASY', 'MEDIUM', 'HARD']
type Draft = {
  title: string
  category: ScenarioCategory
  difficulty: Difficulty
  threat_level: ThreatLevel
  sender: string
  context: string
  content: string
  question: string
  correct_action: string
  explanation: string
  learning_objective: string
}
const emptyDraft: Draft = { title: '', category: 'PHISHING', difficulty: 'EASY', threat_level: 'MEDIUM', sender: '', context: '', content: '', question: 'Какое действие будет наиболее безопасным?', correct_action: '', explanation: '', learning_objective: '' }

export function AdminPanel() {
  const { user } = useAuth()
  const [items, setItems] = useState<ScenarioRow[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<ScenarioRow | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const load = useCallback(async () => {
    try { if (user) setItems(await getScenarios(user.id)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить сценарии.') }
  }, [user])
  useEffect(() => { void load() }, [load])

  const save = async () => {
    if (!supabase) return
    if (!draft.title.trim() || !draft.content.trim() || !draft.correct_action.trim()) {
      setError('Заполните название, текст ситуации и безопасный ответ.')
      return
    }
    setBusy(true); setError('')
    try {
      const { error: saveError } = await supabase.rpc('admin_save_scenario', {
        p_scenario_id: editing?.id ?? null,
        p_payload: draft,
      })
      if (saveError) throw saveError
      setEditing(null); setDraft(emptyDraft)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить сценарий.')
    } finally { setBusy(false) }
  }

  const startEdit = async (item: ScenarioRow) => {
    if (!supabase) return
    setBusy(true); setError('')
    try {
      const { data, error: detailError } = await supabase.rpc('admin_get_scenario', { p_scenario_id: item.id })
      if (detailError) throw detailError
      const scenario = data as unknown as Draft
      setEditing(item)
      setDraft({ ...emptyDraft, ...scenario })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось открыть сценарий.') }
    finally { setBusy(false) }
  }

  const remove = async (item: ScenarioRow) => {
    if (!supabase || !window.confirm(`Удалить сценарий «${item.title}»?`)) return
    setBusy(true); setError('')
    try {
      const { error: removeError } = await supabase.rpc('admin_delete_scenario', { p_scenario_id: item.id })
      if (removeError) throw removeError
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось удалить сценарий.') }
    finally { setBusy(false) }
  }

  const field = (key: keyof Draft) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((value) => ({ ...value, [key]: event.target.value }))

  return <>
    <section className="content-card admin-form">
      <div className="admin-form-heading"><div><p className="eyebrow">БИБЛИОТЕКА ОБУЧЕНИЯ</p><h2>{editing ? 'Редактировать сценарий' : 'Создать сценарий'}</h2></div>{editing && <button className="icon-button admin-cancel" aria-label="Отменить редактирование" onClick={() => { setEditing(null); setDraft(emptyDraft) }}><X size={18}/></button>}</div>
      <div className="admin-fields">
        <input aria-label="Название" placeholder="Название сценария" value={draft.title} onChange={field('title')}/>
        <select aria-label="Категория" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as ScenarioCategory })}>{categories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}</select>
        <select aria-label="Сложность" value={draft.difficulty} onChange={(event) => setDraft({ ...draft, difficulty: event.target.value as Difficulty })}>{difficulties.map((level) => <option value={level} key={level}>{level}</option>)}</select>
        <select aria-label="Уровень угрозы" value={draft.threat_level} onChange={(event) => setDraft({ ...draft, threat_level: event.target.value as ThreatLevel })}>{(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as ThreatLevel[]).map((level) => <option value={level} key={level}>{level === 'LOW' ? 'Низкий риск' : level === 'MEDIUM' ? 'Средний риск' : level === 'HIGH' ? 'Высокий риск' : 'Критический риск'}</option>)}</select>
        <input aria-label="Отправитель" placeholder="Кто отправил сообщение" value={draft.sender} onChange={field('sender')}/>
        <input aria-label="Контекст" placeholder="Короткий контекст ситуации" value={draft.context} onChange={field('context')}/>
        <textarea aria-label="Содержимое симуляции" placeholder="Текст учебного сообщения или ситуации" value={draft.content} onChange={field('content')}/>
        <input aria-label="Вопрос" placeholder="Вопрос к ученику" value={draft.question} onChange={field('question')}/>
        <textarea aria-label="Безопасное действие" placeholder="Правильное безопасное действие" value={draft.correct_action} onChange={field('correct_action')}/>
        <textarea aria-label="Объяснение" placeholder="Почему это действие безопасно" value={draft.explanation} onChange={field('explanation')}/>
        <input aria-label="Учебная цель" placeholder="Учебная цель" value={draft.learning_objective} onChange={field('learning_objective')}/>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button" disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="spin"/> : editing ? <Save/> : <Plus/>}{editing ? 'Сохранить сценарий' : 'Добавить сценарий'}</button>
    </section>
    <section className="content-card admin-library"><div className="admin-library-heading"><div><p className="eyebrow">КОНТЕНТ</p><h2>Сценарии <span>{items.length}</span></h2></div></div>
      {items.length ? <div className="admin-list">{items.map((item) => <div key={item.id}><span><b>{item.title}</b><small>{categoryLabels[item.category]} · {item.difficulty === 'EASY' ? 'Базовый' : item.difficulty === 'MEDIUM' ? 'Средний' : 'Сложный'}</small></span><button disabled={busy} aria-label={`Редактировать ${item.title}`} onClick={() => void startEdit(item)}><Pencil size={16}/></button><button disabled={busy} aria-label={`Удалить ${item.title}`} onClick={() => void remove(item)}><Trash2 size={16}/></button></div>)}</div> : <div className="admin-empty"><strong>Каталог пока пуст</strong><span>Создайте первый сценарий для обучения.</span></div>}
    </section>
  </>
}
