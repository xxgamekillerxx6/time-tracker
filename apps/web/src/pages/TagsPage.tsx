import { createTagInput, type Tag } from '@tt/shared';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Placeholder, Toolbar, useFilter } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';

export function TagsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const tags = useData<Tag[]>('/tags');
  const filter = useFilter(tags.data);
  const action = useAction();

  return (
    <>
      <h1>Tags</h1>
      <Toolbar filter={filter}>
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const name = new FormData(formElement).get('name');
            action.run(async () => {
              await api.post('/tags', createTagInput.parse({ name }));
              formElement.reset();
              tags.reload();
            });
          }}
        >
          <input name="name" placeholder="New tag" aria-label="New tag" required />
          <button className="primary" disabled={action.busy}>
            Add tag
          </button>
        </form>
      </Toolbar>
      {(action.error ?? tags.error) && <p className="error">{action.error ?? tags.error}</p>}

      <ul className="list card">
        {filter.visible?.map((tag) => (
          <li key={tag.id} className={tag.archived ? 'muted' : undefined}>
            {tag.name}
            <span className="spacer" />
            {isAdmin && (
              <button
                onClick={() =>
                  action.run(async () => {
                    await api.patch(`/tags/${tag.id}`, { archived: !tag.archived });
                    tags.reload();
                  })
                }
              >
                {tag.archived ? 'Unarchive' : 'Archive'}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Placeholder items={filter.visible} empty="No tags here." />
    </>
  );
}
