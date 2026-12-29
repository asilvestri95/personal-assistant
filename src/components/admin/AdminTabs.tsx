"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { AdminClient } from "./AdminClient";
import { InviteCodesTab, type InviteRow } from "./InviteCodesTab";

const tabClass =
  "px-4 py-2 -mb-px text-sm border-b-2 border-transparent text-text-muted hover:text-text transition-colors " +
  "data-[state=active]:border-accent-blue data-[state=active]:text-text-bright";

type Props = React.ComponentProps<typeof AdminClient> & { codes: InviteRow[] };

export function AdminTabs({ codes, ...users }: Props) {
  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold text-text-bright mb-4">Admin</h1>
      <Tabs.Root defaultValue="users">
        <Tabs.List className="flex border-b border-border mb-6">
          <Tabs.Trigger value="users" className={tabClass}>Users</Tabs.Trigger>
          <Tabs.Trigger value="invites" className={tabClass}>Invite Codes</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="users">
          <AdminClient {...users} />
        </Tabs.Content>
        <Tabs.Content value="invites">
          <InviteCodesTab codes={codes} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
