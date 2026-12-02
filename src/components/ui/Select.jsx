import { Children, Fragment, forwardRef, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import styles from './Select.module.css';

/** Text content of an <option>'s children. */
function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

/** <option> / <optgroup> children -> a flat list of rows (group headings + options). */
function readOptions(children) {
  const rows = [];
  const visit = (nodes, group) => {
    Children.toArray(nodes).forEach((child) => {
      if (!isValidElement(child)) return;
      if (child.type === 'optgroup') {
        rows.push({ kind: 'group', label: child.props.label });
        visit(child.props.children, child.props.label);
      } else if (child.type === 'option') {
        const label = textOf(child.props.children).trim();
        const value = child.props.value === undefined ? label : String(child.props.value);
        rows.push({ kind: 'option', value, label: label || ' ', disabled: Boolean(child.props.disabled), group });
      } else if (child.type === Fragment) {
        visit(child.props.children, group);
      }
    });
  };
  visit(children, null);
  return rows;
}

const GAP = 6;
const MAX_HEIGHT = 300;

/**
 * A custom select with the same props as a native <select> (value, onChange
 * receiving { target: { value, name } }, disabled, id, aria-*, <option> and
 * <optgroup> children), drawn in the app's own popover: rounded, soft shadow,
 * blurred glass. Keyboard: arrows, Home/End, Enter/Space, Escape, Tab, and
 * type-to-find. Screen readers get a combobox with a listbox.
 */
export const Select = forwardRef(function Select({
  className = '', children, value, defaultValue, onChange, disabled, name, id, required, placeholder,
  'aria-label': ariaLabel, 'aria-describedby': describedBy, 'aria-invalid': invalid, onBlur,
}, ref) {
  const autoId = useId();
  const triggerId = id ?? `${autoId}-trigger`;
  const listId = `${autoId}-list`;
  const rows = useMemo(() => readOptions(children), [children]);
  const options = useMemo(() => rows.filter((row) => row.kind === 'option'), [rows]);

  const [inner, setInner] = useState(defaultValue === undefined ? options[0]?.value : String(defaultValue));
  const current = value === undefined ? inner : String(value ?? '');
  const selected = options.find((option) => option.value === current);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: '', at: 0 });

  const setRefs = (node) => {
    triggerRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const position = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - GAP - 8;
    const above = rect.top - GAP - 8;
    const up = below < Math.min(MAX_HEIGHT, 180) && above > below;
    const width = Math.max(rect.width, 200);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    setPlace({
      left, width, up,
      top: up ? undefined : rect.bottom + GAP,
      bottom: up ? window.innerHeight - rect.top + GAP : undefined,
      maxHeight: Math.max(120, Math.min(MAX_HEIGHT, up ? above : below)),
    });
  }, []);

  const openList = (start) => {
    if (disabled) return;
    const index = options.findIndex((option) => option.value === current);
    setActive(start ?? (index >= 0 ? index : options.findIndex((option) => !option.disabled)));
    position();
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const choose = (option) => {
    if (!option || option.disabled) return;
    if (value === undefined) setInner(option.value);
    if (option.value !== current) onChange?.({ target: { value: option.value, name }, currentTarget: { value: option.value, name } });
    close();
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    position();
    const update = () => position();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [open, position]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (triggerRef.current?.contains(event.target) || listRef.current?.contains(event.target)) return;
      close(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const step = (from, delta) => {
    let index = from;
    for (let i = 0; i < options.length; i += 1) {
      index = Math.min(options.length - 1, Math.max(0, index + delta));
      if (!options[index]?.disabled) return index;
      if (index === 0 || index === options.length - 1) break;
    }
    return from;
  };

  const findTyped = (key) => {
    const now = Date.now();
    typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase(), at: now };
    const start = open ? active + 1 : options.findIndex((option) => option.value === current) + 1;
    const ordered = [...options.slice(start), ...options.slice(0, start)];
    const hit = ordered.find((option) => !option.disabled && option.label.trim().toLowerCase().startsWith(typed.current.text));
    return hit ? options.indexOf(hit) : -1;
  };

  const onKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { event.preventDefault(); openList(); }
      else if (key.length === 1 && /\S/.test(key)) {
        const index = findTyped(key);
        if (index >= 0) choose(options[index]);
      }
      return;
    }
    if (key === 'ArrowDown') { event.preventDefault(); setActive((i) => step(i, 1)); }
    else if (key === 'ArrowUp') { event.preventDefault(); setActive((i) => step(i, -1)); }
    else if (key === 'Home') { event.preventDefault(); setActive(step(-1, 1)); }
    else if (key === 'End') { event.preventDefault(); setActive(step(options.length, -1)); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); choose(options[active]); }
    else if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    else if (key === 'Tab') { close(false); }
    else if (key.length === 1 && /\S/.test(key)) {
      const index = findTyped(key);
      if (index >= 0) setActive(index);
    }
  };

  let optionIndex = -1;
  const list = open && place && createPortal(
    <ul
      ref={listRef}
      id={listId}
      role="listbox"
      aria-labelledby={ariaLabel ? undefined : triggerId}
      aria-label={ariaLabel}
      className={`${styles.list} ${place.up ? styles.up : ''}`}
      style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
    >
      {rows.map((row, i) => {
        if (row.kind === 'group') return <li key={`g-${i}`} role="presentation" className={styles.group}>{row.label}</li>;
        optionIndex += 1;
        const index = optionIndex;
        const isSelected = row.value === current;
        return (
          <li
            key={`o-${row.value}-${i}`}
            id={`${listId}-${index}`}
            data-index={index}
            role="option"
            aria-selected={isSelected}
            aria-disabled={row.disabled || undefined}
            className={`${styles.option} ${index === active ? styles.active : ''} ${isSelected ? styles.selected : ''} ${row.group ? styles.inGroup : ''}`}
            onPointerEnter={() => !row.disabled && setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(row)}
          >
            <span className={styles.optionLabel}>{row.label}</span>
            {isSelected && <Check size={16} aria-hidden="true" className={styles.check} />}
          </li>
        );
      })}
    </ul>,
    document.body,
  );

  const shown = selected?.label?.trim() ? selected.label : (placeholder ?? selected?.label ?? '');
  return (
    <div className={`${styles.wrap} ${className}`}>
      <button
        ref={setRefs}
        type="button"
        id={triggerId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required || undefined}
        disabled={disabled}
        className={`${styles.trigger} ${open ? styles.open : ''} ${current === '' ? styles.empty : ''}`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        <span className={styles.value}>{shown}</span>
        <ChevronDown size={16} aria-hidden="true" className={styles.chevron} />
      </button>
      {name && <input type="hidden" name={name} value={current ?? ''} />}
      {list}
    </div>
  );
});
