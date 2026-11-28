// Tabletop Command - Supabase Realtime & Postgres Client

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('your-project')
);

/**
 * Security Guard: Local demo self-promotion controls (Demo Admin, Unlock Pro Now,
 * Approve TO Now) are strictly disabled once live Supabase Auth is configured.
 */
export const isDemoPrivilegeEscalationAllowed = !isSupabaseConfigured;

let supabaseInstance: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return supabaseInstance;
}

// Subscribe to a match room's realtime updates
export function subscribeToMatchRoom(
  roomCode: string,
  onUpdate: (payload: any) => void
) {
  const client = getSupabase();
  if (!client) return { unsubscribe: () => {} };

  const channel = client
    .channel(`room_${roomCode.toUpperCase()}`)
    .on('broadcast', { event: 'match_action' }, (event) => {
      onUpdate(event.payload);
    })
    .subscribe();

  return {
    unsubscribe: () => {
      client.removeChannel(channel);
    },
    broadcastAction: async (action: any) => {
      await channel.send({
        type: 'broadcast',
        event: 'match_action',
        payload: action,
      });
    },
  };
}
