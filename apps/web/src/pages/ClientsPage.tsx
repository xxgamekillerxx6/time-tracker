import { createClientInput, type Client } from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Dialog, Placeholder, Toolbar, useFilter } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';

export function ClientsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const clients = useData<Client[]>('/clients');
  const filter = useFilter(clients.data);
  const action = useAction();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <h1>Clients</h1>
      <Toolbar filter={filter}>
        {isAdmin && (
          <button className="primary" onClick={() => setCreating(true)}>
            Create client
          </button>
        )}
      </Toolbar>
      <Dialog open={creating} onClose={() => setCreating(false)} title="Create client">
        <CreateClientForm
          onDone={() => {
            setCreating(false);
            clients.reload();
          }}
        />
      </Dialog>
      {(action.error ?? clients.error) && <p className="error">{action.error ?? clients.error}</p>}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Currency</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {filter.visible?.map((client) => (
            <tr key={client.id} className={client.archived ? 'muted' : undefined}>
              <td>{client.name}</td>
              <td>{client.currency}</td>
              <td>
                {isAdmin ? (
                  <button
                    onClick={() =>
                      action.run(async () => {
                        await api.patch(`/clients/${client.id}`, { archived: !client.archived });
                        clients.reload();
                      })
                    }
                  >
                    {client.archived ? 'Unarchive' : 'Archive'}
                  </button>
                ) : client.archived ? (
                  'Archived'
                ) : (
                  'Active'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Placeholder items={filter.visible} empty="No clients here." />
    </>
  );
}

/** Its own component, so its error and busy state start fresh every time the dialog opens. */
function CreateClientForm(props: { onDone: () => void }) {
  const create = useAction();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        create
          .run(async () => {
            const input = createClientInput.parse({
              name: form.get('name'),
              currency: form.get('currency') || undefined, // empty field = use the default
            });
            await api.post('/clients', input);
          })
          .then((ok) => ok && props.onDone());
      }}
    >
      <label>
        Name
        <input name="name" required autoFocus />
      </label>
      <label>
        Currency
        <input name="currency" placeholder="EUR" size={4} />
      </label>
      {create.error && (
        <p className="error" role="alert">
          {create.error}
        </p>
      )}
      <div className="actions">
        <button className="primary" disabled={create.busy}>
          Create
        </button>
      </div>
    </form>
  );
}
