import { useEffect, useRef, useState, type ReactNode } from 'react';

// ---------- dialog ----------

/**
 * A modal dialog. The browser's own <dialog> dims the page, keeps keyboard focus inside,
 * and closes on Escape. Its content is only mounted while open, so every form starts empty.
 */
export function Dialog(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (props.open && !dialog.open) dialog.showModal();
    if (!props.open && dialog.open) dialog.close();
  }, [props.open]);

  return (
    <dialog ref={ref} className="dialog" onClose={props.onClose} aria-label={props.title}>
      <div className="dialog-header">
        <h2>{props.title}</h2>
        <button className="icon" onClick={props.onClose} aria-label="Close">
          ×
        </button>
      </div>
      {props.open && props.children}
    </dialog>
  );
}

// ---------- tabs ----------

export function Tabs<T extends string>(props: {
  tabs: readonly T[];
  active: T;
  onChange: (tab: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {props.tabs.map((tab) => (
        <button
          key={tab}
          role="tab"
          aria-selected={tab === props.active}
          className={tab === props.active ? 'active' : undefined}
          onClick={() => props.onChange(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

// ---------- list filter ----------

type Show = 'active' | 'archived' | 'all';

/** Search box + Active/Archived filter state for a list. */
export function useFilter<T extends { name: string; archived?: boolean }>(
  items: T[] | null,
  isArchived: (item: T) => boolean = (item) => item.archived === true,
) {
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('active');
  const text = query.trim().toLowerCase();
  const visible = items?.filter(
    (item) =>
      (show === 'all' || isArchived(item) === (show === 'archived')) &&
      item.name.toLowerCase().includes(text),
  );
  return { query, setQuery, show, setShow, visible };
}

/** The bar above a list: what to show, a search box, then the page's own buttons. */
export function Toolbar(props: { filter: ReturnType<typeof useFilter>; children?: ReactNode }) {
  const { filter } = props;
  return (
    <div className="toolbar">
      <select
        aria-label="Show"
        value={filter.show}
        onChange={(e) => filter.setShow(e.target.value as Show)}
      >
        <option value="active">Active</option>
        <option value="archived">Archived</option>
        <option value="all">All</option>
      </select>
      <input
        type="search"
        placeholder="Search by name"
        aria-label="Search by name"
        value={filter.query}
        onChange={(e) => filter.setQuery(e.target.value)}
      />
      <span className="spacer" />
      {props.children}
    </div>
  );
}

/** "Loading…" until the list arrives, then `empty` if there's nothing to show. */
export function Placeholder(props: { items: unknown[] | undefined; empty: string }) {
  if (!props.items) return <p className="muted">Loading…</p>;
  return props.items.length === 0 ? <p className="empty">{props.empty}</p> : null;
}
