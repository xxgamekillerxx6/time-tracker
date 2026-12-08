import { createClientInput, type Client } from '@tt/shared';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';

export function ClientsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const clients = useData<Client[]>('/clients');
  const action = useAction();

  return (
    <>
      <h1>Clients</h1>
      {isAdmin && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const form = new FormData(formElement);
            action.run(async () => {
              const input = createClientInput.parse({
                name: form.get('name'),
                currency: form.get('currency') || undefined, // empty field = use the default
              });
              await api.post('/clients', input);
              formElement.reset();
              clients.reload();
            });
          }}
        >
          <input name="name" placeholder="Client name" aria-label="Client name" required />
          <input name="currency" placeholder="EUR" aria-label="Currency" size={4} />
          <button disabled={action.busy}>Add client</button>
        </form>
      )}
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
          {clients.data?.map((client) => (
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
    </>
  );
}
