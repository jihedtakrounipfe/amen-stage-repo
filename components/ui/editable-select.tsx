"use client"

import * as React from "react"
import { ChevronDown, Edit2, Plus, Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface EditableSelectOption {
  value: string
  label: string
}

interface EditableSelectProps {
  options: EditableSelectOption[]
  value?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  className?: string
  name?: string
  allowEdit?: boolean
  allowAdd?: boolean
  onAddOption?: (label: string) => void
}

export function EditableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Sélectionner...",
  className,
  name,
  allowEdit = true,
  allowAdd = true,
  onAddOption,
}: EditableSelectProps) {
  const [open, setOpen] = React.useState(false)
  const [isEditing, setIsEditing] = React.useState(false)
  const [isAdding, setIsAdding] = React.useState(false)
  const [editValue, setEditValue] = React.useState("")
  const [customOptions, setCustomOptions] = React.useState<EditableSelectOption[]>([])
  const containerRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const allOptions = [...options, ...customOptions]
  // Chercher par label si value est un label personnalisé
  const selectedOption = allOptions.find((opt) => opt.value === value || opt.label === value)

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
        setIsEditing(false)
        setIsAdding(false)
      }
    }

    if (open || isEditing || isAdding) {
      document.addEventListener("mousedown", handleClickOutside)
      if (isEditing || isAdding) {
        setTimeout(() => inputRef.current?.focus(), 0)
      }
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [open, isEditing, isAdding])

  const handleSelect = (optionValue: string) => {
    const selected = allOptions.find((opt) => opt.value === optionValue)
    // Sauvegarder le label plutôt que la valeur
    onValueChange?.(selected?.label || optionValue)
    setOpen(false)
  }

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (selectedOption) {
      setEditValue(selectedOption.label)
      setIsEditing(true)
      setOpen(false)
    }
  }

  const handleSaveEdit = () => {
    if (editValue.trim() && selectedOption) {
      const updatedOptions = customOptions.map((opt) =>
        opt.value === selectedOption.value
          ? { ...opt, label: editValue.trim() }
          : opt
      )
      
      // Si l'option n'est pas dans customOptions, l'ajouter
      if (!customOptions.find((opt) => opt.value === selectedOption.value)) {
        updatedOptions.push({
          value: selectedOption.value,
          label: editValue.trim(),
        })
      }
      
      setCustomOptions(updatedOptions)
      // Mettre à jour la valeur avec le nouveau label
      onValueChange?.(editValue.trim())
      setIsEditing(false)
      setEditValue("")
    }
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setEditValue("")
  }

  const handleAdd = () => {
    setIsAdding(true)
    setEditValue("")
    setOpen(false)
  }

  const handleSaveAdd = () => {
    if (editValue.trim()) {
      const newValue = `custom_${Date.now()}`
      const newOption = {
        value: newValue,
        label: editValue.trim(),
      }
      setCustomOptions([...customOptions, newOption])
      // Sauvegarder le label directement
      onValueChange?.(editValue.trim())
      onAddOption?.(editValue.trim())
      setIsAdding(false)
      setEditValue("")
    }
  }

  const handleCancelAdd = () => {
    setIsAdding(false)
    setEditValue("")
  }

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={value || ""} />
      
      {isEditing ? (
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSaveEdit()
              } else if (e.key === "Escape") {
                handleCancelEdit()
              }
            }}
            className={cn(
              "flex-1 h-11 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none",
              className
            )}
          />
          <button
            type="button"
            onClick={handleSaveEdit}
            className="h-11 px-3 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleCancelEdit}
            className="h-11 px-3 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : isAdding ? (
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder="Nouvelle condition de paiement"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSaveAdd()
              } else if (e.key === "Escape") {
                handleCancelAdd()
              }
            }}
            className={cn(
              "flex-1 h-11 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none",
              className
            )}
          />
          <button
            type="button"
            onClick={handleSaveAdd}
            className="h-11 px-3 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleCancelAdd}
            className="h-11 px-3 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className={cn(
              "flex h-11 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none",
              className
            )}
          >
            <span className={cn("truncate", !selectedOption && "text-slate-400 dark:text-slate-500")}>
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </button>

          {open && (
            <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg">
              <div className="max-h-60 overflow-auto p-1">
                {allOptions.map((option) => (
                  <div
                    key={option.value}
                    className="group relative flex items-center justify-between rounded-sm px-3 py-2 text-sm outline-none hover:bg-slate-100 dark:hover:bg-slate-700 focus:bg-slate-100 dark:focus:bg-slate-700 cursor-pointer"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        "flex-1 text-left",
                        value === option.value && "font-medium"
                      )}
                    >
                      {option.label}
                    </button>
                    {allowEdit && value === option.value && (
                      <button
                        type="button"
                        onClick={handleEdit}
                        className="ml-2 p-1 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F] transition-opacity"
                        title="Éditer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {allowAdd && (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-full flex items-center gap-2 rounded-sm px-3 py-2 text-sm text-[#3E4E6F] dark:text-[#5A6A8F] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    Ajouter une nouvelle condition
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
