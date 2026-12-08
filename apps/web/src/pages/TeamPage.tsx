import { useState } from 'react';
import { useAuth } from '../auth.tsx';
import { Tabs } from '../components.tsx';
import { GroupsTab } from './GroupsTab.tsx';
import { MembersTab } from './MembersTab.tsx';

export function TeamPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const [tab, setTab] = useState<'Members' | 'Groups'>('Members');
  if (!isAdmin) return <p>Only admins can manage the team.</p>;

  return (
    <>
      <h1>Team</h1>
      <Tabs tabs={['Members', 'Groups']} active={tab} onChange={setTab} />
      {tab === 'Members' ? <MembersTab /> : <GroupsTab />}
    </>
  );
}
