'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { ar } from '@/i18n/ar';
import { FieldError } from './fields';
import { hintCls, inputCls, secondaryBtn } from './styles';

const f = ar.admin.form;
const MAX = 30;

type IngredientsFieldProps = {
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
};

/** Chip editor: owner-written ingredients, shown to customers exactly as typed. */
export function IngredientsField({ value, onChange, error }: IngredientsFieldProps) {
  const inputId = useId();
  const [draft, setDraft] = useState('');

  function add() {
    const v = draft.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!v) return;
    if (!value.includes(v) && value.length < MAX) onChange([...value, v]);
    setDraft('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  }

  return (
    <div className="flex flex-col gap-3" data-ingredients-field>
      <label htmlFor={inputId} className="sr-only">
        {f.ingredients}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={f.ingredientPlaceholder}
          maxLength={40}
          className={inputCls}
          disabled={value.length >= MAX}
          data-ingredient-input
        />
        <button type="button" onClick={add} className={`${secondaryBtn} shrink-0`} disabled={!draft.trim() || value.length >= MAX}>
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          {f.addIngredient}
        </button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={f.ingredients}>
          {value.map((ing) => (
            <li key={ing} className="glass inline-flex min-h-10 items-center gap-1 rounded-full ps-3.5 pe-1 text-sm leading-ui text-fg" data-ingredient>
              {ing}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== ing))}
                aria-label={f.removeIngredient(ing)}
                className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-danger"
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error ? <FieldError message={error} /> : <p className={hintCls}>{f.ingredientsHint}</p>}
    </div>
  );
}
