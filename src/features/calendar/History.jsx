import React from 'react'
import { Check, NotebookPen, ChevronRight } from 'lucide-react'
import { labelWindow } from '../../lib/dates.mjs'
import './history.css'

export function HistoryEntry({ record, open }) {
  return (
    <button className="history-entry" onClick={() => open(record)}>
      {record.started ? <NotebookPen /> : <Check />}
      <span>
        <small>
          {record.started ? 'Started' : 'Logged'} · {labelWindow(record)}
        </small>
        {record.started ? record.text : <s>{record.text}</s>}
      </span>
      <ChevronRight />
    </button>
  )
}

export function NoteEditor({ record, onSave, remove }) {
  return (
    <form
      className="history-form"
      onSubmit={(e) => {
        e.preventDefault()
        const text = new FormData(e.currentTarget).get('text').trim()
        if (text) onSave({ ...record, text })
      }}
    >
      <h2>{record.started ? 'Start note' : 'Past entry'}</h2>
      <p>{labelWindow(record)}</p>
      <label>
        Note
        <textarea
          required
          name="text"
          rows={5}
          maxLength={4000}
          defaultValue={record.text}
        />
      </label>
      <button className="primary">Save note</button>
      {record.id && (
        <button type="button" onClick={remove}>
          Remove note
        </button>
      )}
    </form>
  )
}
