import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { inputClass } from './field'

/** A search box whose text also lives in the URL; typing never waits for the navigation */
export const SearchField = ({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) => {
  const [text, setText] = useState(value)
  // Back, or a link that clears the search
  useEffect(() => setText(value), [value])
  return (
    <span className="relative inline-flex items-center">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 size-4 text-foreground-subtle"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          onChange(event.target.value)
        }}
        className={`${inputClass} w-52 pl-8`}
      />
    </span>
  )
}
